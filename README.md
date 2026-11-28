# SignBridge

Eine Handy-App, die deutsche Sätze in Deutsche Gebärdensprache (DGS) übersetzt. Man tippt oder spricht einen Satz, ein Sprachmodell bringt ihn in DGS-Reihenfolge, und die App zeigt die Gebärden als Videos nacheinander. Tempo, Schleife und einzelne Gebärden lassen sich steuern.

Zum Lernen gibt es ein Wörterbuch (mit Varianten), ein Fingeralphabet mit Buchstabierübung und Vokabelkarten mit Wiederholungsplan. Dazu Übungshilfen am Player: Spiegeln, 0,25-faches Tempo und eine Gebärde wiederholen.

```
frontend/sign-frontend/   Expo-App (React Native, TypeScript)
backend/dgs-backend/      Text und Sprache → DGS-Glossen (FastAPI + Gemini)
backend/bild-server/      Glossen → Gebärdenvideos (FastAPI + SignDict)
```

## Schnellstart

**1. Backend** (Docker, ein Gemini-Key von <https://aistudio.google.com>)

```bash
cd backend
cp dgs-backend/.env.example dgs-backend/.env     # Key eintragen
docker compose up --build
```

Ohne Docker, die Einstellungen und Fehlerbehebung stehen in [backend/README.md](backend/README.md).

**2. App** (Node.js, Expo Go auf dem Handy)

```bash
cd frontend/sign-frontend
npm install
cp .env.example .env.local        # IP-Adresse deines PCs eintragen
npx expo start -c
```

Den QR-Code mit Expo Go scannen. PC und Handy müssen im selben WLAN sein. Ohne Server-Adresse läuft die App im Demo-Modus mit den eingegebenen Wörtern als Glossen.

## Weiterlesen

- [backend/README.md](backend/README.md): Einrichtung, Einstellungen, Endpunkte, Fehlerbehebung
- [backend/dgs-backend/README.md](backend/dgs-backend/README.md): Übersetzungs-API im Detail
- [frontend/sign-frontend/.env.example](frontend/sign-frontend/.env.example): Server-Adressen der App

Die Gebärdenvideos stammen von [SignDict](https://signdict.org). Urheber und Lizenz stehen in der App unter jedem Video.
