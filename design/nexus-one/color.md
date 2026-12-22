# Nexus One — Kolor

---

## Spis treści

1. [Paleta](#1-paleta)
2. [Role semantyczne](#2-role-semantyczne)
3. [Motywy](#3-motywy)
4. [Kontrast](#4-kontrast)

---

## 1. Paleta

Rampy generowane w OKLCH: 11 stopni (50–950) o stałej jasności percepcyjnej L = 0,975 … 0,22 dla każdej rodziny, chroma zwężana na krańcach, by pozostać w sRGB.
Dzięki temu ten sam stopień w różnych rodzinach ma podobny kontrast z tłem.

| Rodzina                    | Odcień (OKLCH h)        | Rola                                       |
| -------------------------- | ----------------------- | ------------------------------------------ |
| violet                     | 283°                    | akcent marki                               |
| neutral                    | 275°, chroma 0,014      | powierzchnie i tekst (lekko chłodne)       |
| midnight                   | 262°, chroma 0,07       | neutralne motywu Midnight                  |
| red / amber / green / blue | 25° / 68° / 152° / 255° | statusy: danger / warning / success / info |
| teal                       | 195°                    | ilustracje, wykresy                        |

---

## 2. Role semantyczne

| Grupa       | Tokeny                                                                                               |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| Tła         | `bg.canvas`, `bg.surface`, `bg.surface-raised`, `bg.surface-sunken`, `bg.inverse`                    |
| Tekst       | `fg.default`, `fg.muted`, `fg.subtle`, `fg.disabled`, `fg.inverse`, `fg.on-accent`                   |
| Obramowania | `border.default` (dekoracyjne), `border.strong` (granice kontrolek, co najmniej 3:1), `border.focus` |
| Akcent      | `accent.default`, `accent.hover`, `accent.active`, `accent.fg`, `accent.subtle`, `accent.on-subtle`  |
| Statusy     | `status.{danger,warning,success,info}.{fg,bg,border,solid,on-solid}`                                 |
| Inne        | `shadow.key`, `shadow.ambient`, `scrim`                                                              |

---

## 3. Motywy

| Motyw    | Tło okna       | Charakter                                | Kiedy                                        |
| -------- | -------------- | ---------------------------------------- | -------------------------------------------- |
| Light    | `neutral.50`   | domyślny jasny                           | dzień, praca biurowa                         |
| Dark     | `neutral.950`  | ciemny grafit                            | domyślny ciemny, zgodny z systemem           |
| AMOLED   | `#000000`      | czarny, powierzchnie odróżniane konturem | ekrany OLED, oszczędność energii             |
| Midnight | `midnight.950` | granatowy                                | długa praca wieczorem, niższy kontrast bieli |

---

## 4. Kontrast

Wszystkie pary z `requiredPairs` (ponad 50 par na motyw) są sprawdzane testem dla każdego motywu: tekst co najmniej 4,5:1 (WCAG 1.4.3), granice kontrolek i fokus co najmniej 3:1 (WCAG 1.4.11). Tabela par z wynikami
jest w Storybooku. `fg.disabled` jest zwolniony z wymogu (WCAG 1.4.3, wyjątek „inactive”).

---

_Koniec dokumentu. Kolor — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
