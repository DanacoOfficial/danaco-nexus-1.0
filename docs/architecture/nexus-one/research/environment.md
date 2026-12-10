<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/environment.md -->
<!-- Responsibility:   Documents environment.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Środowisko budujące i przypięta wersja Chromium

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
| **Tytuł** | Środowisko budujące i przypięta wersja Chromium |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · wydawca przeglądarki · administrator serwera budującego |
| **Przeznaczenie** | Zapisuje stan serwera produkcyjnego jako środowiska budowy Chromium (sprzęt, narzędzia) z dnia weryfikacji oraz wersję, na której powstała nakładka. |
| **Zakres** | sprzęt i system, narzędzia i ich wersje, przypięta wersja 154.0.8037.57 użyta w badaniach, wniosek o wymaganiach budowy |
| **Poza zakresem** | bieżąca przypięta wersja 157 — [Raport konfliktów Chromium 157.0.8103.78](../../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md); procedura przejścia — [Procedura przejścia na nową wersję Chromium](../../../adr/nexus-one/0058-chromium-update-procedure.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Raport konfliktów Chromium 157.0.8103.78](../../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md) · [Przejście na Chromium 156](../../../adr/nexus-one/0073-chromium-156.md) · [System budowy](build-system.md) · Blokady |
| **Źródła normatywne** | `apps/nexus-one-browser/CHROMIUM_VERSION` · `apps/nexus-one-browser/CHROMIUM_REVISION` · `apps/nexus-one-browser/scripts/env.sh` |
| **Zasada nadrzędna** | Dane tego dokumentu pochodzą z weryfikacji 2026-09-29; przypięta wersja Chromium jest od 2026-11-15 inna (157.0.8103.78). |

---

## Spis treści

1. [Sprzęt i system](#1-sprzęt-i-system)
2. [Narzędzia](#2-narzędzia)
3. [Chromium użyty w badaniach](#3-chromium-użyty-w-badaniach)
4. [Wniosek](#4-wniosek)

---

## 1. Sprzęt i system

Data weryfikacji: 2026-09-29. Host: serwer produkcyjny`.

| Parametr | Wartość | Wymaganie budowy Chromium | Ocena |
|---|---|---|---|
| CPU | AMD Ryzen 9 9950X, 16 rdzeni i 32 wątki (`nproc` równe 32) | co najmniej 16 rdzeni | spełnione |
| RAM | 125 GiB (i 15 GiB swap) | zalecane 64 GB | spełnione |
| Dysk | 1,7 TB RAID (2× Samsung PM9A3 NVMe), 797 GB wolne | 250 GB SSD | spełnione |
| System | Ubuntu 26.04.1 LTS, jądro 7.0.0-34, glibc 2.43 | Linux x86_64 | spełnione |

Uwaga operacyjna: na tym samym hoście w tym samym czasie działała niezależna sesja budująca drzewo Chromium dla innego obszaru roboczego (ten sam dysk i procesor).
Kompilacja Nexus One jest uruchamiana z `nice` i `ionice`, a czasy kompilacji w raportach nie są porównywane między sesjami.

---

## 2. Narzędzia

| Narzędzie | Wersja | Uwagi |
|---|---|---|
| git | 2.53.0 | |
| python3 | 3.13.15 | |
| node | 26.8.2 | |
| pnpm | 12.4.2 | |
| npm | 11.19.1 | |
| go | 1.26.0 | |
| clang (systemowy) | 21.1.8 | Chromium używa własnego clang z `third_party/llvm-build` |
| ninja | 1.13.2 | Chromium używa siso i ninja z `third_party` |
| gn | brak w PATH | dostarczany przez `buildtools/linux64/gn` po `gclient runhooks` |
| depot_tools | klon HEAD, `./tools/depot_tools` | `DEPOT_TOOLS_UPDATE=0`, pamięć podręczna w katalogu cache konta |
| trivy | 0.74.0 | skan kontenerów i systemu plików |
| gitleaks | 8.30.1 | skan sekretów |
| osv-scanner | 2.6.0 | skan zależności |
| semgrep, codeql, zap | `$DANACO_NEXUS_1_PROGRAMS_DIR/bin` | analiza statyczna i dynamiczna |
| PostgreSQL | 18.6 (`postgres`, `pg_ctl`) | baza testów |
| Valkey | 9.1.2 | zgodny z protokołem Redis |
| Chrome for Testing | 153.0.8010.36 | przeglądarka referencyjna testów WebUI |
| Inkscape 1.4.3, rsvg-convert 2.61.3, ImageMagick 7.1.2 | | generowanie zasobów z SVG |
| docker | 29.1.3 z Compose 2.40 (data-root w katalogu cache serwera) | testy integracyjne i stos Compose |
| Microsoft Edge | brak | porównanie wydajności wymaga zewnętrznego zasobu (Blokady) |
| ClamAV | brak | nie jest już potrzebny: usługa plików Nexus One została wycofana |

---

## 3. Chromium użyty w badaniach

| Pole | Wartość |
|---|---|
| Kanał | Stable (Linux) |
| Wersja | 154.0.8037.57 |
| Commit | `73c14f6228d7cd537c855007e8f88678969cc0eb` |
| Pozycja gałęzi main | 1689415 |
| Źródło | `https://chromiumdash.appspot.com/fetch_releases?channel=Stable&platform=Linux` |

Wersja przypięta w `apps/nexus-one-browser/CHROMIUM_VERSION`, a commit w `apps/nexus-one-browser/CHROMIUM_REVISION` (tag może zostać przesunięty, skrót commitu nie; `scripts/sync.sh`
porównuje oba po pobraniu). Od 2026-10-12 pin wskazywał 156.0.8078.25 ([Przejście na Chromium 156](../../../adr/nexus-one/0073-chromium-156.md)), od 2026-11-15 wskazuje 157.0.8103.78
([Raport konfliktów Chromium 157.0.8103.78](../../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md)); drzewo 157 do budowy leży w
`$DANACO_NEXUS_1_PROJECT_DIR/build/nexus-one/chromium/src` (commit `4b3d0dabb8250b6f152d2d85d79e7706e309d087`) i od 2026-11-15
jest domyślnym źródłem ścieżek sprawdzanych przez `./tools/check-chromium-paths.py` (133 ze 133). Czyste drzewo 154
(`$DANACO_NEXUS_1_PROGRAMS_DIR/code/chromium/154.0.8037.57/src`) zostaje na serwerze jako źródło opisu mechanizmów z badań
(`CHROMIUM_SRC` wskazuje je w skrypcie).

Drzewo leży poza repozytoriami (w `.gitignore`) i jest pobierane bez historii. Szacowane zajęcie: około 60 GB źródeł i 80–120 GB katalogu `out/` dla wariantu oficjalnego.

---

## 4. Wniosek

Host spełnia wymagania budowy Chromium dla Linux x64. Docker jest dostępny (testy integracyjne na Testcontainers, `docker compose` dla stosu).

---

*Koniec dokumentu. Środowisko budujące i przypięta wersja Chromium — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
