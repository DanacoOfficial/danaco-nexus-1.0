# Postęp

Ostatnia aktualizacja: 2026-09-29.

| Faza | Stan | Bramka | Uwagi |
|---|---|---|---|
| F0 Środowisko | ukończona | `docs/research/environment.md` | Chromium 154.0.8037.57 przypięty |
| F1 Research Chromium | ukończona | `python3 tools/check-chromium-paths.py` — 118/118 ścieżek istnieje w drzewie 154.0.8037.57 | 10 dokumentów w `docs/research/` |
| F2 Architektura | ukończona | `python3 tools/check-mermaid.py docs/architecture/*.md` (18/18) | PRD, C4, sekwencje, model danych, kontrakty, ADR 0001–0018 |
| F3 Design System | ukończona (nexus-design-system `ac85ee8`) | `pnpm test` 113/113, pokrycie 99,1%/96,9%; `pnpm test:visual` 160/160 (parytet Lit=React, axe) | 4 motywy, ruch, 18 komponentów, logo + 119 assetów |
| F4 Account | do zrobienia | | |
| F5 Sync | do zrobienia | | |
| F6 Cloud | do zrobienia | | |
| F7 Copilot | do zrobienia | | |
| F8 Rdzeń przeglądarki | do zrobienia | | |
| F9 WebUI | do zrobienia | | |
| F10 Bezpieczeństwo | do zrobienia | | |
| F11 Wydajność | do zrobienia | | |
| F12 CI/CD | do zrobienia | | |
| F13 Dokumentacja | do zrobienia | | |
| F14 Walidacja | do zrobienia | | |

## Procesy w tle
- `logs/build-linux-x64-testing.log` — `scripts/build.sh linux-x64-testing chrome` (start 13:00 UTC; host współdzielony z inną budową, load ~100).

## Uwagi środowiskowe
- Zawsze `. tools/dev-env.sh` przed pnpm/Playwright (własny magazyn pnpm, przeglądarki Playwright).
- Chromium: `. nexus-one-browser/scripts/env.sh` (cache depot_tools, BOTO_CONFIG, bez GOROOT).

## Następny krok
F4 Nexus Account (NestJS) równolegle z kompilacją Chromium; F1 dokumenty research z weryfikacją ścieżek `rg` w drzewie.
