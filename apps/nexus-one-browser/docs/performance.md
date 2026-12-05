<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/docs/performance.md -->
<!-- Responsibility:   Documents performance.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Pomiary wydajności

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
| **Tytuł** | Pomiary wydajności |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | autor wydań · deweloper przeglądarki |
| **Przeznaczenie** | Opisuje metodę pomiaru zimnego startu, nowej karty i zużycia pamięci Nexus One oraz warunki wiarygodnego pomiaru. |
| **Zakres** | cele pomiarowe, metoda, wymagania wiarygodnego pomiaru |
| **Poza zakresem** | wyniki pomiarów — [Stan weryfikacji](../../../docs/architecture/nexus-one/validation/gates.md) |
| **Dokument nadrzędny** | [Przeglądarka Nexus One](../README.md) |
| **Dokumenty powiązane** | [Wymagania produktu](../../../docs/architecture/nexus-one/architecture/prd.md) · [Stan weryfikacji](../../../docs/architecture/nexus-one/validation/gates.md) · [Pakowanie przeglądarki](packaging.md) |
| **Źródła normatywne** | `przegladarka/webui/smoke/measure-performance.mjs` |
| **Zasada nadrzędna** | Pomiar porównuje przeglądarki tym samym skryptem, na wariancie wydaniowym i na maszynie bez innych obciążeń. |

---

## Spis treści

1. [Cele](#1-cele)
2. [Metoda](#2-metoda)
3. [Wymagania wiarygodnego pomiaru](#3-wymagania-wiarygodnego-pomiaru)

---

## 1. Cele

Z wymagań produktu ([Wymagania produktu](../../../docs/architecture/nexus-one/architecture/prd.md)): zimny start poniżej 2 s, nowa karta poniżej 300 ms, zużycie pamięci porównywalne z Microsoft Edge.

---

## 2. Metoda

`webui/smoke/measure-performance.mjs <binarka> [powtórzenia=10]` (Playwright przez DevTools):

- **zimny start**: od uruchomienia procesu do załadowania pierwszej strony, za każdym razem na nowym katalogu profilu;
- **nowa karta**: od otwarcia karty na `chrome://newtab` do wyrenderowania treści strony Nexus (`nexus-newtab-app main`); pierwsze otwarcie rozgrzewa proces renderujący i nie jest liczone;
- **pamięć**: suma PSS procesów profilu po otwarciu tych samych pięciu statycznych stron (bez sieci i bez strony nowej karty, która w każdej przeglądarce jest inna), mediana z 5 uruchomień.

Wynik to JSON z medianą, p95, minimum i maksimum. Ten sam skrypt mierzy inne przeglądarki Chromium (Edge, Chrome); wystarczy podać ich binarkę. Na hoście Edge nie jest instalowany systemowo: paczkę
`microsoft-edge-stable` tej samej wersji głównej rozpakowuje się `dpkg-deb -x` do `tools/edge` (poza repozytorium) i mierzy `tools/edge/root/opt/microsoft/msedge/msedge`.

---

## 3. Wymagania wiarygodnego pomiaru

- wariant `linux-x64` (`is_official_build=true`); wariant `*-testing` jest budową komponentową z `DCHECK` i daje wyniki tylko orientacyjne;
- zimny start zawiera narzut Playwright (połączenie DevTools, `newPage`), więc porównuje się tylko wyniki tego samego skryptu między przeglądarkami;
- maszyna bez innych obciążeń (budowa Chromium w tle zawyża czasy) i co najmniej 10 powtórzeń.

---

*Koniec dokumentu. Pomiary wydajności — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
