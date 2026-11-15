<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Nexus One — Zasady obszaru roboczego

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Zasady obszaru roboczego |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | wykonawcy prac w repozytorium · deweloper · administrator serwera budującego |
| **Przeznaczenie** | Zbiera zasady pracy w repozytorium Nexus One: składniki, konwencje kodu, środowisko hosta budującego i sposób wydawania usług. |
| **Zakres** | składniki repozytorium, konwencje, środowisko hosta, budowa Chromium, wydania usług |
| **Poza zakresem** | wymagania produktu — [Wymagania produktu](docs/architecture/prd.md); decyzje — [Rejestr decyzji](DECISIONS.md) |
| **Dokument nadrzędny** | [Nexus One](README.md) |
| **Dokumenty powiązane** | [Wymagania produktu](docs/architecture/prd.md) · [Rejestr decyzji](DECISIONS.md) · [Stan weryfikacji](docs/validation/gates.md) · [Android: plan i stan](docs/android-plan.md) · [Integracje Nexus One z innymi aplikacjami](docs/integration/README.md) |
| **Źródła normatywne** | `przegladarka/scripts/env.sh` · `tools/dev-env.sh` · `infrastruktura/deploy/stos/README.md` |
| **Zasada nadrzędna** | Po wznowieniu pracy najpierw czyta się ten plik; decyzje właściciela zapisuje [Rejestr decyzji](DECISIONS.md). |

---

## Spis treści

1. [Obszar roboczy i źródła wymagań](#1-obszar-roboczy-i-źródła-wymagań)
2. [Składniki](#2-składniki)
3. [Konwencje](#3-konwencje)
4. [Środowisko hosta](#4-środowisko-hosta)
5. [Budowa Chromium](#5-budowa-chromium)
6. [Wydania usług](#6-wydania-usług)
7. [Zasady pracy agentów](#7-zasady-pracy-agentów)

---

## 1. Obszar roboczy i źródła wymagań

Obszar: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/internal-repositories/nexus-one` (repozytorium wewnętrzne; katalog `nexus-one/` monorepo to jego eksport przez `tools/sync-wewnetrzne`). Źródła wymagań: [Wymagania produktu](docs/architecture/prd.md), dokumenty decyzji ([Dokumenty decyzji](docs/adr/README.md)),
[Stan weryfikacji](docs/validation/gates.md), [Android: plan i stan](docs/android-plan.md), [Integracje Nexus One z innymi aplikacjami](docs/integration/README.md). Wykaz decyzji: [Rejestr decyzji](DECISIONS.md).

---

## 2. Składniki

| Katalog | Zawartość | Budowa i testy |
|---|---|---|
| `przegladarka/` | nakładka na Chromium: `patches/`, `overrides/`, `browser/` i `services/` (kod C++ i GN widoczny jako `//nexus`), `webui/`, `scripts/` | `scripts/sync.sh`, `scripts/apply-patches.sh`, `scripts/build.sh`, `scripts/package.sh`; WebUI: `pnpm -C webui test` (przeglądarki Playwright: `PLAYWRIGHT_BROWSERS_PATH=/danaco-nexus/danaco-programs/web/playwright`), `pnpm -C webui typecheck` |
| `system-projektowy/` | tokeny W3C, Style Dictionary, Lit, React, zasoby marki | `pnpm build`, `pnpm test` |
| `sync/` | NestJS: fasada OAuth/Gaia z wymianą tokenu Nexus Home, serwer Sync (konta prowadzi Nexus Home, [Konta wyłącznie w Nexus Home](docs/adr/0051-accounts-only-in-nexus-home.md)) | `pnpm test`, `pnpm test:int` |
| `infrastruktura/` | `deploy/` (stos systemd i Compose, skrypty wydań), serwer aktualizacji, testy end-to-end | `deploy/stos/stack.sh`, `pnpm -C infrastruktura/update-server test` |

Pliki pamięci, `docs/research` i `docs/adr` w katalogu głównym są wspólne dla wszystkich składników.

Stan produktu, z którym ma się zgadzać każdy dokument i każda zmiana:

- Chromium w wersji z `przegladarka/CHROMIUM_VERSION` (157.0.8103.78, bieżąca wersja stabilna z 15.11.2026, [Raport konfliktów Chromium 157.0.8103.78](docs/wydania/chromium-157.0.8103.78-konflikty.md)); łatki przeniesione bez kompilacji, potwierdzenie daje budowa (decyzja Danaco Official z 15.11.2026, [Rejestr decyzji](DECISIONS.md), rozdz. 3).
- Token logowania Nexus Home służy wyłącznie uwierzytelnieniu (`sub`, adres, nazwa); plan i limity Sync bierze z `GET /api/dostep/ja` ([Rejestr decyzji](DECISIONS.md), rozdz. 3).
- Konto przeglądarki to konto Nexus Home z adresem `@nexus.mail.pl`; rejestracja odbywa się w Nexus Home ([Konto przeglądarki to konto Nexus Home z adresem @nexus.mail.pl](docs/adr/0072-browser-account-is-the-home-account.md)).
- Wydania przechodzą przez lokalną kontrolę skryptów wydań, bez GitHub Actions i bez release-please ([Wydania przez lokalną kontrolę skryptów wydań, bez GitHub Actions](docs/adr/0074-releases-through-the-local-gate.md)).
- Linux dostaje `.deb`, `.rpm` i `.tar.xz`; formatu AppImage nie ma ([Brak formatu AppImage](docs/adr/0052-no-appimage.md)).
- Zasady Windows czytane z `HKLM\Software\Policies\Danaco\NexusOne` ([Własny klucz zasad Windows Software\Policies\Danaco\NexusOne](docs/adr/0075-own-windows-policy-key.md)).

---

## 3. Konwencje

- Commity: Conventional Commits, stopka `Co-Authored-By: Danaco Agent in Danaco Code CLI [danaco-agent-5-0] <support@danaco-group.pl>`.
- TypeScript `strict`, ESLint i Prettier; C++ według Chromium Style Guide i `clang-format`; GN przez `gn format`.
- Kod po angielsku (identyfikatory, komentarze), dokumentacja po polsku.
- Identyfikatory modułu asystenta AI: `assistant` ([Identyfikatory techniczne asystenta](docs/adr/0009-assistant-naming.md)); nazwa marketingowa tylko w zasobach tekstowych.
- Błędy HTTP: RFC 9457 Problem Details; logi JSON (pino); OpenTelemetry.
- Konfiguracja przez zmienne środowiskowe walidowane schematem przy starcie; sekrety nigdy w repozytorium.
- Pokrycie co najmniej 95% linii i gałęzi, egzekwowane w konfiguracji testów i w lokalnej kontroli wydań (bez GitHub Actions, [Wydania przez lokalną kontrolę skryptów wydań, bez GitHub Actions](docs/adr/0074-releases-through-the-local-gate.md)).
- Brak `TODO` i `FIXME` w kodzie własnym (znaczniki zostają tylko w wygenerowanych klasach `proto/generated`).
- Dokumentacja według standardu Danaco: README w każdym katalogu (Cel, Kto korzysta, Wykaz, Sprzątanie), metryka produktowa i metryka dokumentu, bez kodów wymyślonych (rzeczy nazywa się nazwą, decyzje odsyłaczem do dokumentu decyzji).

---

## 4. Środowisko hosta

- `~` zamknięty do zapisu: pamięci podręczne narzędzi przez zmienne (`przegladarka/scripts/env.sh`, `tools/dev-env.sh`).
- Pliki tymczasowe: `$TMPDIR`; logi długich procesów: `logs/<nazwa>.log` (nie w git).
- Docker dostępny w grupie `docker` (`sg` w PATH to ast-grep, nie polecenie grupy).
- Przebiegi Chromium tego samego `out/` uruchamia się pojedynczo: równoległe przebiegi dzielą porty i katalogi, jeden zamyka drugiemu stos. Testy end-to-end portali nie działają (portale usunięte, [Testy end-to-end Nexus One](infrastruktura/e2e/README.md)).
- Długie operacje: `nohup … > logs/x.log 2>&1 &`; kompilacja Chromium z `nice -n 10 ionice -c3`.

---

## 5. Budowa Chromium

- Zasoby WebUI przeglądarki GRIT bierze z `przegladarka/webui/dist`: po zmianie `webui/src` najpierw `pnpm -C przegladarka/webui build` (robi to `scripts/build.sh`), inaczej ninja spakuje stare pliki. Przed ręcznym uruchomieniem
  `out/*/chrome` (pakowanie, pomiary) buduje się też cel `chrome`: samo `browser_tests` zostawia w binarce przeglądarki stare zasoby WebUI.
- Źródeł Chromium nie edytuje się w trakcie `autoninja`: plik skompilowany w chwili edycji dostaje `.o` nowszy od źródła i następna budowa go pomija. Po takiej edycji `touch <plik>` przed budową.
- Błędy kompilacji bez budowy (także w trakcie `autoninja`): `python3 przegladarka/scripts/syntax-check.py <plik nakładki> patches/<łatka>.patch` (flagi z `out/linux-x64-testing/compile_commands.json`,
  `gn gen --export-compile-commands=nexus_unittests,browser_tests out/linux-x64-testing`). Jeden przebieg naraz (wspólny katalog roboczy w `out/`). Nowe identyfikatory `IDS_NEXUS_*` są „undeclared”, dopóki budowa nie wygeneruje
  `nexus_strings.h`; to nie jest błąd kodu. Łatki sprawdzane wersją z gałęzi `feat/omnibox-ask` lub nowszą (starsza nie nakładała łatek na kopie).
- Pliki generowane (`nexus_webui_strings.h`, `strings.generated.ts`, `.grd`, `.xtb`) powstają tylko z `generate-strings.py`; nie formatuje się ich ani nie przywraca poleceniem `git checkout`.

---

## 6. Wydania usług

Usługi serwerowe (konto/Gaia, Sync, aktualizacje) trafiają na staging i production wyłącznie jako wersje wspólnych skryptów `repozytorium/wydania` (`nexus-one.conf`): [Stos etapu i wydania](infrastruktura/deploy/stos/README.md).

---

## 7. Zasady pracy agentów

- Prace prowadzi się według planu wykonawczego `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/dokumentacja/plan-wykonawczy/README.md`: katalogi Chromium (`przegladarka/{CHROMIUM_VERSION,CHROMIUM_REVISION,BUILD.gn,patches,scripts,build,overrides}`) zmienia pakiet P6, pozostałe katalogi pakiet P7; zmiany wchodzą do `main` przez gałęzie `pw/…` i eksport `sync-wewnetrzne`.
- Testy uruchamia się (decyzja Danaco Official z 15.11.2026), najwyżej 4 procesy równolegle; budowy Chromium (`ninja`, `autoninja`) i budowy wydań wykonuje się tylko na polecenie Danaco Official.
- Kasowanie plików tylko przez kosz, push tylko własnych commitów i na polecenie, pliki tymczasowe w `$TMPDIR`, sekrety nigdy na ekran.

---

*Koniec dokumentu. Zasady obszaru roboczego — Specyfikacja docelowa, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](LICENSE). Kontakt: support@danaco-group.pl*
