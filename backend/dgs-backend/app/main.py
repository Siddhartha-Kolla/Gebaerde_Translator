"""FastAPI-Schnittstelle: Deutscher Text -> DGS-Glossen.

Start:  uvicorn app.main:app --reload
Doku:   http://localhost:8000/docs
"""
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .config import Settings, get_settings
from .schemas import UebersetzungRequest, UebersetzungResponse
from .translator import DGSTranslator, TranslationError

settings = get_settings()

app = FastAPI(
    title="Text-zu-DGS API",
    description="Wandelt deutschen Text mit Gemini in Glossen der Deutschen Gebärdensprache um.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
)

_translator: DGSTranslator | None = None


def get_translator(settings: Settings = Depends(get_settings)) -> DGSTranslator:
    """Ein Translator pro Prozess. In Tests per dependency_overrides ersetzbar."""
    global _translator
    if _translator is None:
        if not settings.gemini_api_key:
            raise HTTPException(500, "GEMINI_API_KEY ist nicht gesetzt.")
        _translator = DGSTranslator(settings)
    return _translator


@app.get("/health", tags=["System"])
async def health():
    return {"status": "ok", "modell": settings.gemini_model}


@app.post("/api/v1/uebersetzen", response_model=UebersetzungResponse, tags=["Übersetzung"])
async def uebersetzen(
    request: UebersetzungRequest,
    translator: DGSTranslator = Depends(get_translator),
    settings: Settings = Depends(get_settings),
):
    text = request.text.strip()
    if not text:
        raise HTTPException(422, "Text darf nicht leer sein.")
    if len(text) > settings.max_input_chars:
        raise HTTPException(413, f"Text zu lang (max. {settings.max_input_chars} Zeichen).")

    try:
        return await translator.translate(text)
    except TranslationError as e:
        raise HTTPException(502, str(e)) from e
