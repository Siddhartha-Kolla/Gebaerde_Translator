# Text-zu-DGS Backend (FastAPI + Gemini)

Wandelt deutschen Text in Glossen der Deutschen Gebärdensprache (DGS) um.

## Setup

```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # Gemini-Key von aistudio.google.com eintragen
uvicorn app.main:app --reload
```

Interaktive Doku: http://localhost:8000/docs

## Endpunkte

| Methode | Pfad                  | Zweck                     |
|---------|-----------------------|---------------------------|
| GET     | `/health`             | Status-Check              |
| POST    | `/api/v1/uebersetzen` | Text → DGS-Glossen        |

### Beispiel

```bash
curl -X POST http://localhost:8000/api/v1/uebersetzen \
  -H "Content-Type: application/json" \
  -d '{"text": "Morgen gehe ich mit meiner Schwester ins Kino."}'
```

Antwort:

```json
{
  "original": "Morgen gehe ich mit meiner Schwester ins Kino.",
  "saetze": [
    {
      "original": "Morgen gehe ich mit meiner Schwester ins Kino.",
      "glossen": [
        {"glosse": "MORGEN", "typ": "gebaerde"},
        {"glosse": "IX-ich", "typ": "index"},
        {"glosse": "POSS-mein", "typ": "index"},
        {"glosse": "SCHWESTER", "typ": "gebaerde"},
        {"glosse": "KINO", "typ": "gebaerde"},
        {"glosse": "GEHEN", "typ": "gebaerde"}
      ],
      "satztyp": "aussage",
      "mimik": null
    }
  ],
  "glossen_text": "MORGEN IX-ich POSS-mein SCHWESTER KINO GEHEN",
  "hinweise": [],
  "modell": "gemini-3.5-flash"
}
```

Das Feld `typ` hilft dem nachfolgenden Team (Avatar/Videos):
`fingeralphabet` → buchstabieren, `zahl` → Zahlgebärde, `index` → Zeigegebärde.

## Fehlercodes

- `413` Text zu lang · `422` leerer/ungültiger Text · `502` Fehler bei Gemini (auch: Kontingent erschöpft) · `500` API-Key fehlt

## Tests

```bash
pytest
```
Die Tests mocken Gemini und brauchen keinen API-Key.

## Struktur

```
app/
  config.py      Einstellungen aus .env
  schemas.py     Request/Response-Modelle (Vertrag mit den anderen Gruppen)
  translator.py  Gemini-Aufruf + DGS-Regeln im System-Prompt
  main.py        FastAPI-Routen
tests/test_api.py
```
