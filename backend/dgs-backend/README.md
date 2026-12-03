# Übersetzungs-Server (`dgs-backend`)

FastAPI-Dienst, der deutschen Text und gesprochene Sprache mit Gemini in DGS-Glossen umwandelt. Jeder Satz wird nur einmal übersetzt, danach antwortet ein SQLite-Cache. Docker, Schutz des Servers und Fehlerbehebung stehen in der [Backend-Anleitung](../README.md).

## Starten

Python 3.11 oder neuer, dazu ein Gemini-Key von <https://aistudio.google.com>.

```bash
python -m venv venv
venv\Scripts\activate              # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env               # Windows: copy .env.example .env
```

Trage in `.env` den Schlüssel ein (`GEMINI_API_KEY=...`), alle Einstellungen sind in [`.env.example`](.env.example) erklärt. Dann:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Prüfen: <http://localhost:8000/health>. API-Doku: <http://localhost:8000/docs>.

## Endpunkte

Mit gesetztem `APP_TOKEN` verlangen alle außer `/health` den Header `X-App-Token`.

| Methode | Pfad | Zweck |
|---|---|---|
| `GET` | `/health` | Status und Modell |
| `POST` | `/api/v1/uebersetzen` | Text → Glossen |
| `POST` | `/api/v1/transkribieren` | Audio (Feld `audio`) → Text |
| `POST` | `/api/v1/sprache-uebersetzen` | Audio → Text → Glossen |
| `POST` | `/api/v1/feedback` | Falsche Übersetzung melden |
| `GET` | `/api/v1/feedback` | Rückmeldungen lesen, nur mit `ADMIN_TOKEN` |

```bash
curl -X POST http://localhost:8000/api/v1/uebersetzen \
  -H "Content-Type: application/json" \
  -d '{"text": "Morgen gehe ich ins Kino."}'
```

```json
{
  "original": "Morgen gehe ich ins Kino.",
  "saetze": [{
    "original": "Morgen gehe ich ins Kino.",
    "glossen": [
      {"glosse": "MORGEN", "typ": "gebaerde"},
      {"glosse": "ICH", "typ": "index"},
      {"glosse": "KINO", "typ": "gebaerde"},
      {"glosse": "GEHEN", "typ": "gebaerde"}
    ],
    "satztyp": "aussage",
    "mimik": null
  }],
  "glossen_text": "MORGEN ICH KINO GEHEN",
  "hinweise": [],
  "modell": "gemini-3.5-flash",
  "aus_cache": false
}
```

`typ` ist `gebaerde`, `fingeralphabet` (buchstabieren), `zahl`, `index` (Pronomen) oder `klassifikator`. `sprache-uebersetzen` antwortet im selben Format plus `transkription`. Audio: webm, ogg, wav, mp3, m4a/aac, flac, höchstens `MAX_AUDIO_MB`.

Fehler: `401` Token falsch, `413` zu lang, `415` Audioformat, `422` leer oder keine Sprache erkannt, `429` Limit erreicht, `500` Schlüssel fehlt, `502` Gemini-Fehler oder Kontingent erschöpft.

## Tests

```bash
pytest          # ersetzt Gemini durch Attrappen, kein Schlüssel nötig
```

## Struktur

```
app/   main.py (Routen), config.py, schemas.py, translator.py (Prompt), speech.py,
       store.py (SQLite: Cache, Rückmeldungen), security.py (Token, Limits)
tests/
```
