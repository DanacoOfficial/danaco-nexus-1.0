<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/nexus-one/check-releases.md -->
<!-- Responsibility:   Documents check-releases.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Kontrola wydań

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Kontrola wydań |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | wydawca przeglądarki · administrator serwera budującego · deweloper |
| **Przeznaczenie** | Opisuje lokalną kontrolę skryptów wydań, przez którą przechodzi wydanie Nexus One, jej zakres, część Chromium poza kontrolą, maszyny budujące i sekrety podpisu. |
| **Zakres** | kroki kontroli, część sprawdzana na maszynach budujących, maszyny budujące, sekrety podpisu |
| **Poza zakresem** | decyzja o braku GitHub Actions — [Wydania Nexus One przez lokalną kontrolę skryptów wydań](../../adr/nexus-one/0074-releases-through-the-local-gate.md); stos i wersje — [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) |
| **Dokument nadrzędny** | [Infrastruktura Nexus One](../../../tools/nexus-one-stack/README.md) |
| **Dokumenty powiązane** | [Wydania Nexus One przez lokalną kontrolę skryptów wydań](../../adr/nexus-one/0074-releases-through-the-local-gate.md) · [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) · [Stan weryfikacji](../../architecture/nexus-one/validation/gates.md) · Blokady |
| **Źródła normatywne** | `tools/run-tests.sh` · `deploy/release.conf` · `deploy/steps/build-one` · program serwera `danaco-release` |
| **Zasada nadrzędna** | Nexus One nie używa GitHub Actions ani innego CI w chmurze; wydanie przechodzi przez kontrolę lokalną, a Chromium sprawdzają maszyny budujące. |

---

## Spis treści

1. [Decyzja](#1-decyzja)
2. [Co sprawdza kontrola](#2-co-sprawdza-kontrola)
3. [Maszyny budujące Chromium](#3-maszyny-budujące-chromium)
4. [Sekrety podpisu](#4-sekrety-podpisu)

---

## 1. Decyzja

Właściciel zdecydował (2026-10-12), że Nexus One nie używa GitHub Actions ani innego CI w chmurze
([Wydania Nexus One przez lokalną kontrolę skryptów wydań](../../adr/nexus-one/0074-releases-through-the-local-gate.md)). Wydanie usług (element `one`)
buduje program serwera `danaco-release build one` według `deploy/release.conf` (skrypt `deploy/steps/build-one`); program
przed budową sprawdza standard projektu i status commita `danaco/verification` w GitHub. Przepływy CI usunięto 2026-10-07
(commit `8aaa239`); w repozytorium nie ma katalogów `.github/workflows`, a Dependabot pilnuje tylko pakietów npm.

---

## 2. Co sprawdza kontrola

Kontrolę lokalną uruchamia `bash tools/run-tests.sh full` (sam Nexus One: `bash tools/run-tests.sh one`); brakujące
narzędzie kończy krok błędem:

| Obszar | Kroki |
|---|---|
| system projektowy (`packages/nexus-one-design-system-*`) | `pnpm install --frozen-lockfile`, `pnpm run test:nexus-one-design-system` (testy z progami pokrycia; testy komponentów w Chromium Playwright z `PLAYWRIGHT_BROWSERS_PATH`) |
| konto i Sync (`services/nexus-one-sync`, `packages/nexus-one-service-kit`) | `pnpm run test:nexus-one-sync` z pokryciem |
| strony WebUI (`apps/nexus-one-browser/webui`, osobny obszar pnpm) | budowa `@nexus/lit`, `@nexus/styles`, `@nexus/tokens`, `pnpm install --frozen-lockfile`, `typecheck`, testy |
| całe repozytorium | `lint` (ruff, shellcheck), sekrety, standard projektu, odnośniki dokumentacji, podatności zależności (`osv-scanner`) |
| obrazy | `deploy/steps/build-one` buduje `nexus-account-api` i `nexus-update-server` oznaczone znacznikiem wydania |

Serwer aktualizacji ma własne testy: `pnpm -C services/nexus-one-update-server test`.

Kontrola nie buduje i nie testuje Chromium: `nexus_unittests`, `browser_tests`, `interactive_ui_tests`, kontrolę łatek (`apps/nexus-one-browser/scripts/export-patches.sh --check`,
`update-chromium.py conflicts`) i pakowanie (`package.sh`, `package-windows.sh`) wykonuje się na maszynach budujących (rozdział „Maszyny budujące Chromium”), a wynik trafia do [Stan weryfikacji](../../architecture/nexus-one/validation/gates.md).

---

## 3. Maszyny budujące Chromium

Budowa Chromium potrzebuje około 100 GB drzewa źródeł, ciepłej pamięci podręcznej i wielu rdzeni.

| Maszyna | System | Warianty |
|---|---|---|
| host serwer produkcyjny | Linux x64 | `linux-x64`, `linux-x64-testing`, `linux-arm64` (kompilacja skrośna), `win-x64` i `win-arm64` (kompilacja skrośna, [Budowa Windows na serwerze Linux i maszyna testowa Windows](../../adr/nexus-one/0039-windows-cross-build-and-test-machine.md)) |
| Mac z Apple Silicon (brak, Blokady) | macOS 15, Xcode | `mac-x64`, `mac-arm64` |
| maszyna `windows` (KVM) | Windows 11 | próby instalatora i MSI (WiX 4 z podpisem) |

Wymagania maszyny Linux: co najmniej 32 rdzenie, 64 GB RAM i 500 GB SSD; zmienna `CHROMIUM_SRC_PARENT` stała między przebiegami, żeby `scripts/sync.sh` pobierał tylko różnice; pakiety z
`install-build-deps.sh`, `xvfb`, `dpkg-dev`, Node 24 i pnpm.

---

## 4. Sekrety podpisu

Podpis Windows (Authenticode) wykonuje `apps/nexus-one-browser/scripts/sign-windows.sh` z certyfikatem w katalogu sekretów `$DANACO_NEXUS_1_SECRETS_DIR/nexus-one/`; podpis macOS (Developer ID,
notaryzacja) wymaga konta Apple i maszyny macOS (Blokady). Do czasu ich otrzymania binarki powstają bez podpisu.

---

*Koniec dokumentu. Kontrola wydań — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
