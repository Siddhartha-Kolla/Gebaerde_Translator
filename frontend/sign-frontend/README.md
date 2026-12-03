# SignBridge App

Expo-App (React Native, TypeScript) für Android und iOS. Deutsche Sätze tippen oder sprechen und als Deutsche Gebärdensprache in Videos ansehen. Überblick und Schnellstart stehen im [Haupt-README](../../README.md).

## Starten

```bash
npm install
cp .env.example .env.local      # Windows: copy .env.example .env.local
npx expo start -c
```

In `.env.local` stehen die Adressen der beiden Server ([Backend](../../backend/README.md)). Nach jeder Änderung mit `-c` neu starten. Ohne Adressen läuft die App im Demo-Modus.

Die Adressen und das App-Token lassen sich auch in der App ändern: **Einstellungen → Erweitert → Server**. Dort gibt es auch „Verbindung testen“. Leere Felder nutzen die Werte aus `.env.local`.

## Befehle

| Befehl | Zweck |
|---|---|
| `npx expo start -c` | Entwicklungsserver (Expo Go, Emulator) |
| `npm run web` | im Browser, `http://localhost:8081` muss in `CORS_ORIGINS` des Backends stehen |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Typen prüfen |

## Android-APK bauen

Mit [EAS Build](https://docs.expo.dev/build/introduction/), ein kostenloses Expo-Konto reicht:

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure          # einmalig, legt eas.json an
npx eas-cli@latest build --platform android --profile preview
```

Baust du ohne `EXPO_PUBLIC_*`-Adressen, steckt keine Server-Adresse in der APK. Die Nutzer tragen sie dann unter Einstellungen → Erweitert ein.

## Struktur

```
src/app/          Bildschirme (Expo Router): Übersetzen, Lernen, Gespeichert, Einstellungen
src/components/   translate/ (Player, Eingabe), learn/, settings/, ui/, brand/
src/api/          Zugriff auf Übersetzungs- und Video-Server
src/hooks/  lib/  store/   Player, Wiederholungsplan, Offline-Speicher, Zustand
src/constants/    theme.ts: Farben, Schrift, Abstände
```
