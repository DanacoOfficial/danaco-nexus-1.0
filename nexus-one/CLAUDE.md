# Nexus One — zasady obszaru roboczego

Obszar: `/danaco/nexus-one2`. Po wznowieniu pracy najpierw czytasz ten plik i `PROGRESS.md`.
Zlecenie źródłowe: treść polecenia `/loop` (dostarczana przy każdym wznowieniu). Blokady zewnętrzne: `BLOCKERS.md`. Indeks decyzji: `DECISIONS.md`.

## Repozytoria (każde z osobnym `git`)
| Katalog | Zawartość | Budowa / testy |
|---|---|---|
| `nexus-one-browser/` | nakładka na Chromium: `patches/`, `overrides/`, `nexus/` (kod C++/GN), `webui/`, `scripts/` | `scripts/sync.sh`, `scripts/apply-patches.sh`, `scripts/build.sh`, `scripts/package.sh`; WebUI: `pnpm -C webui test` |
| `nexus-design-system/` | tokeny W3C, Style Dictionary, Lit, React, branding | `pnpm build`, `pnpm test` |
| `nexus-account/` | NestJS: konta, auth, MFA, passkeys, SSO, sesje, subskrypcje, serwer Sync; portal React | `pnpm test`, `pnpm test:int`, `pnpm test:e2e` |
| `nexus-cloud/` | NestJS: pliki, wersje, kosz, udostępnianie, backup; portal React | jw. |
| `nexus-copilot/` | NestJS: brama modeli (`assistant`), adaptery, SSE; portal React | jw. |
| `nexus-infra/` | compose, Helm, Terraform, Nginx, serwer aktualizacji, monitoring, CI | `scripts/native-stack.sh`, `scripts/verify.sh` |

Obszar roboczy (ten katalog) jest osobnym repozytorium: pliki pamięci, `docs/research`, `docs/adr` wspólne.

## Konwencje
- Commity: Conventional Commits, stopka `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- TypeScript `strict`, ESLint + Prettier; C++ wg Chromium Style Guide + `clang-format`; GN przez `gn format`.
- Kod po angielsku (identyfikatory, komentarze), dokumentacja po polsku.
- Identyfikatory modułu asystenta AI: `assistant` (ADR-0009); nazwa marketingowa tylko w zasobach tekstowych.
- Błędy HTTP: RFC 9457 Problem Details; logi JSON (pino); OpenTelemetry.
- Konfiguracja przez zmienne środowiskowe walidowane schematem przy starcie; sekrety nigdy w repozytorium.
- Pokrycie ≥ 95% linii i gałęzi, egzekwowane w konfiguracji testów i CI.
- Brak `TODO`/`FIXME` w kodzie produkcyjnym.

## Środowisko hosta
- `~` zamknięty do zapisu: cache narzędzi przez zmienne (`nexus-one-browser/scripts/env.sh`).
- Pliki tymczasowe: `$TMPDIR`; logi długich procesów: `logs/<nazwa>.log` (nie w git).
- Docker dostępny od 12:22 (grupa `docker`); w starszych sesjach: `/usr/bin/sg docker -c "…"` (uwaga: `sg` w PATH to ast-grep).
- E2E portali (`pnpm test:e2e`) i przebiegi Chromium tego samego `out/` uruchamiać pojedynczo — równoległe przebiegi dzielą porty i katalogi, jeden zamyka drugiemu stos.
- Długie operacje: `nohup … > logs/x.log 2>&1 &`; kompilacja Chromium z `nice -n 10 ionice -c3`.
- Zasoby WebUI przeglądarki GRIT bierze z `nexus-one-browser/webui/dist`: po zmianie `webui/src` najpierw `pnpm -C nexus-one-browser/webui build` (robi to `scripts/build.sh`), inaczej ninja spakuje stare pliki. Przed ręcznym uruchomieniem `out/*/chrome` (pakowanie, pomiary) budować też cel `chrome` — samo `browser_tests` zostawia w binarce przeglądarki stare zasoby WebUI.
- Nie edytuj źródeł Chromium w trakcie `autoninja`: plik skompilowany w chwili edycji dostaje `.o`
  nowszy od źródła i następna budowa go pomija. Po takiej edycji `touch <plik>` przed budową.
- Błędy kompilacji bez budowy (także w trakcie `autoninja`): `python3 nexus-one-browser/scripts/syntax-check.py
  <plik nakładki> patches/<NNN>.patch` (flagi z `out/linux-x64-testing/compile_commands.json`,
  `gn gen --export-compile-commands=nexus_unittests,browser_tests out/linux-x64-testing`).
  Jeden przebieg naraz (wspólny katalog roboczy w `out/`). Nowe identyfikatory `IDS_NEXUS_*` są
  „undeclared”, dopóki budowa nie wygeneruje `nexus_strings.h` — to nie błąd kodu. Łatki
  sprawdzane wersją z `feat/omnibox-ask` lub nowszą (starsza nie nakładała łatek na kopie).
- Pliki generowane (`nexus_webui_strings.h`, `strings.generated.ts`, `.grd`, `.xtb`) tylko z
  `generate-strings.py` — nie formatować ich ani nie przywracać `git checkout`.
- Równolegle działa inna sesja w `/danaco/nexus-one1` — nie dotykać jej plików ani procesów.
- Bez subagentów i workflow (wymóg zlecenia).
