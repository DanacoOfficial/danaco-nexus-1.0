<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/design-system/typography.md -->
<!-- Responsibility:   Documents typography.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Typografia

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

|                         |                                                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Tytuł**               | Typografia                                                                                                                               |
| **Klasa dokumentu**     | Specyfikacja docelowa                                                                                                                    |
| **Odbiorcy**            | projektant interfejsu · deweloper WebUI i portali                                                                                        |
| **Przeznaczenie**       | Opisuje rodziny fontów, skalę typograficzną i reguły użycia pisma w systemie projektowym Nexus One.                                      |
| **Zakres**              | rodziny fontów, skala typograficzna, reguły użycia, pismo znaku słownego                                                                 |
| **Poza zakresem**       | znak i jego geometria — [Marka](brand.md)                                                                                                |
| **Dokument nadrzędny**  | [System projektowy Nexus One — dokumentacja](README.md)                                                                                  |
| **Dokumenty powiązane** | [Tokeny](tokens.md) · [Marka](brand.md) · [Zasady projektowe](principles.md)                                                             |
| **Źródła normatywne**   | `system-projektowy/packages/tokens/tokens/primitives/typography.json` · `system-projektowy/packages/brand/src/logo/wordmark-curves.json` |
| **Zasada nadrzędna**    | Interfejs używa fontów systemowych; żaden font nie jest dołączany do produktu.                                                           |

---

## Spis treści

1. [Rodziny](#1-rodziny)
2. [Skala](#2-skala)
3. [Reguły](#3-reguły)
4. [Znak słowny](#4-znak-słowny)

---

## 1. Rodziny

Rodzina: fonty systemowe (`system-ui`, Segoe UI Variable, SF, Roboto, Ubuntu, Cantarell, Noto Sans). Uzasadnienie: strony WebUI nie mogą pobierać fontów z sieci, a rama przeglądarki musi wyglądać natywnie w każdym
systemie. Kod: `ui-monospace`, Cascadia Code, SF Mono, Menlo, Consolas.

---

## 2. Skala

| Token                 | Rozmiar / interlinia | Grubość | Zastosowanie                      |
| --------------------- | -------------------- | ------- | --------------------------------- |
| `typography.display`  | 40/48                | 600     | powitanie na stronie startowej    |
| `typography.headline` | 28/36                | 600     | tytuł strony WebUI                |
| `typography.title-lg` | 22/28                | 600     | nagłówek sekcji w portalu         |
| `typography.title`    | 18/24                | 600     | nagłówek dialogu, karty dużej     |
| `typography.title-sm` | 15/20                | 600     | nagłówek karty, grupy ustawień    |
| `typography.body-lg`  | 16/24                | 400     | teksty ciągłe w portalu           |
| `typography.body`     | 14/20                | 400     | domyślny tekst interfejsu         |
| `typography.body-sm`  | 13/18                | 400     | opisy pod ustawieniami            |
| `typography.label`    | 13/16                | 500     | przyciski, etykiety pól, zakładki |
| `typography.caption`  | 12/16                | 400     | podpowiedzi, meta, liczniki       |
| `typography.code`     | 13/20                | 400     | kod, adresy URL w listach         |

---

## 3. Reguły

Maksymalnie dwie grubości w jednym widoku (400 i 600 albo 400 i 500); wersaliki tylko w skrótach klawiszowych; liczby w tabelach `font-variant-numeric: tabular-nums`.

---

## 4. Znak słowny

Znak słowny marki używa fontu Figtree (_nexus_ Medium 500, _one_ Bold 700) zamienionego na krzywe (`packages/brand/src/logo/wordmark-curves.json`); font nie jest dołączany do produktu ([Marka](brand.md)).

---

_Koniec dokumentu. Typografia — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
