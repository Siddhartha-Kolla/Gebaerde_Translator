<<<<<<< HEAD
print("test")
=======
import re
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx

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


class GlossarRequest(BaseModel):
    glossary_text: str


def extract_words(glossary_text: str) -> list[str]:
    """Zerlegt den Glossar-Text in einzelne Wörter/Vokabeln ohne Satzzeichen."""
    cleaned = re.sub(r"[.,!?;:„“\"'()/\\\-–—]", " ", glossary_text.strip())
    return [word for word in cleaned.split() if word]


async def fetch_video_for_word(client: httpx.AsyncClient, word: str) -> dict:
    """Sucht zu einem einzelnen Wort das passende Video über SignDict."""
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
                }
    except Exception as exc:
        print(f"[Fehler bei Wort '{word}']: {exc}")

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
    }


@app.get("/")
def root():
    return {"status": "ok", "message": "Glossar-Video FastAPI läuft"}


@app.post("/api/glossary-videos")
async def get_glossary_videos(payload: GlossarRequest):
    words = extract_words(payload.glossary_text)

    # Wörterbuch: jedes Wort verweist auf sein Video-Objekt
    vocab_dictionary: dict[str, dict] = {}
    # Geordnete Liste der einzelnen Videos für die Wiedergabe nacheinander
    videos: list[dict] = []

    async with httpx.AsyncClient() as client:
        for index, word in enumerate(words):
            key = word.lower()
            if key not in vocab_dictionary:
                vocab_dictionary[key] = await fetch_video_for_word(client, word)

            entry_info = vocab_dictionary[key]
            videos.append(
                {
                    "index": index,
                    "word": word,
                    "found": entry_info["found"],
                    "video_url": entry_info["video_url"],
                    "license": entry_info["license"],
                    "copyright": entry_info["copyright"],
                    "original_href": entry_info["original_href"],
                    "author": entry_info["author"],
                }
            )

    return {
        "glossary_text": payload.glossary_text,
        "words": words,
        "dictionary": vocab_dictionary,  # Wort -> Video-Daten
        "videos": videos,                # Einzelne Videos in Reihenfolge
    }
>>>>>>> 2907591f86fd5baa530bc35fc99961eab3b625e0
