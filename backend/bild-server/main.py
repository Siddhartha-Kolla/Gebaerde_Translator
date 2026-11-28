import re
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import httpx

app = FastAPI(
    title="Glossar-zu-Video FastAPI",
    description="Ruft Gebärdenvideo-Links von SignDict für das Frontend ab und meldet, wenn ein Wort nicht gefunden wurde.",
)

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


class GlossarRequest(BaseModel):
    glossary_text: str = Field(
        ...,
        description="Eingabe-Glossar oder Liste von Wörtern in Grundform, getrennt durch Leerzeichen.",
        examples=["ICH APFEL ESSEN"],
    )


class SignItem(BaseModel):
    index: int = Field(..., description="Positionsnummer des Wortes in der Liste (beginnend bei 0).")
    word: str = Field(..., description="Ursprüngliches Wort aus der Anfrage.")
    found: bool = Field(..., description="True, wenn ein gültiger Video-Link gefunden wurde.")
    status: str = Field(..., description="Suchstatus: 'found', 'not_found' oder 'error'.")
    message: str = Field(
        ...,
        description="Verständliche Meldung für das Frontend (z. B. wenn ein Wort fehlt).",
    )
    video_url: str | None = Field(default=None, description="Direkter Link zum Gebärdenvideo.")
    entry_id: str | None = Field(default=None, description="ID des Eintrags in SignDict.")
    matched_text: str | None = Field(default=None, description="Gefundener Glossar-Text in SignDict.")
    license: str | None = Field(default=None, description="Lizenz des Videos.")
    copyright: str | None = Field(default=None, description="Urheberrechtsangaben.")
    original_href: str | None = Field(default=None, description="Link zum Originaleintrag auf SignDict.")
    author: str | None = Field(default=None, description="Name des Autors bzw. der Autorin.")


class GlossarResponse(BaseModel):
    glossary_text: str
    words: list[str]
    dictionary: dict[str, SignItem]
    videos: list[SignItem]


def extract_words(glossary_text: str) -> list[str]:
    """Zerlegt den Text in einzelne Wörter ohne Satzzeichen."""
    cleaned = re.sub(r"[.,!?;:„“\"'()/\\\-–—]", " ", glossary_text.strip())
    return [word for word in cleaned.split() if word]


async def fetch_video_for_word(client: httpx.AsyncClient, word: str, index: int) -> SignItem:
    """Sucht das passende Video über die SignDict GraphQL-API und bereitet die Antwort für das Frontend auf."""
    try:
        response = await client.post(
            SIGNDICT_GRAPHQL_URL,
            json={"query": SIGNDICT_QUERY, "variables": {"word": word}},
            timeout=10.0,
        )
        response.raise_for_status()
        payload = response.json()
        entries = payload.get("data", {}).get("search") or []

        for entry in entries:
            video = entry.get("currentVideo")
            if video and video.get("videoUrl"):
                return SignItem(
                    index=index,
                    word=word,
                    found=True,
                    status="found",
                    message="Video gefunden",
                    video_url=video.get("videoUrl"),
                    entry_id=entry.get("id"),
                    matched_text=entry.get("text"),
                    license=video.get("license"),
                    copyright=video.get("copyright"),
                    original_href=video.get("originalHref"),
                    author=(video.get("user") or {}).get("name"),
                )

        return SignItem(
            index=index,
            word=word,
            found=False,
            status="not_found",
            message=f"Das Wort '{word}' wurde im Wörterbuch nicht gefunden",
            video_url=None,
        )

    except Exception as exc:
        print(f"[Fehler bei der Suche nach '{word}']: {exc}")
        return SignItem(
            index=index,
            word=word,
            found=False,
            status="error",
            message=f"Daten für das Wort '{word}' konnten nicht abgerufen werden",
            video_url=None,
        )


@app.get("/", tags=["Health"])
def root():
    return {"status": "ok", "message": "Glossar-Video FastAPI läuft"}


@app.post(
    "/api/glossary-videos",
    response_model=GlossarResponse,
    tags=["SignDict Videos"],
    summary="Video-Links für ein Glossar abrufen",
    description="Zerlegt den Text in Wörter, sucht Videos auf SignDict und gibt eine geordnete Videoliste sowie ein Wörterbuch zurück.",
)
async def get_glossary_videos(payload: GlossarRequest):
    words = extract_words(payload.glossary_text)

    # Wörterbuch: ordnet jedem kleingeschriebenen Wort sein Ergebnisobjekt zu
    vocab_dictionary: dict[str, SignItem] = {}
    # Geordnete Liste der einzelnen Einträge für die Wiedergabe nacheinander
    videos: list[SignItem] = []

    async with httpx.AsyncClient(headers={"User-Agent": "SignLanguageApp/1.0"}) as client:
        for index, word in enumerate(words):
            key = word.lower()
            if key not in vocab_dictionary:
                vocab_dictionary[key] = await fetch_video_for_word(client, word, index)

            base_item = vocab_dictionary[key]
            videos.append(base_item.model_copy(update={"index": index}))

    return GlossarResponse(
        glossary_text=payload.glossary_text,
        words=words,
        dictionary=vocab_dictionary,
        videos=videos,
    )