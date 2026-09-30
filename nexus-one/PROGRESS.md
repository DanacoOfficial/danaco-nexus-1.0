# Postęp

Ostatnia aktualizacja: 2026-09-29.

| Faza | Stan | Bramka | Uwagi |
|---|---|---|---|
| F0 Środowisko | ukończona | `docs/research/environment.md` | Chromium 154.0.8037.57 przypięty |
| F1 Research Chromium | ukończona | `python3 tools/check-chromium-paths.py` — 119/119 ścieżek istnieje w drzewie 154.0.8037.57 | 10 dokumentów w `docs/research/` |
| F2 Architektura | ukończona | `python3 tools/check-mermaid.py docs/architecture/*.md` (18/18) | PRD, C4, sekwencje, model danych, kontrakty, ADR 0001–0018 |
| F3 Design System | ukończona (nexus-design-system `5df6929`) | `pnpm test` 122/122, pokrycie 99,0%/96,9%; `pnpm test:visual` 160/160 (parytet Lit=React, axe) | 4 motywy, ruch, 18 komponentów; logotyp przeprojektowany w rodzinie Danaco Nexus (ADR-0020, kierunek „Brama”, geometria w `packages/brand/src/draw.ts`) + 119 assetów; nakładka `nexus-one-browser` `47c64df` |
| F4 Account | ukończona (nexus-account `48e2a1c`) | `pnpm test` 205/205 (unit, integracja Testcontainers, portal w Chromium), pokrycie 98,8% linii / 96,1% gałęzi; `pnpm test:e2e` 2/2 (rejestracja → e-mail → logowanie → TOTP → logowanie z MFA, axe bez serious/critical); `apps/api/openapi.json` generowany i sprawdzany testem kontraktu | API + portal React; poprawka bezpieczeństwa: asercja passkey w MFA związana z kontem wyzwania |
| F5 Sync | serwer ukończony (nexus-account `62282ce`); test z dwiema przeglądarkami → F8 | `pnpm test` 216/216, pokrycie gałęzi 95,5%; `sync.test.ts`: dwa klienty protokołu synchronizują zakładki i hasła, baza zawiera wyłącznie szyfrogram haseł | ADR-0021; `docs/sync.md`; punkt wejścia `sync-main.ts` |
| F6 Cloud | API i portal ukończone (nexus-cloud `54e416a`); E2E portalu Cloud → F14 | `pnpm test` 51/51 (unit, integracja z PostgreSQL/Valkey/MinIO/ClamAV, portal w Chromium), pokrycie 98,2% linii / 95,2% gałęzi; `openapi.json` sprawdzany testem kontraktu | ADR-0023, ADR-0024; `docs/uploads.md` |
| F7 Copilot | do zrobienia | | |
| F8 Rdzeń przeglądarki | do zrobienia | | |
| F9 WebUI | do zrobienia | | |
| F10 Bezpieczeństwo | do zrobienia | | |
| F11 Wydajność | do zrobienia | | |
| F12 CI/CD | do zrobienia | | |
| F13 Dokumentacja | do zrobienia | | |
| F14 Walidacja | do zrobienia | | |

## Procesy w tle
- brak. `logs/build-linux-x64-testing.log` — budowa `linux-x64-testing chrome` zakończona sukcesem (przed zmianą ikon; nowe ikony wejdą przy przyrostowej budowie F8).

## Uwagi środowiskowe
- Zawsze `. tools/dev-env.sh` przed pnpm/Playwright (własny magazyn pnpm, przeglądarki Playwright).
- Chromium: `. nexus-one-browser/scripts/env.sh` (cache depot_tools, BOTO_CONFIG, bez GOROOT).

## Następny krok
F7 Nexus Copilot (`nexus-copilot`, moduł `assistant`): brama modeli z adapterami OpenAI, Anthropic, Gemini, Ollama, OpenRouter; czat SSE (`meta`, `delta`, `error`, `done`), zadania summarize/translate/explain, analiza dokumentów, historia rozmów, własne klucze (szyfrowane), limity i fallback; portal React pod `/assistant/`; testy integracyjne na Ollama, kontraktowe na nagranych odpowiedziach.
Polecenie właściciela „nowy logotyp spójny z Danaco Nexus” — wykonane (ADR-0020); nie powtarzać.
F4 Nexus Account (NestJS) równolegle z kompilacją Chromium; F1 dokumenty research z weryfikacją ścieżek `rg` w drzewie.
