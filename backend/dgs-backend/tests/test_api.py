"""Tests mit gemocktem Gemini-Client – laufen ohne API-Key und ohne Internet."""
import json
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import app, get_translator
from app.translator import DGSTranslator

FAKE_ANTWORT = {
    "saetze": [
        {
            "original": "Morgen gehe ich mit meiner Schwester ins Kino.",
            "glossen": [
                {"glosse": "MORGEN", "typ": "gebaerde"},
                {"glosse": "IX-ich", "typ": "index"},
                {"glosse": "POSS-mein", "typ": "index"},
                {"glosse": "SCHWESTER", "typ": "gebaerde"},
                {"glosse": "KINO", "typ": "gebaerde"},
                {"glosse": "GEHEN", "typ": "gebaerde"},
            ],
            "satztyp": "aussage",
            "mimik": None,
        }
    ],
    "hinweise": [],
}


class FakeModels:
    async def generate_content(self, model, contents, config):
        assert config.response_mime_type == "application/json"
        return SimpleNamespace(text=json.dumps(FAKE_ANTWORT))


fake_client = SimpleNamespace(aio=SimpleNamespace(models=FakeModels()))
fake_translator = DGSTranslator(Settings(gemini_api_key="test"), client=fake_client)
app.dependency_overrides[get_translator] = lambda: fake_translator
client = TestClient(app)


def test_health():
    assert client.get("/health").json()["status"] == "ok"


def test_uebersetzen():
    r = client.post("/api/v1/uebersetzen", json={"text": "Morgen gehe ich mit meiner Schwester ins Kino."})
    assert r.status_code == 200
    data = r.json()
    assert data["glossen_text"] == "MORGEN IX-ich POSS-mein SCHWESTER KINO GEHEN"
    assert data["saetze"][0]["glossen"][1]["typ"] == "index"


def test_leerer_text():
    assert client.post("/api/v1/uebersetzen", json={"text": "   "}).status_code == 422


def test_zu_langer_text():
    assert client.post("/api/v1/uebersetzen", json={"text": "a" * 5000}).status_code == 413
