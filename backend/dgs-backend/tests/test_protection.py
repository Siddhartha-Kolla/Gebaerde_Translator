"""Cache, Zugriffsschutz, Begrenzung und Rückmeldungen. Gemini ist gemockt."""
import json
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app import main
from app.config import Settings
from app.main import app, get_settings, get_speech, get_translator
from app.schemas import Glosse, Satz, UebersetzungResponse
from app.speech import SpeechToText
from app.translator import TranslationError

client = TestClient(app)


class FakeTranslator:
    def __init__(self):
        self.aufrufe = 0
        self.fehler = False

    async def translate(self, text: str) -> UebersetzungResponse:
        self.aufrufe += 1
        if self.fehler:
            raise TranslationError("Gemini kaputt")
        satz = Satz(original=text, glossen=[Glosse(glosse="KINO")])
        return UebersetzungResponse(original=text, saetze=[satz], glossen_text="KINO", modell="test")


@pytest.fixture
def translator():
    fake = FakeTranslator()
    app.dependency_overrides[get_translator] = lambda: fake
    yield fake
    app.dependency_overrides.pop(get_translator, None)


@pytest.fixture
def einstellungen():
    """Setzt eigene Einstellungen für einen Test."""

    def setze(**werte) -> Settings:
        s = Settings(gemini_api_key="x", **werte)
        app.dependency_overrides[get_settings] = lambda: s
        return s

    yield setze
    app.dependency_overrides.pop(get_settings, None)


def uebersetze(text, **kwargs):
    return client.post("/api/v1/uebersetzen", json={"text": text}, **kwargs)


# --- Cache ---


def test_zweite_anfrage_kommt_aus_dem_cache(translator):
    erste = uebersetze("Ich gehe ins Kino.")
    zweite = uebersetze("  ich   GEHE ins kino. ")
    assert erste.json()["aus_cache"] is False
    assert zweite.json()["aus_cache"] is True
    assert zweite.json()["original"] == "ich   GEHE ins kino."  # der aktuelle Satz, nicht der erste
    assert translator.aufrufe == 1


def test_fragezeichen_macht_einen_anderen_eintrag(translator):
    uebersetze("Du kommst?")
    uebersetze("Du kommst.")
    assert translator.aufrufe == 2


def test_neuer_prompt_macht_den_cache_ungueltig(translator, monkeypatch):
    uebersetze("Hallo")
    monkeypatch.setattr(main, "PROMPT_VERSION", "andere-version")
    assert uebersetze("Hallo").json()["aus_cache"] is False
    assert translator.aufrufe == 2


def test_fehler_werden_nicht_gecacht(translator):
    translator.fehler = True
    assert uebersetze("Hallo").status_code == 502
    translator.fehler = False
    assert uebersetze("Hallo").json()["aus_cache"] is False
    assert translator.aufrufe == 2


# --- Begrenzung ---


def test_begrenzung_pro_minute(translator, einstellungen):
    einstellungen(rate_limit_per_minute=2)
    assert uebersetze("Eins").status_code == 200
    assert uebersetze("Zwei").status_code == 200
    dritte = uebersetze("Drei")
    assert dritte.status_code == 429
    assert int(dritte.headers["Retry-After"]) >= 1


def test_cache_treffer_zaehlen_nicht_fuer_das_limit(translator, einstellungen):
    einstellungen(rate_limit_per_minute=1)
    for _ in range(5):
        assert uebersetze("Immer derselbe Satz").status_code == 200
    assert translator.aufrufe == 1


def test_tageslimit(translator, einstellungen):
    einstellungen(rate_limit_per_minute=0, rate_limit_per_day=1)
    assert uebersetze("Eins").status_code == 200
    assert uebersetze("Zwei").status_code == 429


def test_limit_gilt_pro_absender_hinter_proxy(translator, einstellungen):
    einstellungen(rate_limit_per_minute=1, trust_proxy_headers=True)
    assert uebersetze("Eins", headers={"CF-Connecting-IP": "1.1.1.1"}).status_code == 200
    assert uebersetze("Zwei", headers={"CF-Connecting-IP": "1.1.1.1"}).status_code == 429
    assert uebersetze("Drei", headers={"CF-Connecting-IP": "2.2.2.2"}).status_code == 200


def test_proxy_header_wird_ohne_einstellung_ignoriert(translator, einstellungen):
    einstellungen(rate_limit_per_minute=1)
    assert uebersetze("Eins", headers={"CF-Connecting-IP": "1.1.1.1"}).status_code == 200
    # gefälschte Adresse hilft nicht
    assert uebersetze("Zwei", headers={"CF-Connecting-IP": "9.9.9.9"}).status_code == 429


def test_transkribieren_ist_begrenzt(einstellungen):
    einstellungen(rate_limit_per_minute=1)

    class Modelle:
        async def generate_content(self, model, contents, config):
            return SimpleNamespace(text=json.dumps({"text": "Hallo"}))

    fake = SpeechToText(Settings(gemini_api_key="x"), client=SimpleNamespace(aio=SimpleNamespace(models=Modelle())))
    app.dependency_overrides[get_speech] = lambda: fake
    try:
        datei = {"audio": ("a.m4a", b"audio", "audio/mp4")}
        assert client.post("/api/v1/transkribieren", files=datei).status_code == 200
        assert client.post("/api/v1/transkribieren", files=datei).status_code == 429
    finally:
        app.dependency_overrides.pop(get_speech, None)


# --- App-Token ---


def test_ohne_token_geht_alles_lokal(translator, einstellungen):
    einstellungen(app_token="")
    assert uebersetze("Hallo").status_code == 200


@pytest.mark.parametrize("header", [{}, {"X-App-Token": "falsch"}])
def test_falsches_oder_fehlendes_token(translator, einstellungen, header):
    einstellungen(app_token="geheim")
    assert uebersetze("Hallo", headers=header).status_code == 401
    assert translator.aufrufe == 0


def test_richtiges_token(translator, einstellungen):
    einstellungen(app_token="geheim")
    assert uebersetze("Hallo", headers={"X-App-Token": "geheim"}).status_code == 200


def test_health_braucht_kein_token(monkeypatch):
    monkeypatch.setattr(main, "settings", Settings(app_token="geheim"))
    antwort = client.get("/health")
    assert antwort.status_code == 200
    assert antwort.json()["geschuetzt"] is True


# --- Rückmeldungen ---

RUECKMELDUNG = {"original": "Ich gehe ins Kino.", "glossen_text": "KINO ICH", "korrektur": "ICH KINO GEHEN", "kommentar": "Verb fehlt"}


def test_rueckmeldung_wird_gespeichert_und_cache_geleert(translator, einstellungen):
    einstellungen(admin_token="admin")
    uebersetze("Ich gehe ins Kino.")
    assert uebersetze("Ich gehe ins Kino.").json()["aus_cache"] is True

    antwort = client.post("/api/v1/feedback", json=RUECKMELDUNG)
    assert antwort.status_code == 200
    assert antwort.json()["ok"] is True

    # Der Satz wird beim nächsten Mal neu übersetzt
    assert uebersetze("Ich gehe ins Kino.").json()["aus_cache"] is False

    liste = client.get("/api/v1/feedback", headers={"X-Admin-Token": "admin"})
    assert liste.status_code == 200
    eintrag = liste.json()[0]
    assert eintrag["original"] == "Ich gehe ins Kino."
    assert eintrag["korrektur"] == "ICH KINO GEHEN"
    assert eintrag["kommentar"] == "Verb fehlt"


def test_rueckmeldungen_ohne_admin_token_nicht_abrufbar(einstellungen):
    einstellungen(admin_token="")
    assert client.get("/api/v1/feedback").status_code == 404


def test_rueckmeldungen_mit_falschem_admin_token(einstellungen):
    einstellungen(admin_token="admin")
    assert client.get("/api/v1/feedback", headers={"X-Admin-Token": "nope"}).status_code == 401


def test_rueckmeldung_braucht_app_token(einstellungen):
    einstellungen(app_token="geheim")
    assert client.post("/api/v1/feedback", json=RUECKMELDUNG).status_code == 401


def test_rueckmeldung_ist_begrenzt(einstellungen):
    einstellungen(rate_limit_per_minute=1)
    assert client.post("/api/v1/feedback", json=RUECKMELDUNG).status_code == 200
    assert client.post("/api/v1/feedback", json=RUECKMELDUNG).status_code == 429


def test_zu_lange_rueckmeldung_wird_abgelehnt():
    zu_lang = {**RUECKMELDUNG, "kommentar": "x" * 1001}
    assert client.post("/api/v1/feedback", json=zu_lang).status_code == 422
