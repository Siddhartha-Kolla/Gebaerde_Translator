<p align="center">
  <img src="docs/media/banner.png" alt="SignBridge: Deutsche Sätze in Deutsche Gebärdensprache" width="100%">
</p>

<p align="center">
  <a href="#schnellstart">Schnellstart</a> ·
  <a href="#funktionen">Funktionen</a> ·
  <a href="#so-funktioniert-es">Architektur</a> ·
  <a href="backend/README.md">Backend-Doku</a>
</p>

<p align="center">
  <img alt="Expo" src="https://img.shields.io/badge/Expo-React_Native-12201D?style=flat-square&logo=expo&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-12201D?style=flat-square&logo=typescript&logoColor=white">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-12201D?style=flat-square&logo=fastapi&logoColor=white">
  <img alt="Gemini" src="https://img.shields.io/badge/Gemini-12201D?style=flat-square&logo=googlegemini&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-12201D?style=flat-square&logo=docker&logoColor=white">
  <img alt="Sprache" src="https://img.shields.io/badge/Sprache-Deutsch_→_DGS-F2B01E?style=flat-square">
</p>

---

**SignBridge** ist eine Handy-App, die deutsche Sätze in Deutsche Gebärdensprache (DGS) übersetzt. Man tippt oder spricht einen Satz, ein Sprachmodell bringt ihn in DGS-Reihenfolge, und die App zeigt die Gebärden als Videos nacheinander. Tempo, Schleife und einzelne Gebärden lassen sich steuern.

Entstanden bei der HPI Code Night 2026.

<table>
  <tr>
    <td width="300" valign="top">
      <img src="docs/media/demo.gif" alt="Der Satz „Ich gehe morgen ins Kino.“ wird übersetzt und Gebärde für Gebärde abgespielt" width="270">
    </td>
    <td valign="top">
      <h3>Vom Satz zur Gebärde</h3>
      <ol>
        <li><b>Eingeben.</b> Satz tippen oder per Mikrofon sprechen.</li>
        <li><b>Umstellen.</b> Gemini wandelt den Satz in <b>Glossen</b> um, die Wörter in DGS-Reihenfolge: <code>MORGEN ICH KINO GEHEN</code>.</li>
        <li><b>Zeigen.</b> Zu jeder Glosse sucht der Video-Server die passende Gebärde und schneidet die Ruhepausen weg.</li>
        <li><b>Üben.</b> Die aktuelle Gebärde ist gelb markiert. Spiegeln, 0,25-faches Tempo und „Gebärde wiederholen“ helfen beim Nachmachen.</li>
      </ol>
      <p>Fehlt zu einem Wort ein Video, wird es aus Buchstabenvideos buchstabiert. Ohne Internet laufen gespeicherte Favoriten und Vokabeln weiter.</p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/media/screens.png" alt="Startseite, Übersetzung, Wörterbuch und Fingeralphabet der App" width="100%">
</p>

## Funktionen

| | |
|---|---|
| **Übersetzen** | Text oder Sprache → DGS-Glossen → Gebärdenvideos. Jeder Satz wird nur einmal an Gemini geschickt, danach antwortet der Cache sofort. |
| **Player** | Tempo 0,25× bis 1×, Spiegeln, Schleife, einzelne Gebärde wiederholen, Glossenzeile mit der laufenden Gebärde. |
| **Lernen** | Wörterbuch mit Varianten, Fingeralphabet, Buchstabierübung und Vokabelkarten mit Wiederholungsplan. |
| **Gespeichert** | Verlauf und Favoriten auf dem Gerät, Favoriten auch offline. |
| **Rückmeldung** | „Stimmt etwas nicht?“ meldet eine Übersetzung und lässt sie beim nächsten Mal neu berechnen. |
| **Hell und dunkel** | Folgt dem System. Gut lesbar mit Atkinson Hyperlegible Next, großen Touch-Flächen und genau einer Akzentfarbe. |

<details>
<summary>Dunkles Design</summary>
<br>
<p align="center"><img src="docs/media/app-result_dark.png" alt="Übersetzung im dunklen Design" width="300"></p>
</details>

## So funktioniert es

```mermaid
flowchart LR
    A["App<br/>Expo · React Native"] -->|"Satz oder Audio"| B["Übersetzungs-Server<br/>FastAPI · Port 8000"]
    B -->|"Prompt"| G(["Gemini"])
    G -->|"Glossen"| B
    B <-->|"Cache · Limits · Feedback"| D[("SQLite")]
    B -->|"MORGEN ICH KINO GEHEN"| A
    A -->|"Glossen"| C["Video-Server<br/>FastAPI · Port 8001"]
    C -->|"Suche und Schnittzeiten"| S(["SignDict"])
    C -->|"Video-Link pro Glosse"| A
```

- **Übersetzungs-Server** ([backend/dgs-backend](backend/dgs-backend)): Prompt, Gemini-Aufruf, SQLite-Cache, Begrenzung pro Absender (20 pro Minute, 400 pro Tag), App-Token und Rückmeldungen.
- **Video-Server** ([backend/bild-server](backend/bild-server)): sucht jede Glosse bei SignDict, nimmt nur exakte Treffer, buchstabiert den Rest und findet mit OpenCV Start und Ende der eigentlichen Gebärde.
- **App** ([frontend/sign-frontend](frontend/sign-frontend)): Expo Router, Nativewind, `expo-video`. Der Video-Server ist optional, ohne ihn zeigt die App nur die Glossen.

```
frontend/sign-frontend/   Expo-App (React Native, TypeScript)
backend/dgs-backend/      Text und Sprache → DGS-Glossen (FastAPI + Gemini)
backend/bild-server/      Glossen → Gebärdenvideos (FastAPI + SignDict)
docs/media/               Bilder und Demo für dieses README
```

## Schnellstart

**1. Backend** (Docker)

```bash
cd backend
cp dgs-backend/.env.example dgs-backend/.env     # Windows: copy dgs-backend\.env.example dgs-backend\.env
```

Trage in `dgs-backend/.env` hinter `GEMINI_API_KEY=` deinen Schlüssel ein. Den bekommst du kostenlos auf <https://aistudio.google.com> unter „Get API key“. Er gehört nur ins Backend, die App braucht ihn nicht.

```bash
docker compose up --build
```

Prüfen: <http://localhost:8000/health>. Ohne Docker steht der Weg in [backend/README.md](backend/README.md).

**2. App** (Node.js, Expo Go auf dem Handy)

```bash
cd frontend/sign-frontend
npm install
cp .env.example .env.local
```

Trage in `.env.local` die Adresse deines PCs im WLAN ein (Windows: `ipconfig`, sonst `ifconfig`), nicht `localhost`, denn das wäre auf dem Handy das Handy selbst:

```
EXPO_PUBLIC_DGS_API_URL=http://192.168.178.20:8000
EXPO_PUBLIC_VIDEO_API_URL=http://192.168.178.20:8001
```

```bash
npx expo start -c
```

QR-Code mit Expo Go scannen, PC und Handy im selben WLAN. Die Adressen lassen sich später auch in der App ändern: Einstellungen → Erweitert → Server. Ohne Adressen läuft die App im Demo-Modus mit den eingegebenen Wörtern als Glossen.

## Weiterlesen

- [backend/README.md](backend/README.md): Einrichtung ohne Docker, Einstellungen, Endpunkte, Fehlerbehebung
- [frontend/sign-frontend/README.md](frontend/sign-frontend/README.md): App, Befehle, APK bauen

## Danksagung

Die Gebärdenvideos stammen von [SignDict](https://signdict.org). Urheber und Lizenz stehen in der App unter jedem Video, auch in den Bildern oben. Die Übersetzung läuft über Gemini von Google.
