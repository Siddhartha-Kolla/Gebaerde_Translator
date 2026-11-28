# Text-zu-DGS Backend (FastAPI + Gemini)

Wandelt deutschen Text in Glossen der Deutschen Gebärdensprache (DGS) um.

Schnellstart mit Docker und Überblick über beide Backend-Dienste: [../README.md](../README.md)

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
| POST    | `/api/v1/transkribieren` | Sprache (Audio) → Text |
| POST    | `/api/v1/sprache-uebersetzen` | Sprache (Audio) → Text → DGS-Glossen |

## Speech-to-Text

Die Spracherkennung läuft ebenfalls über Gemini (gleicher API-Key, kein extra Dienst).
Das Audio wird als `multipart/form-data` im Feld **`audio`** hochgeladen.
Formate: webm, ogg, wav, mp3, m4a/aac, flac · max. `MAX_AUDIO_MB` (Standard 10 MB).

```bash
# nur Text erkennen
curl -X POST http://localhost:8000/api/v1/transkribieren -F "audio=@aufnahme.wav"
# -> {"text": "Morgen gehe ich mit meiner Schwester ins Kino.", "modell": "..."}

# alles in einem Schritt: Audio -> Text -> Glossen
curl -X POST http://localhost:8000/api/v1/sprache-uebersetzen -F "audio=@aufnahme.wav"
```

`/sprache-uebersetzen` liefert genau dasselbe Format wie `/uebersetzen`, plus das Feld
`transkription` (der erkannte Text). Das Frontend kann also den Rest unverändert weiterverwenden.

Beispiel fürs Frontend (Mikrofon im Browser aufnehmen):

```js
const blob = new Blob(chunks, { type: "audio/webm" });   // aus MediaRecorder
const form = new FormData();
form.append("audio", blob, "aufnahme.webm");
const res = await fetch("http://localhost:8000/api/v1/sprache-uebersetzen", { method: "POST", body: form });
const data = await res.json();   // data.transkription, data.saetze, data.glossen_text ...
```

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
        {"glosse": "ICH", "typ": "index"},
        {"glosse": "MEIN", "typ": "index"},
        {"glosse": "SCHWESTER", "typ": "gebaerde"},
        {"glosse": "KINO", "typ": "gebaerde"},
        {"glosse": "GEHEN", "typ": "gebaerde"}
      ],
      "satztyp": "aussage",
      "mimik": null
    }
  ],
  "glossen_text": "MORGEN ICH MEIN SCHWESTER KINO GEHEN",
  "hinweise": [],
  "modell": "gemini-3.5-flash"
}
```

Das Feld `typ` hilft dem nachfolgenden Team (Avatar/Videos):
`fingeralphabet` → buchstabieren, `zahl` → Zahlgebärde, `index` → Zeigegebärde.

## Fehlercodes

- `413` Text/Audiodatei zu lang · `415` Audioformat nicht unterstützt · `422` leerer/ungültiger Text, leere Audiodatei oder keine Sprache erkannt · `502` Fehler bei Gemini (auch: Kontingent erschöpft) · `500` API-Key fehlt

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
  speech.py      Speech-to-Text (Audio -> Text) über Gemini
  main.py        FastAPI-Routen
tests/test_api.py
tests/test_speech.py
```
