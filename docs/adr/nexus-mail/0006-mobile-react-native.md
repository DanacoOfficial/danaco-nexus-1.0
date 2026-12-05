<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0006-mobile-react-native.md -->
<!-- Responsibility:   Documents 0006-mobile-react-native.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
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

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
