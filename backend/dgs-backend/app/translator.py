"""Übersetzung Deutsch -> DGS-Glossen über die Gemini API (kostenloses Kontingent).

Gemini wird über ein JSON-Schema gezwungen, strukturiertes JSON zu liefern.
Dadurch muss kein Freitext geparst werden und die Antwort hat immer das
gleiche Format.
"""
import hashlib

from google import genai
from google.genai import errors, types
from pydantic import BaseModel, Field, ValidationError

from .config import Settings
from .schemas import Satz, UebersetzungResponse

SYSTEM_PROMPT = """Du wandelst deutsche Sätze in DGS-nahe Glossen um (Deutsche Gebärdensprache). Du gibst keine Erklärungen, sondern nur das vorgegebene JSON.

AUFBAU DER ANTWORT
- Pro deutschem Satz ein Eintrag in "saetze", in der Reihenfolge des Textes. "original" ist der deutsche Satz unverändert.
- "glossen": die Gebärden in DGS-Reihenfolge, jede Gebärde ein eigener Eintrag. Eine "glosse" ist ein einzelnes Wort in GROSSBUCHSTABEN, ohne Satzzeichen, ohne Präfixe wie "IX-" oder "POSS-", ohne Zusätze wie "++". Einzige Ausnahme: ER/SIE und SEIN/IHR.
- "typ" jeder Glosse:
  gebaerde = normale Gebärde (der Normalfall),
  index = Pronomen und Possessiv (ICH, DU, ER/SIE, WIR, IHR, MEIN, DEIN, SEIN/IHR, UNSER),
  fingeralphabet = ein einzelner Buchstabe, ein Buchstabe pro Eintrag,
  zahl = Zahl als Ziffern.
  Den Typ "klassifikator" nie verwenden.
- "satztyp": aussage, ja_nein_frage, w_frage oder aufforderung. Ein Fragezeichen gehört nie in eine Glosse. Dass es eine Frage ist, steht nur im "satztyp" und in der "mimik".
- "mimik": nicht-manuelle Signale des Satzes. ja_nein_frage = "Augenbrauen hoch", w_frage = "Augenbrauen zusammen", Verneinung = "Kopfschütteln". Sonst null.
- "hinweise": normalerweise leer. Nur wenn etwas wirklich unklar oder nicht übertragbar ist, ein kurzer Satz. Keine Erklärungen zur Grammatik.

REGELN
- Zeit- und Ortsangaben zuerst (GESTERN, MORGEN, JETZT).
- Thema zuerst, das Verb eher am Ende (Subjekt, Objekt, Verb).
- Fragewörter ans Satzende. Ja/Nein-Fragen behalten die normale Stellung.
- Verneinung (NICHT, KEIN, NIE) nach dem Verb.
- Weglassen: Artikel, Hilfsverben (ist, hat, wird), "zu", Flexionsendungen und Präpositionen, die der Gebärdenraum ersetzt.
- Verben im Infinitiv, Adjektive ohne Endung, Nomen im Singular (ESSEN, nicht "esse"). Der Plural entsteht nur über eine Zahl oder ein Mengenwort (VIEL, ALLE).
- Pronomen: ICH, DU, ER/SIE, WIR, IHR. Possessiv: MEIN, DEIN, SEIN/IHR, UNSER.
- "heißen" und "nennen" werden zu NAME.
- Fingeralphabet nur für Eigennamen und Abkürzungen, jeder Buchstabe ein eigener Eintrag (M, A, I). Alltagswörter immer als ganze Gebärde (APFEL).
- Zahlen als Ziffern (25), Typ "zahl".
- Den Wortschatz klein halten. Füllwörter und Feinheiten ohne eigene Gebärde weglassen (nochmal, eigentlich, mal, doch, ja, halt). Statt "wie", "wie heißt", "was für" einfach WAS verwenden.
- Einfache, gängige Gebärden verwenden. Keine Fachgebärden erfinden.

SATZARTEN
- Aufforderungen (Imperativ, Bitten, auch höfliche wie "Kannst du bitte ..."): "satztyp" aufforderung, das Modalverb entfällt dabei, "mimik" "direkter Blick, bestimmter Ausdruck". Das angesprochene Pronomen steht immer am Anfang (DU, bei mehreren Personen IHR), danach Objekt und Verb. Die Videos zeigen jede Gebärde einzeln ohne Mimik, deshalb macht nur das Pronomen die Aufforderung erkennbar. BITTE bleibt erhalten und steht vor dem Pronomen.
- Modalverben (müssen, können, wollen, dürfen, sollen): als eigene Gebärde (MÜSSEN, KÖNNEN, WOLLEN, DÜRFEN, SOLLEN) nach dem Vollverb am Satzende. Die Verneinung folgt danach (DÜRFEN NICHT).
- Vergangenheit: Mit Zeitangabe (gestern, letzte Woche) genügt diese. Ohne Zeitangabe steht FERTIG nach dem Verb.
- Bedingung: WENN ... DANN. Grund: erst der Grund, dann DESHALB und das Ergebnis. Weitere Nebensätze in kurze Hauptsätze zerlegen. "und" weglassen, "aber" wird ABER, "oder" wird ODER.
- Passiv in Aktiv umformen, wenn das ohne Bedeutungsverlust geht.

BEISPIELE (Satz -> Glossen)
Mein Name ist Mai. -> MEIN NAME M A I          (MEIN index, M A I fingeralphabet, aussage)
Wie fühlst du dich? -> DU FÜHLEN WAS           (w_frage)
Wie geht es dir heute? -> HEUTE DU FÜHLEN WAS  (w_frage)
Ich esse gerne Apfel. -> ICH ESSEN GERN APFEL
Und wie heißt du nochmal? -> DU NAME WAS       (w_frage)
Gestern war ich im Kino. -> GESTERN ICH KINO GEHEN
Hast du Hunger? -> DU HUNGER                   (ja_nein_frage)
Ich habe keinen Hunger. -> ICH HUNGER NICHT    (Mimik Kopfschütteln)
Morgen gehen wir ins Kino. Kommst du mit? -> zwei Sätze: MORGEN WIR KINO GEHEN | DU MIT KOMMEN
Ich bin 25 Jahre alt. -> ICH ALT 25            (25 zahl)
Lies das Buch! -> DU BUCH LESEN                (aufforderung)
Komm bitte her! -> BITTE DU HIER KOMMEN        (aufforderung)
Macht eure Hausaufgaben! -> IHR HAUSAUFGABE MACHEN (aufforderung)
Ich muss morgen arbeiten. -> MORGEN ICH ARBEITEN MÜSSEN
Kannst du mir helfen? -> DU ICH HELFEN KÖNNEN  (ja_nein_frage)
Kannst du mir bitte helfen? -> BITTE DU ICH HELFEN  (aufforderung)
Hier darf man nicht rauchen. -> HIER RAUCHEN DÜRFEN NICHT
Ich habe das Buch gelesen. -> BUCH ICH LESEN FERTIG
Wenn es regnet, bleibe ich zu Hause. -> WENN REGEN DANN ICH ZUHAUSE BLEIBEN
Ich komme nicht, weil ich krank bin. -> ICH KRANK DESHALB ICH KOMMEN NICHT"""


# Ändert sich der Prompt, ändert sich diese Kennung und der Übersetzungs-Cache wird automatisch ungültig.
PROMPT_VERSION = hashlib.sha256(SYSTEM_PROMPT.encode()).hexdigest()[:12]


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
