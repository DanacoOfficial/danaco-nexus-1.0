# Nexus One — zasady obszaru roboczego

Obszar: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus-one`. Po wznowieniu pracy najpierw czytasz ten plik.
Zlecenie źródłowe: treść polecenia `/loop` (dostarczana przy każdym wznowieniu). Indeks decyzji: `DECISIONS.md`.

## Składniki (katalogi jednego repozytorium)
| Katalog | Zawartość | Budowa / testy |
|---|---|---|
| `przegladarka/` | nakładka na Chromium: `patches/`, `overrides/`, `nexus/` (kod C++/GN), `webui/`, `scripts/` | `scripts/sync.sh`, `scripts/apply-patches.sh`, `scripts/build.sh`, `scripts/package.sh`; WebUI: `pnpm -C webui test` |
| `system-projektowy/` | tokeny W3C, Style Dictionary, Lit, React, branding | `pnpm build`, `pnpm test` |
| `sync/` | NestJS: konta, auth, MFA, passkeys, SSO, sesje, subskrypcje, serwer Sync; portal React | `pnpm test`, `pnpm test:int`, `pnpm test:e2e` |
| `chmura/` | NestJS: pliki, wersje, kosz, udostępnianie, backup; portal React | jw. |
| `asystent/` | NestJS: brama modeli (`assistant`), adaptery, SSE; portal React | jw. |
| `infrastruktura/` | compose, Helm, Terraform, Nginx, serwer aktualizacji, monitoring, CI | `scripts/native-stack.sh`, `scripts/verify.sh` |

Pliki pamięci, `docs/research` i `docs/adr` w katalogu głównym są wspólne dla wszystkich składników.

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
- `~` zamknięty do zapisu: cache narzędzi przez zmienne (`przegladarka/scripts/env.sh`).
- Pliki tymczasowe: `$TMPDIR`; logi długich procesów: `logs/<nazwa>.log` (nie w git).
- Docker dostępny od 12:22 (grupa `docker`); w starszych sesjach: `/usr/bin/sg docker -c "…"` (uwaga: `sg` w PATH to ast-grep).
- E2E portali (`pnpm test:e2e`) i przebiegi Chromium tego samego `out/` uruchamiać pojedynczo — równoległe przebiegi dzielą porty i katalogi, jeden zamyka drugiemu stos.
- Długie operacje: `nohup … > logs/x.log 2>&1 &`; kompilacja Chromium z `nice -n 10 ionice -c3`.
- Zasoby WebUI przeglądarki GRIT bierze z `przegladarka/webui/dist`: po zmianie `webui/src` najpierw `pnpm -C przegladarka/webui build` (robi to `scripts/build.sh`), inaczej ninja spakuje stare pliki. Przed ręcznym uruchomieniem `out/*/chrome` (pakowanie, pomiary) budować też cel `chrome` — samo `browser_tests` zostawia w binarce przeglądarki stare zasoby WebUI.
- Nie edytuj źródeł Chromium w trakcie `autoninja`: plik skompilowany w chwili edycji dostaje `.o`
  nowszy od źródła i następna budowa go pomija. Po takiej edycji `touch <plik>` przed budową.
- Błędy kompilacji bez budowy (także w trakcie `autoninja`): `python3 przegladarka/scripts/syntax-check.py
  <plik nakładki> patches/<NNN>.patch` (flagi z `out/linux-x64-testing/compile_commands.json`,
  `gn gen --export-compile-commands=nexus_unittests,browser_tests out/linux-x64-testing`).
  Jeden przebieg naraz (wspólny katalog roboczy w `out/`). Nowe identyfikatory `IDS_NEXUS_*` są
  „undeclared”, dopóki budowa nie wygeneruje `nexus_strings.h` — to nie błąd kodu. Łatki
  sprawdzane wersją z `feat/omnibox-ask` lub nowszą (starsza nie nakładała łatek na kopie).
- Pliki generowane (`nexus_webui_strings.h`, `strings.generated.ts`, `.grd`, `.xtb`) tylko z
  `generate-strings.py` — nie formatować ich ani nie przywracać `git checkout`.
- Usługi serwerowe (konto/Gaia, Sync, aktualizacje) trafiają na przedsionek i produkcję wyłącznie jako wersje
  wspólnych skryptów `repozytorium/wydania` (`nexus-one.conf`): `infrastruktura/deploy/stos/README.md`.
- Bez subagentów i workflow (wymóg zlecenia).
