"""Pydantic-Modelle für Request und Response (= der Vertrag mit Frontend/Avatar-Team)."""
from enum import Enum

from pydantic import BaseModel, Field


class GlossenTyp(str, Enum):
    gebaerde = "gebaerde"              # normale Gebärde, z. B. HAUS
    fingeralphabet = "fingeralphabet"  # ein Buchstabe pro Glosse, z. B. M, A, I
    zahl = "zahl"                      # Zahlgebärde, z. B. 3
    index = "index"                    # Pronomen / Possessiv, z. B. ICH, MEIN
    klassifikator = "klassifikator"    # Klassifikator-/Verlaufsgebärde


class Satztyp(str, Enum):
    aussage = "aussage"
    ja_nein_frage = "ja_nein_frage"
    w_frage = "w_frage"
    aufforderung = "aufforderung"


class Glosse(BaseModel):
    glosse: str = Field(..., description="Glosse in Großbuchstaben", examples=["MORGEN"])
    typ: GlossenTyp = GlossenTyp.gebaerde


class Satz(BaseModel):
    original: str = Field(..., description="Der deutsche Ausgangssatz")
    glossen: list[Glosse]
    satztyp: Satztyp = Satztyp.aussage
    mimik: str | None = Field(None, description="Nicht-manuelle Signale, z. B. 'Augenbrauen hoch'")

    @property
    def glossen_text(self) -> str:
        return " ".join(g.glosse for g in self.glossen)


class UebersetzungRequest(BaseModel):
    text: str = Field(..., min_length=1, examples=["Morgen gehe ich mit meiner Schwester ins Kino."])


class UebersetzungResponse(BaseModel):
    original: str
    saetze: list[Satz]
    glossen_text: str = Field(..., description="Alle Glossen als ein String, Sätze mit ' | ' getrennt")
    hinweise: list[str] = Field(default_factory=list, description="Anmerkungen der KI, z. B. Unsicherheiten")
    modell: str
    aus_cache: bool = Field(False, description="True, wenn die Antwort aus dem Cache kam und Gemini nicht gefragt wurde")


class TranskriptionResponse(BaseModel):
    text: str = Field(..., description="Erkannter deutscher Text aus der Audioaufnahme")
    modell: str


class SpracheUebersetzungResponse(UebersetzungResponse):
    """Wie UebersetzungResponse, plus der erkannte Text aus der Audioaufnahme.

    `original` enthält ebenfalls den erkannten Text, damit das Frontend beide
    Endpunkte (Text und Sprache) gleich behandeln kann.
    """
    transkription: str = Field(..., description="Erkannter deutscher Text aus der Audioaufnahme")


class FeedbackRequest(BaseModel):
    """Rückmeldung: Die Übersetzung stimmt nicht."""
    original: str = Field(..., min_length=1, max_length=2000, description="Der deutsche Satz")
    glossen_text: str = Field(..., min_length=1, max_length=4000, description="Die angezeigten Glossen")
    korrektur: str | None = Field(None, max_length=2000, description="So wäre es richtig (Glossen oder Beschreibung)")
    kommentar: str | None = Field(None, max_length=1000)


class FeedbackResponse(BaseModel):
    ok: bool = True
    id: int


class FeedbackEintrag(BaseModel):
    id: int
    erstellt: float
    original: str
    glossen: str
    korrektur: str | None = None
    kommentar: str | None = None
    modell: str | None = None
