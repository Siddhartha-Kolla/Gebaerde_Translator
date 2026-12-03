# SignBridge Backend

Zwei kleine FastAPI-Dienste, die zusammen aus einem deutschen Satz eine Folge von Gebärdenvideos machen:

```
App ──► dgs-backend (Port 8000)   deutscher Text oder Sprache ──► DGS-Glossen   (Gemini)
App ──► bild-server (Port 8001)   Glossen ──► Gebärdenvideo pro Glosse           (SignDict)
```

Die App ruft die Dienste nacheinander auf. Der `bild-server` ist optional. Ohne ihn zeigt die App nur die Glossen.

## Schnellstart mit Docker

Voraussetzung: Docker Desktop (oder Docker Engine mit dem Compose-Plugin) und ein kostenloser Gemini-Key von <https://aistudio.google.com>.

```bash
cd backend
cp dgs-backend/.env.example dgs-backend/.env     # Windows: copy dgs-backend\.env.example dgs-backend\.env
# GEMINI_API_KEY in dgs-backend/.env eintragen
docker compose up --build
```

Der erste Start baut die Images und dauert etwa eine Minute. Danach starten die Dienste in wenigen Sekunden.

| Dienst | Adresse | Prüfen |
|---|---|---|
| dgs-backend | http://localhost:8000 | http://localhost:8000/health |
| bild-server | http://localhost:8001 | http://localhost:8001/ |
| API-Doku | http://localhost:8000/docs | |

Nützliche Befehle:

```bash
docker compose up -d --build      # im Hintergrund starten (nach Codeänderungen mit --build)
docker compose logs -f            # Logs ansehen
docker compose down               # stoppen und Container entfernen
```

Sind die Ports 8000 oder 8001 schon belegt, ändere sie beim Start:
`DGS_PORT=18000 VIDEO_PORT=18001 docker compose up` (Windows PowerShell: `$env:DGS_PORT=18000; docker compose up`).

## Ohne Docker

Für jeden Dienst ein eigenes Terminal und eine eigene virtuelle Umgebung.

```bash
# dgs-backend
cd backend/dgs-backend
python -m venv venv
venv\Scripts\activate            # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env             # Key eintragen
uvicorn app.main:app --host 0.0.0.0 --port 8000

# bild-server
cd backend/bild-server
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8001
```

`--host 0.0.0.0` ist nötig, damit ein Handy im selben WLAN den Server erreicht. Mit dem Standard `127.0.0.1` geht das nicht.

**Wichtig ohne Docker:** Nur der Übersetzungs-Server liest die `.env`. Der Video-Server nimmt `APP_TOKEN`, `TRUST_PROXY_HEADERS` und `RATE_LIMIT_PER_MINUTE_VIDEO` aus der Shell. Wenn du einen Token benutzt, setze ihn dort ebenfalls (PowerShell: `$env:APP_TOKEN="dein-token"; uvicorn main:app --host 0.0.0.0 --port 8001`, bash: `APP_TOKEN=dein-token uvicorn main:app --host 0.0.0.0 --port 8001`). Mit Docker Compose passiert das automatisch.

## Einstellungen (`dgs-backend/.env`)

Jede Einstellung ist in [`dgs-backend/.env.example`](dgs-backend/.env.example) erklärt. Die Tabelle fasst sie zusammen.

| Variable | Standard | Bedeutung |
|---|---|---|
| `GEMINI_API_KEY` | – | Pflicht. Ohne Key antworten die Endpunkte mit Fehler 500. |
| `GEMINI_MODEL` | `gemini-3.5-flash` | Modell für Übersetzung und Spracherkennung. |
| `MAX_TOKENS` | `2048` | Obergrenze für die Antwortlänge von Gemini. |
| `MAX_INPUT_CHARS` | `2000` | Längster erlaubter Text. |
| `MAX_AUDIO_MB` | `10` | Größte erlaubte Audiodatei. |
| `APP_TOKEN` | leer | Gemeinsames Geheimnis mit der App. Ist es gesetzt, lehnen beide Dienste Anfragen ohne passenden Header `X-App-Token` ab. Leer = kein Schutz, nur für lokale Entwicklung. |
| `ADMIN_TOKEN` | leer | Schaltet das Abrufen der Rückmeldungen frei (siehe unten). |
| `RATE_LIMIT_PER_MINUTE` | `20` | Anfragen an Gemini pro Absender und Minute. `0` = unbegrenzt. |
| `RATE_LIMIT_PER_DAY` | `400` | Dasselbe pro Tag. |
| `RATE_LIMIT_PER_MINUTE_VIDEO` | `60` | Anfragen an den Video-Server pro Absender und Minute. `0` = unbegrenzt. |
| `TRUST_PROXY_HEADERS` | `false` | Auf `true`, wenn der Dienst hinter einem Tunnel oder Proxy (z. B. Cloudflare) läuft. Sonst zählen alle Nutzer als ein Absender. |
| `DATA_DIR` | `data` | Ordner für Cache und Rückmeldungen (SQLite). In Docker das Volume `dgs-data`. |
| `CORS_ORIGINS` | `*` | Erlaubte Web-Adressen. Die App auf dem Handy braucht das nicht, nur ein Browser. Für `expo start --web` ergänze `http://localhost:8081`. |

Nach einer Änderung der `.env` Dienst neu starten (`docker compose up -d --force-recreate dgs-backend`).

Zum Modell: `gemini-3.5-flash-lite` antwortete im Test in etwa einer Sekunde, `gemini-3.5-flash` brauchte 13 bis 38 Sekunden. Der Gratis-Tarif erlaubt pro Modell nur wenige Anfragen am Tag (bei `gemini-3.5-flash` waren es 20). Ist ein Modell aufgebraucht, hilft ein anderes mit eigenem Kontingent.

## Endpunkte

**dgs-backend** (Port 8000, ausführlich in [dgs-backend/README.md](dgs-backend/README.md))

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/health` | Status und aktives Modell |
| POST | `/api/v1/uebersetzen` | `{"text": "..."}` → DGS-Glossen |
| POST | `/api/v1/transkribieren` | Audio (`multipart`, Feld `audio`) → deutscher Text |
| POST | `/api/v1/sprache-uebersetzen` | Audio → Text → Glossen in einem Schritt |
| POST | `/api/v1/feedback` | „Übersetzung stimmt nicht“ melden |
| GET | `/api/v1/feedback` | Gesammelte Rückmeldungen lesen (nur mit `ADMIN_TOKEN`) |

**bild-server** (Port 8001)

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/` | Status |
| POST | `/api/glossary-videos` | `{"glossary_text": "MORGEN ICH KINO GEHEN"}` → ein Video pro Glosse |
| GET | `/api/search?q=kino&limit=12` | Wörterbuch: alle Gebärden zu einem Wort, genaue Treffer zuerst, mit Schnittzeiten. Mehrere Treffer sind Varianten. |

Der `bild-server` sucht jede Glosse bei SignDict und nimmt nur einen exakten Treffer. Gibt es keinen, buchstabiert er das Wort aus Buchstabenvideos. Zu jedem Video liefert er außerdem Start- und Endzeit der eigentlichen Gebärde, damit die App die Ruhepausen überspringen kann. Dafür braucht er OpenCV, das im Docker-Image schon enthalten ist.

Zum Ausprobieren:

```bash
curl -X POST http://localhost:8000/api/v1/uebersetzen \
  -H "Content-Type: application/json" \
  -d '{"text": "Morgen gehe ich ins Kino."}'

curl -X POST http://localhost:8001/api/glossary-videos \
  -H "Content-Type: application/json" \
  -d '{"glossary_text": "MORGEN ICH KINO GEHEN"}'
```

## Übersetzungs-Cache

Jeder Satz wird nur einmal an Gemini geschickt. Danach kommt die Antwort aus einer kleinen SQLite-Datenbank (`data/app.sqlite3`, in Docker das Volume `dgs-data`), sofort und ohne Kontingent. Groß- und Kleinschreibung und doppelte Leerzeichen spielen keine Rolle, ein Fragezeichen schon. In der Antwort steht `aus_cache: true`.

Ändert sich der Prompt oder das Modell, wird automatisch neu übersetzt. Es gibt nichts zu leeren. Nur Anfragen, die wirklich Gemini aufrufen, zählen für das Limit.

## Schutz des Servers

Wenn der Server aus dem Internet erreichbar ist (Tunnel, Hosting), kann jeder, der die Adresse kennt, euer Gemini-Kontingent verbrauchen. Zwei Maßnahmen:

1. **App-Token.** Erzeuge eins mit `python -c "import secrets; print(secrets.token_urlsafe(24))"` und trage es in `dgs-backend/.env` als `APP_TOKEN=...` und in der App in `.env.local` als `EXPO_PUBLIC_APP_TOKEN=...` ein. Beide Dienste prüfen es. `/health` bleibt offen.
2. **Begrenzung pro Absender.** Standard sind 20 Gemini-Anfragen pro Minute und 400 pro Tag. Läuft der Server hinter Cloudflare oder einem anderen Proxy, setze `TRUST_PROXY_HEADERS=true`.

Ehrlich gesagt: Ein Token, das in der App steckt, lässt sich wieder herausholen. Es hält Bots und Neugierige fern, aber nicht jemanden, der die App gezielt untersucht. Dagegen hilft die Begrenzung, denn auch mit Token kann ein Absender nur begrenzt viel verbrauchen.

## Rückmeldungen

In der App gibt es unter jeder Übersetzung „Stimmt etwas nicht?“. Der Satz, die Glossen und die Angaben der Person landen in der Datenbank, und der Cache-Eintrag des Satzes wird gelöscht, damit er beim nächsten Mal neu übersetzt wird. Lesen kannst du sie, wenn `ADMIN_TOKEN` gesetzt ist:

```bash
curl -H "X-Admin-Token: <dein-admin-token>" http://localhost:8000/api/v1/feedback
```

Damit lässt sich der Prompt gezielt verbessern. Die Rückmeldungen enthalten die Sätze der Nutzer, behandle sie entsprechend vertraulich.

## App verbinden

In `frontend/sign-frontend/.env.local`:

```
EXPO_PUBLIC_DGS_API_URL=http://<IP-deines-PCs>:8000
EXPO_PUBLIC_VIDEO_API_URL=http://<IP-deines-PCs>:8001
EXPO_PUBLIC_APP_TOKEN=<dasselbe wie APP_TOKEN im Backend, falls gesetzt>
```

Nimm die WLAN-Adresse deines PCs (`ipconfig` unter Windows, `ifconfig` unter macOS/Linux), nicht `localhost`. Danach die App mit `npx expo start -c` neu starten. Die Adressen werden beim Bauen fest eingetragen.

Ob das Handy den Server erreicht, siehst du am schnellsten, wenn du `http://<IP>:8000/health` im Handy-Browser öffnest.

## Tests

Die Tests brauchen weder Gemini-Key noch Internet.

```bash
cd backend/dgs-backend && pytest
cd backend/bild-server && pytest
```

## Fehlerbehebung

| Problem | Ursache und Lösung |
|---|---|
| `env file ... not found` beim Start | `.env` fehlt. Siehe Schnellstart, zweiter Schritt. |
| Fehler 500 „GEMINI_API_KEY ist nicht gesetzt“ | Key in `dgs-backend/.env` eintragen, Dienst neu starten. |
| Fehler 502 „Kontingent erschöpft“ | Tageslimit des Gratis-Tarifs erreicht. Anderes Modell in `GEMINI_MODEL` eintragen oder bis zum nächsten Tag warten. |
| Fehler 401 „App ist nicht freigeschaltet“ | `APP_TOKEN` im Backend und `EXPO_PUBLIC_APP_TOKEN` in der App stimmen nicht überein, oder die App wurde nach der Änderung nicht mit `npx expo start -c` neu gestartet. |
| Fehler 429 „Zu viele Anfragen“ | Das Limit pro Absender ist erreicht. Hinter einem Tunnel ohne `TRUST_PROXY_HEADERS=true` teilen sich alle Nutzer ein Limit. |
| Übersetzung dauert sehr lange | Meist das Modell. Probiere `gemini-3.5-flash-lite`. |
| Port schon belegt | Ports ändern, siehe Schnellstart. |
| Handy erreicht den Server nicht, am PC geht es | Die Windows-Firewall blockiert. Erlaube Docker Desktop (oder Python) im privaten Netz. Ist das nicht gewünscht, geht es auch per USB (`adb reverse tcp:8000 tcp:8000`, dann `http://localhost:8000` in der App) oder über einen Tunnel wie `cloudflared`. Ein Tunnel macht den Server öffentlich erreichbar, also nur für Tests nutzen. |
| Video fehlt für ein Wort | SignDict hat keinen exakten Treffer. Der Dienst buchstabiert das Wort, wenn alle Buchstaben vorhanden sind. Sonst zeigt die App den Text. |

## Struktur

```
backend/
  docker-compose.yml     startet beide Dienste
  dgs-backend/           Text und Sprache → DGS-Glossen
    app/                 config, schemas, translator (Prompt), speech, store (Cache, Rückmeldungen), security, main
    tests/
    Dockerfile  .env.example
  bild-server/           Glossen → Videos
    main.py              Suche, Auswahl des Treffers, Buchstabieren
    trim.py              findet die Gebärde im Video (Schnittzeiten)
    tests/
    Dockerfile
```
