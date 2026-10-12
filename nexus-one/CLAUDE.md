# Nexus One — zasady obszaru roboczego

Obszar: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus-one`. Po wznowieniu pracy najpierw czytasz ten plik.
Źródła wymagań: `docs/architecture/prd.md`, ADR (`docs/adr/`), `docs/validation/gates.md`, `docs/android-plan.md`, `docs/integration/`; plan i rejestr decyzji właściciela: `docs/audyt-2026-10-11/plan-ukonczenia.md` w repozytorium głównym. Indeks decyzji: `DECISIONS.md`.

## Składniki (katalogi jednego repozytorium)
| Katalog | Zawartość | Budowa / testy |
|---|---|---|
| `przegladarka/` | nakładka na Chromium: `patches/`, `overrides/`, `nexus/` (kod C++/GN), `webui/`, `scripts/` | `scripts/sync.sh`, `scripts/apply-patches.sh`, `scripts/build.sh`, `scripts/package.sh`; WebUI: `pnpm -C webui test` |
| `system-projektowy/` | tokeny W3C, Style Dictionary, Lit, React, branding | `pnpm build`, `pnpm test` |
| `sync/` | NestJS: fasada OAuth/Gaia z wymianą tokenu Nexus Home, serwer Sync (konta prowadzi Nexus Home, ADR-0051) | `pnpm test`, `pnpm test:int` |
| `infrastruktura/` | `deploy/` (stos systemd + Compose, skrypty wydań), serwer aktualizacji, e2e; CI usunięte 7.10 | `deploy/stos/stack.sh`, `pnpm -C infrastruktura/update-server test` |

Usunięte 11.10.2026 (historia w git): `chmura/` (ADR-0041: pliki to API Nexusa), `asystent/` (ADR-0043: asystent to rozmowy Nexusa) oraz warianty `infrastruktura/compose`, `helm`, `terraform`, `nginx` (ADR-0040) i E2E portali.

Pliki pamięci, `docs/research` i `docs/adr` w katalogu głównym są wspólne dla wszystkich składników.

## Konwencje
- Commity: Conventional Commits, stopka `Co-Authored-By: Danaco Code CLI <support@danaco-group.pl>`, autor `Danaco <support@danaco-core.pl>`.
- TypeScript `strict`, ESLint + Prettier; C++ wg Chromium Style Guide + `clang-format`; GN przez `gn format`.
- Kod po angielsku (identyfikatory, komentarze), dokumentacja po polsku.
- Identyfikatory modułu asystenta AI: `assistant` (ADR-0009); nazwa marketingowa tylko w zasobach tekstowych.
- Błędy HTTP: RFC 9457 Problem Details; logi JSON (pino); OpenTelemetry.
- Konfiguracja przez zmienne środowiskowe walidowane schematem przy starcie; sekrety nigdy w repozytorium.
- Pokrycie ≥ 95% linii i gałęzi, egzekwowane w konfiguracji testów i w lokalnej bramce wydań (bez GitHub Actions, ADR-0074).
- Brak `TODO`/`FIXME` w kodzie własnym (znaczniki zostają tylko w wygenerowanych `proto/generated`).

## Środowisko hosta
- `~` zamknięty do zapisu: cache narzędzi przez zmienne (`przegladarka/scripts/env.sh`).
- Pliki tymczasowe: `$TMPDIR`; logi długich procesów: `logs/<nazwa>.log` (nie w git).
- Docker dostępny od 12:22 (grupa `docker`); w starszych sesjach: `/usr/bin/sg docker -c "…"` (uwaga: `sg` w PATH to ast-grep).
- Przebiegi Chromium tego samego `out/` uruchamiać pojedynczo — równoległe przebiegi dzielą porty i katalogi, jeden zamyka drugiemu stos. E2E portali nie działa (portale usunięte, `infrastruktura/e2e/README.md`).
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
