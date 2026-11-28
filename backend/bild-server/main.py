"""Glossen -> Gebärdenvideos (SignDict).

Nimmt die Glossen aus dem dgs-backend entgegen (z. B. "MORGEN ICH ER/SIE M A I 25")
und liefert pro Glosse ein Video. Eine Glosse ist ein Token ohne Leerzeichen:

- normale Gebärden und Pronomen: KINO, ICH, MEIN
- Doppelformen mit Schrägstrich: ER/SIE, SEIN/IHR
- Fingeralphabet: ein Buchstabe pro Token (M A I)
- Zahlen: 25

Start:  uvicorn main:app --host 0.0.0.0 --port 8001
"""
import asyncio
import hmac
import os
import re
import time
from collections import defaultdict, deque

import httpx
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import trim

app = FastAPI(title="Glossar-zu-Video FastAPI")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SIGNDICT_GRAPHQL_URL = "https://signdict.org/graphql-api"

SIGNDICT_QUERY = """
query SearchSign($word: String!) {
  search(word: $word) {
    id
    text
    type
    currentVideo {
      videoUrl
      license
      copyright
      originalHref
      user {
        name
      }
    }
  }
}
"""

MAX_PARALLEL_REQUESTS = 6
CACHE_SECONDS = 3600
SATZZEICHEN = ".,!?;:„“\"'()–—"

# Alte Schreibweisen aus früheren Prompt-Versionen bleiben lesbar.
ALTES_PRAEFIX = re.compile(r"^(?:IX|POSS)-", re.IGNORECASE)  # IX-ich -> ich
ALT_BUCHSTABIERT = re.compile(r"^(?:[A-ZÄÖÜ]-){2,}[A-ZÄÖÜ]$")  # A-N-N-A -> A N N A


# Zugriffsschutz, gleiche Einstellungen wie im dgs-backend (gemeinsame .env in docker-compose).
APP_TOKEN = os.environ.get("APP_TOKEN", "")
RATE_LIMIT_PER_MINUTE = int(os.environ.get("RATE_LIMIT_PER_MINUTE_VIDEO", "60"))
TRUST_PROXY_HEADERS = os.environ.get("TRUST_PROXY_HEADERS", "false").lower() in ("1", "true", "yes")
_anfragen: dict[str, deque[float]] = defaultdict(deque)


def require_app_token(request: Request) -> None:
    """Prüft X-App-Token. Ist APP_TOKEN leer, ist der Schutz aus (nur für lokale Entwicklung)."""
    if APP_TOKEN and not hmac.compare_digest(request.headers.get("X-App-Token", "").encode(), APP_TOKEN.encode()):
        raise HTTPException(401, "Ungültiges oder fehlendes App-Token.")


def begrenze(request: Request) -> None:
    """Höchstens RATE_LIMIT_PER_MINUTE Anfragen pro Absender und Minute. 0 = unbegrenzt."""
    if RATE_LIMIT_PER_MINUTE <= 0:
        return
    absender = request.client.host if request.client else "unbekannt"
    if TRUST_PROXY_HEADERS:
        for header in ("CF-Connecting-IP", "X-Forwarded-For"):
            if request.headers.get(header):
                absender = request.headers[header].split(",")[0].strip()
                break
    jetzt = time.monotonic()
    zeiten = _anfragen[absender]
    while zeiten and jetzt - zeiten[0] > 60:
        zeiten.popleft()
    if len(zeiten) >= RATE_LIMIT_PER_MINUTE:
        raise HTTPException(429, "Zu viele Anfragen. Bitte kurz warten.", headers={"Retry-After": "30"})
    zeiten.append(jetzt)


class GlossarRequest(BaseModel):
    glossary_text: str


def tokenize(glossary_text: str) -> list[str]:
    """Zerlegt den Glossen-Text in Token. Getrennt wird nur an Leerzeichen,
    damit ER/SIE, SEIN/IHR und Bindestrich-Wörter ein Token bleiben."""
    tokens: list[str] = []
    for raw in glossary_text.split():
        token = raw.strip(SATZZEICHEN)
        if not token:
            continue
        if ALT_BUCHSTABIERT.match(token.upper()):
            tokens.extend(token.split("-"))
            continue
        token = ALTES_PRAEFIX.sub("", token)
        if token:
            tokens.append(token)
    return tokens


BUCHSTABIERBAR = set("abcdefghijklmnopqrstuvwxyzäöü0123456789")
MAX_BUCHSTABEN = 15


def buchstabier_zeichen(word: str) -> list[str] | None:
    """Zerlegt ein Wort in Zeichen, zu denen SignDict einen Clip hat (a-z, ä, ö, ü, 0-9).

    ß wird zu ss. Bindestriche entfallen. Gibt None zurück, wenn das Wort nicht
    buchstabiert werden kann (Schrägstrich, Sonderzeichen, zu lang, nur ein Zeichen)."""
    zeichen = [c for c in word.casefold().replace("ß", "ss") if c != "-"]
    if len(zeichen) < 2 or len(zeichen) > MAX_BUCHSTABEN:
        return None
    if not all(c in BUCHSTABIERBAR for c in zeichen):
        return None
    return zeichen


def variants(text: str) -> set[str]:
    """SignDict schreibt Mehrfachbelegungen so: 'er, sie, es' oder 'sein, ihr'."""
    return {v.strip().casefold() for v in re.split(r"[,;]", text) if v.strip()}


def pick_entry(entries: list[dict], parts: list[str]) -> dict | None:
    """Wählt den Eintrag, dessen Text genau zur Glosse passt.

    Die SignDict-Suche liefert auch ähnliche Wörter (zu "er" kommt zuerst "Erbse"),
    deshalb wird nie blind der erste Treffer genommen. Passt nichts genau, gibt es
    lieber kein Video als ein falsches."""
    wanted = {p.casefold() for p in parts}
    matches = [
        e
        for e in entries
        if (e.get("currentVideo") or {}).get("videoUrl") and wanted <= variants(e.get("text") or "")
    ]
    # Gibt es "Morgen" (Tageszeit) und "morgen" (Zeitangabe), gewinnt die kleingeschriebene
    # Form: Glossen sind meist Verben, Pronomen und Zeitangaben, nur selten Nomen.
    matches.sort(key=lambda e: (e.get("text") or "") != (e.get("text") or "").lower())
    return matches[0] if matches else None


def search_attempts(token: str) -> list[tuple[str, list[str]]]:
    """Suchbegriff und Teile, die der Treffer enthalten muss, in Reihenfolge der Versuche.

    ER/SIE: erst die Doppelform ('er, sie, es'), dann ER, dann SIE."""
    parts = [p for p in token.split("/") if p]
    attempts: list[tuple[str, list[str]]] = []
    if len(parts) > 1:
        attempts.append((token, parts))
    attempts.extend((p, [p]) for p in parts)
    return attempts or [(token, [token])]


def video_info(word: str, entry: dict, schnitt: tuple[float, float] | None = None) -> dict:
    video = entry["currentVideo"]
    return {
        "word": word,
        "found": True,
        "video_url": video.get("videoUrl"),
        "entry_id": entry.get("id"),
        "matched_text": entry.get("text"),
        "license": video.get("license"),
        "copyright": video.get("copyright"),
        "original_href": video.get("originalHref"),
        "author": (video.get("user") or {}).get("name"),
        # Zeitraum, in dem wirklich gebärdet wird (Sekunden). None = Video unverändert abspielen.
        "trim_start": schnitt[0] if schnitt else None,
        "trim_end": schnitt[1] if schnitt else None,
    }


def not_found(word: str) -> dict:
    return {
        "word": word,
        "found": False,
        "video_url": None,
        "entry_id": None,
        "matched_text": None,
        "license": None,
        "copyright": None,
        "original_href": None,
        "author": None,
        "trim_start": None,
        "trim_end": None,
    }


async def trim_zeiten(client: httpx.AsyncClient, url: str) -> tuple[float, float] | None:
    """Lädt das Video und sucht den Teil mit Bewegung. Bei Fehlern wird nicht gekürzt."""
    try:
        response = await client.get(url, timeout=20.0, follow_redirects=True)
        response.raise_for_status()
        return await asyncio.to_thread(trim.analysiere_bytes, response.content)
    except Exception as exc:
        print(f"[Schnittzeiten für {url} nicht ermittelt]: {exc}")
        return None


async def search_signdict(client: httpx.AsyncClient, term: str) -> list[dict]:
    response = await client.post(
        SIGNDICT_GRAPHQL_URL,
        json={"query": SIGNDICT_QUERY, "variables": {"word": term.lower()}},
        timeout=10.0,
    )
    response.raise_for_status()
    return response.json().get("data", {}).get("search") or []


async def fetch_video_for_word(client: httpx.AsyncClient, word: str) -> tuple[dict, bool]:
    """Sucht das Video zu einer Glosse. Zweiter Wert: False bei Netzwerkfehlern,
    damit solche Ergebnisse nicht zwischengespeichert werden."""
    try:
        for term, parts in search_attempts(word):
            entry = pick_entry(await search_signdict(client, term), parts)
            if entry:
                schnitt = await trim_zeiten(client, entry["currentVideo"]["videoUrl"])
                return video_info(word, entry, schnitt), True
    except Exception as exc:
        print(f"[Fehler bei Wort '{word}']: {exc}")
        return not_found(word), False
    return not_found(word), True


_cache: dict[str, tuple[float, dict]] = {}


async def cached_video(client: httpx.AsyncClient, word: str, limit: asyncio.Semaphore) -> dict:
    key = word.casefold()
    hit = _cache.get(key)
    if hit and time.monotonic() - hit[0] < CACHE_SECONDS:
        return hit[1]
    async with limit:
        info, cacheable = await fetch_video_for_word(client, word)
    if cacheable:
        _cache[key] = (time.monotonic(), info)
    return info


MAX_TREFFER_MIT_SCHNITT = 8
_schnitt_cache: dict[str, tuple[float, tuple[float, float] | None]] = {}


async def cached_schnitt(client: httpx.AsyncClient, url: str, limit: asyncio.Semaphore) -> tuple[float, float] | None:
    """Schnittzeiten pro Video-Adresse, eine Stunde im Speicher."""
    hit = _schnitt_cache.get(url)
    if hit and time.monotonic() - hit[0] < CACHE_SECONDS:
        return hit[1]
    async with limit:
        schnitt = await trim_zeiten(client, url)
    _schnitt_cache[url] = (time.monotonic(), schnitt)
    return schnitt


def waehle_treffer(entries: list[dict], suchwort: str, limit: int) -> list[tuple[dict, bool]]:
    """Wörterbuch-Ergebnis: genaue Treffer zuerst (kleingeschriebene vor Nomen), dann ähnliche Einträge.

    Gibt (Eintrag, genau) zurück. Einträge ohne Video werden ausgelassen."""
    wanted = {suchwort.casefold()}
    mit_video = [e for e in entries if (e.get("currentVideo") or {}).get("videoUrl")]
    genau = [e for e in mit_video if wanted <= variants(e.get("text") or "")]
    genau.sort(key=lambda e: (e.get("text") or "") != (e.get("text") or "").lower())
    aehnlich = [e for e in mit_video if e not in genau]
    return ([(e, True) for e in genau] + [(e, False) for e in aehnlich])[:limit]


@app.get("/api/search", dependencies=[Depends(require_app_token), Depends(begrenze)])
async def search_dictionary(q: str = Query(..., min_length=1, max_length=60), limit: int = Query(12, ge=1, le=30)):
    """Wörterbuch: alle Gebärden zu einem Suchwort. Mehrere Einträge sind Varianten, zum Beispiel regionale."""
    suchwort = q.strip()
    if not suchwort:
        raise HTTPException(422, "Suchwort darf nicht leer sein.")

    try:
        async with httpx.AsyncClient() as client:
            entries = await search_signdict(client, suchwort)
            treffer = waehle_treffer(entries, suchwort, limit)
            limit_sem = asyncio.Semaphore(MAX_PARALLEL_REQUESTS)
            schnitte = await asyncio.gather(
                *(
                    cached_schnitt(client, e["currentVideo"]["videoUrl"], limit_sem) if i < MAX_TREFFER_MIT_SCHNITT else _kein_schnitt()
                    for i, (e, _) in enumerate(treffer)
                )
            )
    except httpx.HTTPError as exc:
        print(f"[Suche '{suchwort}' fehlgeschlagen]: {exc}")
        raise HTTPException(502, "SignDict ist gerade nicht erreichbar.") from exc

    ergebnisse = []
    for (entry, genau), schnitt in zip(treffer, schnitte):
        info = video_info(suchwort, entry, schnitt)
        ergebnisse.append(
            {
                "id": str(entry.get("id")),
                "text": entry.get("text"),
                "exact": genau,
                "video_url": info["video_url"],
                "author": info["author"],
                "license": info["license"],
                "copyright": info["copyright"],
                "original_href": info["original_href"],
                "trim_start": info["trim_start"],
                "trim_end": info["trim_end"],
            }
        )
    return {"query": suchwort, "results": ergebnisse}


async def _kein_schnitt() -> None:
    return None


@app.get("/")
def root():
    return {"status": "ok", "message": "Glossar-Video FastAPI läuft"}


@app.post("/api/glossary-videos", dependencies=[Depends(require_app_token), Depends(begrenze)])
async def get_glossary_videos(payload: GlossarRequest):
    words = tokenize(payload.glossary_text)
    unique = list({w.lower(): w for w in reversed(words)}.values())[::-1]

    limit = asyncio.Semaphore(MAX_PARALLEL_REQUESTS)
    async with httpx.AsyncClient() as client:
        results = await asyncio.gather(*(cached_video(client, w, limit) for w in unique))

    # Wörterbuch: Glosse (klein geschrieben) -> Video-Objekt
    vocab_dictionary = {w.lower(): info for w, info in zip(unique, results)}

    # Wörter ohne eigenes Video werden buchstabiert, wenn es zu allen Zeichen einen Clip gibt.
    spellings = {w.lower(): buchstabier_zeichen(w) for w in unique if not vocab_dictionary[w.lower()]["found"]}
    needed = list(dict.fromkeys(c for chars in spellings.values() for c in (chars or [])))
    if needed:
        async with httpx.AsyncClient() as client:
            letter_infos = dict(zip(needed, await asyncio.gather(*(cached_video(client, c, limit) for c in needed))))
        for key, chars in spellings.items():
            if chars and all(letter_infos[c]["found"] for c in chars):
                vocab_dictionary[key] = {**vocab_dictionary[key], "spelling": [{**letter_infos[c], "letter": c} for c in chars]}

    # Geordnete Liste der einzelnen Videos für die Wiedergabe nacheinander
    videos = []
    for index, word in enumerate(words):
        info = vocab_dictionary[word.lower()]
        videos.append(
            {
                "index": index,
                "word": word,
                "found": info["found"],
                "video_url": info["video_url"],
                "matched_text": info["matched_text"],
                "license": info["license"],
                "copyright": info["copyright"],
                "original_href": info["original_href"],
                "author": info["author"],
                "trim_start": info["trim_start"],
                "trim_end": info["trim_end"],
                "spelling": info.get("spelling"),
            }
        )

    return {
        "glossary_text": payload.glossary_text,
        "words": words,
        "dictionary": vocab_dictionary,
        "videos": videos,
    }
