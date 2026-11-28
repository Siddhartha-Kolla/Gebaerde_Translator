"""Tests für Speech-to-Text mit gemocktem Gemini – ohne API-Key und ohne Internet."""
import json
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import app, get_speech, get_translator
from app.speech import SpeechToText, normalisiere_mime_typ
from app.translator import DGSTranslator
from tests.test_api import FAKE_ANTWORT

TRANSKRIPT = "Morgen gehe ich mit meiner Schwester ins Kino."


class FakeSpeechModels:
    def __init__(self):
        self.text = TRANSKRIPT
        self.letzter_mime_typ = None

    async def generate_content(self, model, contents, config):
        assert config.response_mime_type == "application/json"
        self.letzter_mime_typ = contents[1].inline_data.mime_type
        return SimpleNamespace(text=json.dumps({"text": self.text}))


class FakeTranslateModels:
    async def generate_content(self, model, contents, config):
        assert contents == TRANSKRIPT
        return SimpleNamespace(text=json.dumps(FAKE_ANTWORT))


speech_models = FakeSpeechModels()
settings = Settings(gemini_api_key="test")
fake_speech = SpeechToText(settings, client=SimpleNamespace(aio=SimpleNamespace(models=speech_models)))
fake_translator = DGSTranslator(
    settings, client=SimpleNamespace(aio=SimpleNamespace(models=FakeTranslateModels()))
)

client = TestClient(app)


_vorherige_overrides: dict = {}


def setup_function():
    _vorherige_overrides.clear()
    _vorherige_overrides.update(app.dependency_overrides)
    app.dependency_overrides[get_speech] = lambda: fake_speech
    app.dependency_overrides[get_translator] = lambda: fake_translator
    speech_models.text = TRANSKRIPT


def teardown_function():
    app.dependency_overrides.clear()
    app.dependency_overrides.update(_vorherige_overrides)


def audio(mime="audio/webm;codecs=opus", daten=b"RIFF-fake-audio"):
    return {"audio": ("aufnahme.webm", daten, mime)}


def test_mime_typ_normalisierung():
    assert normalisiere_mime_typ("audio/webm;codecs=opus") == "audio/webm"
    assert normalisiere_mime_typ("audio/mpeg") == "audio/mp3"
    assert normalisiere_mime_typ("image/png") is None
    assert normalisiere_mime_typ(None) is None


def test_transkribieren():
    r = client.post("/api/v1/transkribieren", files=audio())
    assert r.status_code == 200
    assert r.json()["text"] == TRANSKRIPT
    assert speech_models.letzter_mime_typ == "audio/webm"


def test_sprache_uebersetzen():
    r = client.post("/api/v1/sprache-uebersetzen", files=audio("audio/wav"))
    assert r.status_code == 200
    data = r.json()
    assert data["transkription"] == TRANSKRIPT
    assert data["original"] == TRANSKRIPT
    assert data["glossen_text"] == "MORGEN IX-ich POSS-mein SCHWESTER KINO GEHEN"


def test_falsches_format():
    assert client.post("/api/v1/transkribieren", files=audio("image/png")).status_code == 415


def test_leere_datei():
    assert client.post("/api/v1/transkribieren", files=audio(daten=b"")).status_code == 422


def test_zu_grosse_datei():
    gross = b"0" * (settings.max_audio_mb * 1024 * 1024 + 1)
    assert client.post("/api/v1/transkribieren", files=audio(daten=gross)).status_code == 413


def test_keine_sprache_erkannt():
    speech_models.text = "   "
    assert client.post("/api/v1/sprache-uebersetzen", files=audio()).status_code == 422


def test_ohne_datei():
    assert client.post("/api/v1/transkribieren").status_code == 422
