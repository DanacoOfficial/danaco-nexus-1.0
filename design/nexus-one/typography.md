# Nexus One — Typografia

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

Znak słowny marki używa fontu Figtree (_nexus_ Medium 500, _one_ Bold 700) zamienionego na krzywe; font nie jest dołączany do produktu (Marka).

---

_Koniec dokumentu. Typografia — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
