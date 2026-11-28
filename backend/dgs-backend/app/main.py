"""FastAPI-Schnittstelle: Deutscher Text / Sprache -> DGS-Glossen.

Start:  uvicorn app.main:app --reload
Doku:   http://localhost:8000/docs
"""
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .config import Settings, get_settings
from .schemas import (
    SpracheUebersetzungResponse,
    TranskriptionResponse,
    UebersetzungRequest,
    UebersetzungResponse,
)
from .speech import SpeechError, SpeechToText, normalisiere_mime_typ
from .translator import DGSTranslator, TranslationError

settings = get_settings()

app = FastAPI(
    title="Text-zu-DGS API",
    description="Wandelt deutschen Text oder gesprochene Sprache mit Gemini in Glossen der "
    "Deutschen Gebärdensprache um.",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
)

_translator: DGSTranslator | None = None
_speech: SpeechToText | None = None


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


def _pruefe_text(text: str, settings: Settings) -> str:
    text = text.strip()
    if not text:
        raise HTTPException(422, "Text darf nicht leer sein.")
    if len(text) > settings.max_input_chars:
        raise HTTPException(413, f"Text zu lang (max. {settings.max_input_chars} Zeichen).")
    return text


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
    return {"status": "ok", "modell": settings.gemini_model}


@app.post("/api/v1/uebersetzen", response_model=UebersetzungResponse, tags=["Übersetzung"])
async def uebersetzen(
    request: UebersetzungRequest,
    translator: DGSTranslator = Depends(get_translator),
    settings: Settings = Depends(get_settings),
):
    text = _pruefe_text(request.text, settings)
    try:
        return await translator.translate(text)
    except TranslationError as e:
        raise HTTPException(502, str(e)) from e


@app.post("/api/v1/transkribieren", response_model=TranskriptionResponse, tags=["Sprache"])
async def transkribieren(
    audio: UploadFile = File(..., description="Audioaufnahme (webm, ogg, wav, mp3, m4a, flac)"),
    speech: SpeechToText = Depends(get_speech),
    settings: Settings = Depends(get_settings),
):
    """Nur Speech-to-Text: Audio -> deutscher Text."""
    text = await _transkribiere(audio, speech, settings)
    return TranskriptionResponse(text=text, modell=settings.gemini_model)


@app.post(
    "/api/v1/sprache-uebersetzen",
    response_model=SpracheUebersetzungResponse,
    tags=["Sprache"],
)
async def sprache_uebersetzen(
    audio: UploadFile = File(..., description="Audioaufnahme (webm, ogg, wav, mp3, m4a, flac)"),
    speech: SpeechToText = Depends(get_speech),
    translator: DGSTranslator = Depends(get_translator),
    settings: Settings = Depends(get_settings),
):
    """Komplett in einem Schritt: Audio -> Text -> DGS-Glossen."""
    text = _pruefe_text(await _transkribiere(audio, speech, settings), settings)
    try:
        ergebnis = await translator.translate(text)
    except TranslationError as e:
        raise HTTPException(502, str(e)) from e
    return SpracheUebersetzungResponse(**ergebnis.model_dump(), transkription=text)
