<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# ADR-0018. Narzędzia testowe i próg pokrycia

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Decyzja

| Rodzaj | Narzędzie |
|---|---|
| jednostkowe i integracyjne TS | Vitest 3 z `@vitest/coverage-v8`, progi 95% linii, gałęzi, funkcji i instrukcji |
| integracyjne z bazami | Testcontainers (PostgreSQL 18, Valkey) na Dockerze; lokalnie również procesy natywne |
| protokoły poczty | lokalna instancja Stalwarta + `imapflow`, `nodemailer`, `himalaya`, `python-komunikacja` |
| E2E web | Playwright (Chromium z `/danaco-nexus/danaco-cache/playwright`) |
| E2E desktop | WebdriverIO + `tauri-driver` pod `Xvfb` |
| E2E mobile | Maestro na emulatorze Androida |
| wizualne | Playwright `toHaveScreenshot` w Storybook |
| wydajność | k6, generator SMTP (`smtp-load` w `serwer/tools`) |

Rozważone: Jest (wolniejszy, słabsze ESM), Cypress (brak WebKit, gorsza równoległość) — odrzucone.
