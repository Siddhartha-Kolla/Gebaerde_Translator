"""Zugriffsschutz: App-Token und Begrenzung der Anfragen pro Gerät.

Wichtig: Ein Token, das in der App steckt, lässt sich aus der App wieder auslesen. Es hält Bots und
zufällige Besucher fern, schützt aber nicht gegen jemanden, der die App gezielt untersucht. Dagegen
hilft die Begrenzung der Anfragen: Auch mit Token kann ein einzelner Absender nur begrenzt viel verbrauchen.
"""
import hmac
import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, Request

from .config import Settings, get_settings

TAG_SEKUNDEN = 24 * 3600


def require_app_token(request: Request, settings: Settings = Depends(get_settings)) -> None:
    """Prüft den Header X-App-Token. Ist APP_TOKEN leer, ist der Schutz aus (nur für lokale Entwicklung)."""
    if not settings.app_token:
        return
    gesendet = request.headers.get("X-App-Token", "")
    if not hmac.compare_digest(gesendet.encode(), settings.app_token.encode()):
        raise HTTPException(401, "Ungültiges oder fehlendes App-Token.")


def client_kennung(request: Request, settings: Settings) -> str:
    """Wer fragt an? Hinter einem Proxy oder Tunnel steht die echte Adresse im Header."""
    if settings.trust_proxy_headers:
        for header in ("CF-Connecting-IP", "X-Forwarded-For"):
            wert = request.headers.get(header)
            if wert:
                return wert.split(",")[0].strip()
    return request.client.host if request.client else "unbekannt"


class RateLimiter:
    """Zählt Anfragen pro Absender und Eimer (z. B. "gemini") in den letzten 60 Sekunden und 24 Stunden."""

    def __init__(self):
        self._zeiten: dict[tuple[str, str], deque[float]] = defaultdict(deque)

    def pruefe(self, absender: str, eimer: str, pro_minute: int, pro_tag: int) -> None:
        if pro_minute <= 0 and pro_tag <= 0:
            return
        jetzt = time.monotonic()
        zeiten = self._zeiten[(absender, eimer)]
        while zeiten and jetzt - zeiten[0] > TAG_SEKUNDEN:
            zeiten.popleft()

        letzte_minute = sum(1 for t in zeiten if jetzt - t <= 60)
        if pro_minute > 0 and letzte_minute >= pro_minute:
            warte = max(1, int(60 - (jetzt - next(t for t in zeiten if jetzt - t <= 60))) + 1)
            raise HTTPException(429, "Zu viele Anfragen. Bitte kurz warten.", headers={"Retry-After": str(warte)})
        if pro_tag > 0 and len(zeiten) >= pro_tag:
            raise HTTPException(429, "Das Tageslimit ist erreicht. Bitte morgen wieder versuchen.", headers={"Retry-After": "3600"})
        zeiten.append(jetzt)

        if len(self._zeiten) > 10_000:  # alte, leere Einträge wegräumen
            for schluessel in [k for k, v in self._zeiten.items() if not v]:
                del self._zeiten[schluessel]
