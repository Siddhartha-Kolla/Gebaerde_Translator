"""FastAPI-Schnittstelle: Deutscher Text / Sprache -> DGS-Glossen.

Start:  uvicorn app.main:app --reload
Doku:   http://localhost:8000/docs
"""
import hmac

from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .config import Settings, get_settings
from .schemas import (
    FeedbackEintrag,
    FeedbackRequest,
    FeedbackResponse,
    SpracheUebersetzungResponse,
    TranskriptionResponse,
    UebersetzungRequest,
    UebersetzungResponse,
)
from .security import RateLimiter, client_kennung, require_app_token
from .speech import SpeechError, SpeechToText, normalisiere_mime_typ
from .store import Store, cache_key
from .translator import PROMPT_VERSION, DGSTranslator, TranslationError

settings = get_settings()

app = FastAPI(
    title="Text-zu-DGS API",
    description="Wandelt deutschen Text oder gesprochene Sprache mit Gemini in Glossen der "
    "Deutschen Gebärdensprache um.",
    version="1.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
)

_translator: DGSTranslator | None = None
_speech: SpeechToText | None = None
_store: Store | None = None
_limiter = RateLimiter()


def _check_key(settings: Settings) -> None:
    if not settings.gemini_api_key:
        raise HTTPException(500, "GEMINI_API_KEY ist nicht gesetzt.")


def get_translator(settings: Settings = Depends(get_settings)) -> DGSTranslator:
    """Ein Translator pro Prozess. In Tests per dependency_overrides ersetzbar."""
    global _translator
    if _translator is None:
        _check_key(settings)
        _translator = DGSTranslator(settings)
    return _translator


def get_speech(settings: Settings = Depends(get_settings)) -> SpeechToText:
    """Ein Speech-to-Text-Client pro Prozess. In Tests per dependency_overrides ersetzbar."""
    global _speech
    if _speech is None:
        _check_key(settings)
        _speech = SpeechToText(settings)
    return _speech


def get_store(settings: Settings = Depends(get_settings)) -> Store:
    """Eine Datenbank pro Prozess. In Tests per dependency_overrides ersetzbar."""
    global _store
    if _store is None:
        _store = Store(f"{settings.data_dir}/app.sqlite3")
    return _store


def get_limiter() -> RateLimiter:
    return _limiter


def _begrenze(request: Request, limiter: RateLimiter, settings: Settings, eimer: str = "gemini") -> None:
    """Zählt eine Anfrage, die Gemini kostet. Bei zu vielen Anfragen gibt es Fehler 429."""
    limiter.pruefe(
        client_kennung(request, settings), eimer, settings.rate_limit_per_minute, settings.rate_limit_per_day
    )


def _pruefe_text(text: str, settings: Settings) -> str:
    text = text.strip()
    if not text:
        raise HTTPException(422, "Text darf nicht leer sein.")
    if len(text) > settings.max_input_chars:
        raise HTTPException(413, f"Text zu lang (max. {settings.max_input_chars} Zeichen).")
    return text


async def _uebersetze(
    text: str,
    request: Request,
    translator: DGSTranslator,
    store: Store,
    limiter: RateLimiter,
    settings: Settings,
) -> UebersetzungResponse:
    """Aus dem Cache, wenn der Satz schon übersetzt wurde. Nur echte Gemini-Aufrufe zählen für das Limit."""
    schluessel = cache_key(text, settings.gemini_model, PROMPT_VERSION)
    gespeichert = store.hole_uebersetzung(schluessel)
    if gespeichert is not None:
        antwort = UebersetzungResponse(**gespeichert)
        antwort.original = text
        antwort.aus_cache = True
        return antwort

    _begrenze(request, limiter, settings)
    try:
        antwort = await translator.translate(text)
    except TranslationError as e:
        raise HTTPException(502, str(e)) from e
    store.speichere_uebersetzung(schluessel, antwort.model_dump())
    return antwort


async def _transkribiere(audio: UploadFile, speech: SpeechToText, settings: Settings) -> str:
    """Prüft die hochgeladene Audiodatei und gibt den erkannten Text zurück."""
    mime_typ = normalisiere_mime_typ(audio.content_type)
    if mime_typ is None:
        raise HTTPException(
            415,
            f"Audioformat '{audio.content_type}' wird nicht unterstützt "
            "(erlaubt: webm, ogg, wav, mp3, m4a/aac, flac).",
        )

    max_bytes = settings.max_audio_mb * 1024 * 1024
    daten = await audio.read(max_bytes + 1)
    if not daten:
        raise HTTPException(422, "Audiodatei ist leer.")
    if len(daten) > max_bytes:
        raise HTTPException(413, f"Audiodatei zu groß (max. {settings.max_audio_mb} MB).")

    try:
        text = await speech.transkribieren(daten, mime_typ)
    except SpeechError as e:
        raise HTTPException(502, str(e)) from e

    if not text:
        raise HTTPException(422, "In der Aufnahme wurde keine Sprache erkannt.")
    return text


@app.get("/health", tags=["System"])
async def health():
    return {"status": "ok", "modell": settings.gemini_model, "geschuetzt": bool(settings.app_token)}


@app.post(
    "/api/v1/uebersetzen",
    response_model=UebersetzungResponse,
    tags=["Übersetzung"],
    dependencies=[Depends(require_app_token)],
)
async def uebersetzen(
    request: Request,
    body: UebersetzungRequest,
    translator: DGSTranslator = Depends(get_translator),
    store: Store = Depends(get_store),
    limiter: RateLimiter = Depends(get_limiter),
    settings: Settings = Depends(get_settings),
):
    text = _pruefe_text(body.text, settings)
    return await _uebersetze(text, request, translator, store, limiter, settings)


@app.post(
    "/api/v1/transkribieren",
    response_model=TranskriptionResponse,
    tags=["Sprache"],
    dependencies=[Depends(require_app_token)],
)
async def transkribieren(
    request: Request,
    audio: UploadFile = File(..., description="Audioaufnahme (webm, ogg, wav, mp3, m4a, flac)"),
    speech: SpeechToText = Depends(get_speech),
    limiter: RateLimiter = Depends(get_limiter),
    settings: Settings = Depends(get_settings),
):
    """Nur Speech-to-Text: Audio -> deutscher Text."""
    _begrenze(request, limiter, settings)
    text = await _transkribiere(audio, speech, settings)
    return TranskriptionResponse(text=text, modell=settings.gemini_model)


@app.post(
    "/api/v1/sprache-uebersetzen",
    response_model=SpracheUebersetzungResponse,
    tags=["Sprache"],
    dependencies=[Depends(require_app_token)],
)
async def sprache_uebersetzen(
    request: Request,
    audio: UploadFile = File(..., description="Audioaufnahme (webm, ogg, wav, mp3, m4a, flac)"),
    speech: SpeechToText = Depends(get_speech),
    translator: DGSTranslator = Depends(get_translator),
    store: Store = Depends(get_store),
    limiter: RateLimiter = Depends(get_limiter),
    settings: Settings = Depends(get_settings),
):
    """Komplett in einem Schritt: Audio -> Text -> DGS-Glossen."""
    _begrenze(request, limiter, settings)
    text = _pruefe_text(await _transkribiere(audio, speech, settings), settings)
    ergebnis = await _uebersetze(text, request, translator, store, limiter, settings)
    return SpracheUebersetzungResponse(**ergebnis.model_dump(), transkription=text)


@app.post(
    "/api/v1/feedback",
    response_model=FeedbackResponse,
    tags=["Rückmeldung"],
    dependencies=[Depends(require_app_token)],
)
async def feedback(
    request: Request,
    body: FeedbackRequest,
    store: Store = Depends(get_store),
    limiter: RateLimiter = Depends(get_limiter),
    settings: Settings = Depends(get_settings),
):
    """Meldet, dass eine Übersetzung nicht stimmt. Der gespeicherte Cache-Eintrag wird gelöscht,
    damit der Satz beim nächsten Mal neu übersetzt wird."""
    _begrenze(request, limiter, settings, eimer="feedback")
    eintrag_id = store.speichere_rueckmeldung(
        body.original, body.glossen_text, body.korrektur, body.kommentar, settings.gemini_model
    )
    store.loesche_uebersetzung(cache_key(body.original, settings.gemini_model, PROMPT_VERSION))
    return FeedbackResponse(id=eintrag_id)


@app.get("/api/v1/feedback", response_model=list[FeedbackEintrag], tags=["Rückmeldung"])
async def feedback_liste(
    limit: int = 100,
    x_admin_token: str = Header("", alias="X-Admin-Token"),
    store: Store = Depends(get_store),
    settings: Settings = Depends(get_settings),
):
    """Gesammelte Rückmeldungen, neueste zuerst. Nur mit ADMIN_TOKEN."""
    if not settings.admin_token:
        raise HTTPException(404, "Nicht verfügbar.")
    if not hmac.compare_digest(x_admin_token.encode(), settings.admin_token.encode()):
        raise HTTPException(401, "Ungültiges Admin-Token.")
    return store.liste_rueckmeldungen(max(1, min(limit, 1000)))
