"""Konfiguration über Umgebungsvariablen bzw. .env-Datei."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash"
    max_tokens: int = 2048
    max_input_chars: int = 2000
    # Max. Größe einer Audiodatei für Speech-to-Text (Gemini erlaubt inline bis ~20 MB)
    max_audio_mb: int = 10
    # Zugriffsschutz. Leerer APP_TOKEN = kein Schutz (nur lokal sinnvoll).
    app_token: str = ""
    # Schaltet GET /api/v1/feedback frei. Leer = die Rückmeldungen sind nicht abrufbar.
    admin_token: str = ""
    # Anfragen, die Gemini aufrufen, pro Absender. 0 = unbegrenzt.
    rate_limit_per_minute: int = 20
    rate_limit_per_day: int = 400
    # Hinter Proxy oder Tunnel (z. B. Cloudflare) die echte Adresse aus den Headern lesen.
    trust_proxy_headers: bool = False
    # Ordner für Cache und Rückmeldungen (SQLite).
    data_dir: str = "data"
    # Kommagetrennte Liste erlaubter Frontend-Origins, z. B. "http://localhost:3000,http://localhost:5173"
    cors_origins: str = "*"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
