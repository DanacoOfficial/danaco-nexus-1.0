<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/design-system/layout.md -->
<!-- Responsibility:   Documents layout.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Układ, odstępy, promienie, elewacja

|               |                                                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Produkt**   | Nexus One                                                                                                                                                                                          |
| **Rodzaj**    | Przeglądarka internetowa z asystentem Nexus                                                                                                                                                        |
| **Opis**      | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o.                                                                                                                                                                    |
| **Twórca**    | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz)                                                                                                                                              |
| **Wersja**    | 1.0                                                                                                                                                                                                |
| **Status**    | Deweloperski                                                                                                                                                                                       |
| **Data**      | 2026-10-12                                                                                                                                                                                         |

**Informacje szczegółowe dokumentu:**

|                         |                                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Tytuł**               | Układ, odstępy, promienie, elewacja                                                                                                    |
| **Klasa dokumentu**     | Specyfikacja docelowa                                                                                                                  |
| **Odbiorcy**            | projektant interfejsu · deweloper WebUI i portali                                                                                      |
| **Przeznaczenie**       | Opisuje siatkę odstępów, promienie, warstwy z-index i wymiary ramy przeglądarki w systemie projektowym Nexus One.                      |
| **Zakres**              | odstępy, promienie, z-index, wymiary ramy przeglądarki                                                                                 |
| **Poza zakresem**       | cienie i poziomy elewacji — [Zasady projektowe](principles.md); wartości kolorów — [Kolor](color.md)                                   |
| **Dokument nadrzędny**  | [System projektowy Nexus One — dokumentacja](README.md)                                                                                |
| **Dokumenty powiązane** | [Tokeny](tokens.md) · [Zasady projektowe](principles.md)                                                                               |
| **Źródła normatywne**   | `system-projektowy/packages/tokens/tokens/primitives/layout.json` · `system-projektowy/packages/tokens/tokens/semantic/elevation.json` |
| **Zasada nadrzędna**    | Odstępy wynikają z siatki 4 px, a nowe warstwy z-index wprowadza się wyłącznie jako token.                                             |

---

## Spis treści

1. [Odstępy](#1-odstępy)
2. [Promienie](#2-promienie)
3. [Z-index](#3-z-index)
4. [Rama przeglądarki](#4-rama-przeglądarki)

---

## 1. Odstępy

Siatka 4 px.

| Token                     | px    | Zastosowanie                                |
| ------------------------- | ----- | ------------------------------------------- |
| `space.50`                | 2     | odstęp ikony od licznika                    |
| `space.100`               | 4     | etykieta i pole                             |
| `space.200`               | 8     | elementy w przycisku, lista gęsta           |
| `space.300`               | 12    | padding pola, elementy listy                |
| `space.400`               | 16    | padding przycisku, odstęp kart w siatce     |
| `space.500`               | 20    | padding karty                               |
| `space.600`               | 24    | padding dialogu, marginesy strony (telefon) |
| `space.800`               | 32    | odstęp sekcji                               |
| `space.1000`–`space.1600` | 40–64 | marginesy stron, puste stany                |

---

## 2. Promienie

| Token         | px   | Zastosowanie                     |
| ------------- | ---- | -------------------------------- |
| `radius.xs`   | 4    | pole wyboru                      |
| `radius.sm`   | 6    | pozycje menu, podpowiedź         |
| `radius.md`   | 8    | przyciski, pola, alerty          |
| `radius.lg`   | 12   | karty, menu, toast               |
| `radius.xl`   | 16   | dialogi, panele                  |
| `radius.2xl`  | 24   | kafelki strony startowej         |
| `radius.full` | 9999 | awatary, znaczniki, przełączniki |

Reguła zagnieżdżania: promień wewnętrzny = promień zewnętrzny − padding (menu 12 − 4 = pozycja 8, czyli `radius.sm` 6 z zaokrągleniem w dół).

---

## 3. Z-index

`base` 0 · `raised` 10 · `dropdown` 1000 · `sticky` 1100 · `sidebar` 1200 · `overlay` 1300 · `modal` 1400 · `popover` 1500 · `toast` 1600 · `tooltip` 1700. Nowe warstwy wyłącznie jako token.

---

## 4. Rama przeglądarki

Wymiary w dip: `size.tab-strip` 40 · `size.toolbar` 44 · `size.sidebar-min` 280 · `size.sidebar-max` 560 · `size.sidebar-rail` 48.

---

_Koniec dokumentu. Układ, odstępy, promienie, elewacja — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
