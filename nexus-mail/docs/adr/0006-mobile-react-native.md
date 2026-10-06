# ADR-0006. Aplikacja mobilna: React Native (Expo)

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Rozważone warianty

| Kryterium | React Native (Expo, nowa architektura) | Flutter |
|---|---|---|
| Współdzielenie z webem | `jmap-client`, `domain`, `sync`, `i18n`, typy — 100% | brak (Dart) — przepisanie klienta JMAP i logiki |
| Listy z tysiącami wiadomości | FlashList (recykling), 60 fps przy stałej wysokości wiersza | ListView.builder — bardzo dobre |
| Push APNs/FCM | `expo-notifications` | `firebase_messaging` |
| Offline | SQLite (`expo-sqlite`) przez adapter `packages/sync` | sqflite/drift |
| Keychain / biometria | `expo-secure-store`, `expo-local-authentication` | `flutter_secure_storage`, `local_auth` |
| Budowa na hoście | Android SDK, Gradle, emulator dostępne | to samo |

## Decyzja

React Native z Expo (prebuild, bez Expo Go), testy E2E Maestro na emulatorze Androida.

## Konsekwencje

Logika domenowa nie może zależeć od DOM ani Node — pakiety współdzielone mają testy uruchamiane
w środowisku bez `window`.
