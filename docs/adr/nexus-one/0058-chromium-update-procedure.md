<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0058-chromium-update-procedure.md -->
<!-- Responsibility:   Documents 0058-chromium-update-procedure.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Procedura przejścia na nową wersję Chromium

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
| **Tytuł** | Procedura przejścia na nową wersję Chromium |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Proponowana (kontrola i raport konfliktów uruchomione 2026-10-11); pierwsze przeniesienie łatek (na 156.0.8078.25, bez budowy) wykonano 2026-10-12 według [Przejście na Chromium 156](0073-chromium-156.md), drugie (na 157.0.8103.78, bez budowy) 2026-11-15 według [Raport konfliktów Chromium 157.0.8103.78](../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md); akceptuje właściciel |
| **Odbiorcy** | wydawca przeglądarki · deweloper · administrator serwera budującego |
| **Przeznaczenie** | Ustala procedurę przejścia na nową wersję Chromium i narzędzie `update-chromium.py` z trzema poleceniami: `check`, `conflicts` i `bump`. |
| **Zakres** | terminy dotrzymania wersji, polecenia narzędzia, harmonogram kontroli, kolejność przejścia, wynik pierwszego uruchomienia |
| **Poza zakresem** | przypięta wersja 157 — [Raport konfliktów Chromium 157.0.8103.78](../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md); model nakładki — [Model nakładki na Chromium](0001-chromium-overlay-model.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Model nakładki na Chromium](0001-chromium-overlay-model.md) · [Przejście na Chromium 156](0073-chromium-156.md) · [Raport konfliktów Chromium 157.0.8103.78](../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md) · [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) |
| **Źródła normatywne** | `przegladarka/scripts/update-chromium.py` · `przegladarka/CHROMIUM_VERSION` · `przegladarka/CHROMIUM_REVISION` · `przegladarka/patches/areas.txt` · `docs/wydania/` |
| **Zasada nadrzędna** | Od wydania stabilnego Chromium do wydania Nexus mija najwyżej 7 dni, a poprawki bezpieczeństwa dociera się w ciągu 48 godzin. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Narzędzie `przegladarka/scripts/update-chromium.py`](#2-narzędzie-przegladarkascriptsupdate-chromiumpy)
3. [Kolejność przejścia](#3-kolejność-przejścia)
4. [Wynik pierwszego uruchomienia (2026-10-11)](#4-wynik-pierwszego-uruchomienia-2026-10-11)
5. [Konsekwencje](#5-konsekwencje)

---

## 1. Kontekst

Wymagania produktu ([Wymagania produktu](../../architecture/nexus-one/architecture/prd.md), metryki sukcesu) ustalają: od wydania stabilnego Chromium do wydania
Nexus najwyżej 7 dni, a łatki bezpieczeństwa najwyżej 48 godzin. Wersja była przypięta (`CHROMIUM_VERSION` 154.0.8037.57 od
2026-09-30) bez monitoringu i procedury.

---

## 2. Narzędzie `przegladarka/scripts/update-chromium.py`

| Polecenie | Działanie |
|---|---|
| `check` | porównuje przypiętą wersję z wydaniami stabilnymi na Linuksie, Windows, Macu i Androidzie jednocześnie (źródło `chromiumdash`, to samo, które zapisano w `CHROMIUM_REVISION`; ostatnie 30 wydań każdej platformy); wydania w obrębie przypiętej wersji głównej (poprawki bezpieczeństwa, 48 godzin) i nowszej wersji głównej (7 dni) ocenia osobno; termin każdego rodzaju liczy od najstarszego wydania nowszego od przypiętego (od chwili, gdy stało się stabilne na wszystkich platformach), więc kolejne wydanie nie przesuwa terminu wcześniejszego; kody wyjścia: 0 aktualna, 10 są nowsze wydania i żaden termin nie minął, 11 któryś termin minął, 1 brak odpowiedzi |
| `conflicts <wersja>` | bez pobierania drzewa próbuje kolejno każdą łatkę z `patches/series` na plikach tego wydania (z `chromium.googlesource.com`, same pliki, które łatki zmieniają) tym samym `git apply`, którego używa `apply-patches.sh`; do raportu dodaje nadpisania z `overrides/`, których plik zmienił się w Chromium (obrazy pomijane); raport w Markdown |
| `bump <wersja>` | zapisuje wersję, commit i pozycję gałęzi w `CHROMIUM_VERSION`, `CHROMIUM_REVISION` i wiersze MAJOR, MINOR i BUILD w `overrides/chrome/VERSION`; pole `source` pochodzi z kontroli wszystkich czterech platform; PATCH (licznik wydań Nexus One) zostaje do ręcznego podniesienia; wypisuje pliki, które nadal wymieniają starą wersję |

Harmonogram: szablony `nexus-one-chromium.service` i `nexus-one-chromium.timer` w `platforma/jednostki/szablony/` repozytorium
głównego (06:10 i 18:10, dwa razy na dobę; konto bez uprawnień administratora i `OnFailure=` z alarmem). Kod wyjścia 10 jest
informacją w dzienniku, a kod 11 kończy jednostkę błędem. Szablony czekają w gałęzi `caddy-niezawodnosc` na scalenie i nie są
zainstalowane.

---

## 3. Kolejność przejścia

| Krok | Działanie |
|---|---|
| 1 | `update-chromium.py conflicts <wersja>`; łatki z wynikiem `CONFLICT` albo `MISSING` przenieść ręcznie (w drzewie z nową wersją: `apply-patches.sh`, poprawka, `export-patches.sh`) |
| 2 | nowe źródła Chromium na serwerze (zadanie administratora: `gclient sync --no-history` do `kod/chromium/<wersja>`, potem `chromium-drzewo --wersja <wersja>`), `update-chromium.py bump <wersja>`, `sync.sh` |
| 3 | `export-patches.sh --check`: każdy zmieniony plik ma obszar w `patches/areas.txt` |
| 4 | budowa `linux-x64-testing`, `nexus_unittests`, `browser_tests --gtest_filter='Nexus*'`, potem wydanie za zgodą właściciela |
| 5 | pliki wymieniające wersję (`docs/research/environment.md`, `sync/apps/api/proto/chromium/REVISION`, domyślna ścieżka w `tools/check-chromium-paths.py`, przykłady w testach WebUI) i protokół Sync (`sync/apps/api/proto/chromium`) po przeglądzie zmian w protokole |

---

## 4. Wynik pierwszego uruchomienia (2026-10-11)

- Przypięte 154.0.8037.57. Wydania stabilne: Linux 155.0.8059.39 (6.10), Windows i Mac 156.0.8078.12 (7.10), Android 156.0.8078.25 (7.10).
  Wydania 154.0.8037.92 i 154.0.8037.97 (poprawki w obrębie przypiętej wersji) nie były zastosowane.
- Raport konfliktów dla 155.0.8059.39 (`docs/wydania/chromium-155.0.8059.39-konflikty.md`): cztery łatki do przeniesienia (010, 040, 045, 140),
  pozostałe 18 nakłada się; te same łatki nakładały się bez zarzutu na 154.0.8037.57.
- Przejście na 156.0.8078.25 wykonano 2026-10-12 ([Przejście na Chromium 156](0073-chromium-156.md)).
- Przejście na 157.0.8103.78 (wspólna wersja stabilna Linuksa, Windows, Mac i Androida) wykonano 2026-11-15: pięć łatek z konfliktem
  przeniesionych, 22 z 22 nakładają się na drzewo 157 ([Raport konfliktów Chromium 157.0.8103.78](../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md)).

---

## 5. Konsekwencje

- Termin 7 dni na przejście wymaga równoczesnego nowego drzewa źródeł (zadanie administratora) i pracy nad łatkami.
- Kontrola nie rozstrzyga, czy wydanie jest poprawką bezpieczeństwa; zakłada, że wydanie w obrębie przypiętej wersji głównej nią jest.

---

*Koniec dokumentu. Procedura przejścia na nową wersję Chromium — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
