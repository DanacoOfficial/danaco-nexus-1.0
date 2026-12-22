# Nexus One — Układ, odstępy, promienie, elewacja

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
