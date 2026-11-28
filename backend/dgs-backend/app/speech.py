"""Speech-to-Text: Deutsche Sprachaufnahme -> Text über die Gemini API.

Gemini versteht Audio direkt. Wir nutzen denselben API-Key wie für die
Übersetzung, es wird also kein zusätzlicher Dienst benötigt.
Unterstützte Formate: webm/ogg (Browser-MediaRecorder), wav, mp3, m4a/aac, flac.
"""
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, Field, ValidationError

from .config import Settings

TRANSKRIPTION_PROMPT = """Transkribiere die gesprochene deutsche Sprache in dieser Audioaufnahme \
wortgetreu als normalen deutschen Text mit korrekter Rechtschreibung und Zeichensetzung.
- Nichts übersetzen, nichts zusammenfassen, nichts hinzufügen.
- Füllwörter wie "äh", "ähm" weglassen.
- Wenn keine Sprache zu hören ist, gib einen leeren Text zurück.
Antworte ausschließlich im vorgegebenen JSON-Format."""

# Browser senden oft "audio/webm;codecs=opus" -> wir brauchen nur den Basistyp.
ERLAUBTE_AUDIO_TYPEN = {
    "audio/webm": "audio/webm",
    "video/webm": "audio/webm",  # Chrome liefert MediaRecorder-Aufnahmen teils so
    "audio/ogg": "audio/ogg",
    "audio/wav": "audio/wav",
    "audio/x-wav": "audio/wav",
    "audio/wave": "audio/wav",
    "audio/mpeg": "audio/mp3",
    "audio/mp3": "audio/mp3",
    "audio/mp4": "audio/aac",
    "audio/x-m4a": "audio/aac",
    "audio/aac": "audio/aac",
    "audio/flac": "audio/flac",
    "audio/x-flac": "audio/flac",
}


def normalisiere_mime_typ(content_type: str | None) -> str | None:
    """Gibt den von Gemini verstandenen MIME-Typ zurück oder None, wenn nicht unterstützt."""
    if not content_type:
        return None
    basis = content_type.split(";")[0].strip().lower()
    return ERLAUBTE_AUDIO_TYPEN.get(basis)


class TranskriptionAntwort(BaseModel):
    """Das Format, das Gemini zurückgeben muss."""
    text: str = Field(..., description="Der transkribierte deutsche Text")


class SpeechError(Exception):
    """Fehler bei der Transkription."""


class SpeechToText:
    def __init__(self, settings: Settings, client: genai.Client | None = None):
        self.settings = settings
        self.client = client or genai.Client(api_key=settings.gemini_api_key)
        self.config = types.GenerateContentConfig(
            response_mime_type="application/json",
            response_json_schema=TranskriptionAntwort.model_json_schema(),
            max_output_tokens=settings.max_tokens,
            temperature=0.0,  # Transkription soll deterministisch sein
        )

    async def transkribieren(self, audio: bytes, mime_typ: str) -> str:
        try:
            response = await self.client.aio.models.generate_content(
                model=self.settings.gemini_model,
                contents=[
                    TRANSKRIPTION_PROMPT,
                    types.Part.from_bytes(data=audio, mime_type=mime_typ),
                ],
                config=self.config,
            )
        except errors.APIError as e:
            if e.code == 429:
                raise SpeechError(
                    "Kostenloses Gemini-Kontingent erschöpft. Kurz warten und erneut versuchen."
                ) from e
            raise SpeechError(f"Gemini API Fehler: {e}") from e

        if not response.text:
            raise SpeechError("Gemini hat keine Transkription geliefert.")

        try:
            return TranskriptionAntwort.model_validate_json(response.text).text.strip()
        except ValidationError as e:
            raise SpeechError(f"Ungültiges Antwortformat von Gemini: {e}") from e
