"""Übersetzung Deutsch -> DGS-Glossen über die Gemini API (kostenloses Kontingent).

Gemini wird über ein JSON-Schema gezwungen, strukturiertes JSON zu liefern.
Dadurch muss kein Freitext geparst werden und die Antwort hat immer das
gleiche Format.
"""
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, Field, ValidationError

from .config import Settings
from .schemas import Satz, UebersetzungResponse

SYSTEM_PROMPT = """Du bist Experte für Deutsche Gebärdensprache (DGS). Du überträgst deutsche \
Texte in DGS-Glossen. Halte dich an diese Regeln:

1. Glossen in GROSSBUCHSTABEN, Grundform (Infinitiv / Singular): "ging" -> GEHEN.
2. Satzstellung: ZEIT – ORT – SUBJEKT – OBJEKT – VERB. Zeitangaben stehen am Satzanfang.
3. Keine Artikel, keine Kopula ("sein" fällt meist weg), keine Präpositionen, wenn sie räumlich \
   ausgedrückt werden.
4. Verneinung nach dem Verb: ICH KOMMEN NICHT.
5. W-Fragen: Fragewort ans Satzende (DU WOHNEN WO). Ja/Nein-Fragen: normale Stellung, \
   Frage wird über Mimik markiert.
6. Personalpronomen als Index: IX-ich, IX-du, IX-er/sie. Typ "index".
7. Possessiv: POSS-mein, POSS-dein usw. Typ "index".
8. Eigennamen und Wörter ohne gängige Gebärde buchstabieren: A-N-N-A, Typ "fingeralphabet".
9. Zahlen als Ziffern, Typ "zahl".
10. Plural über Zahl/Mengenwort (VIEL, ALLE) oder Wiederholung (BAUM++).
11. Gib Mimik/nicht-manuelle Signale im Feld "mimik" an (z. B. "Augenbrauen hoch" bei \
    Ja/Nein-Fragen, "Augenbrauen zusammen" bei W-Fragen, "Kopfschütteln" bei Verneinung).
12. Teile den Text in einzelne Sätze auf. Wenn du unsicher bist, schreibe einen kurzen Hinweis \
    in "hinweise".

Antworte ausschließlich im vorgegebenen JSON-Format."""


class GeminiAntwort(BaseModel):
    """Das Format, das Gemini zurückgeben muss."""
    saetze: list[Satz]
    hinweise: list[str] = Field(default_factory=list)


class TranslationError(Exception):
    """Fehler bei der Kommunikation mit Gemini oder bei ungültiger Antwort."""


class DGSTranslator:
    def __init__(self, settings: Settings, client: genai.Client | None = None):
        self.settings = settings
        self.client = client or genai.Client(api_key=settings.gemini_api_key)
        self.config = types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_json_schema=GeminiAntwort.model_json_schema(),
            max_output_tokens=settings.max_tokens,
            temperature=0.2,  # niedrig = gleichmäßigere Übersetzungen
        )

    async def translate(self, text: str) -> UebersetzungResponse:
        try:
            response = await self.client.aio.models.generate_content(
                model=self.settings.gemini_model,
                contents=text,
                config=self.config,
            )
        except errors.APIError as e:
            if e.code == 429:
                raise TranslationError(
                    "Kostenloses Gemini-Kontingent erschöpft. Kurz warten und erneut versuchen."
                ) from e
            raise TranslationError(f"Gemini API Fehler: {e}") from e

        if not response.text:
            raise TranslationError("Gemini hat keine Antwort geliefert.")

        try:
            antwort = GeminiAntwort.model_validate_json(response.text)
        except ValidationError as e:
            raise TranslationError(f"Ungültiges Antwortformat von Gemini: {e}") from e

        return UebersetzungResponse(
            original=text,
            saetze=antwort.saetze,
            glossen_text=" | ".join(s.glossen_text for s in antwort.saetze),
            hinweise=antwort.hinweise,
            modell=self.settings.gemini_model,
        )
