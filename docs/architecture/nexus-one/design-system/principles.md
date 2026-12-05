<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/design-system/principles.md -->
<!-- Responsibility:   Documents principles.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Zasady projektowe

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

|                         |                                                                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Tytuł**               | Zasady projektowe                                                                                                                                                                                |
| **Klasa dokumentu**     | Specyfikacja docelowa                                                                                                                                                                            |
| **Odbiorcy**            | projektant interfejsu · deweloper WebUI i portali · recenzent interfejsu                                                                                                                         |
| **Przeznaczenie**       | Zbiera sprawdzalne zasady projektowe systemu projektowego Nexus One, łączące Fluent, Apple HIG, Material 3 i język Arc.                                                                          |
| **Zakres**              | treść ważniejsza niż rama, gęstość i czytelność, role kolorów, materiał i głębia, ruch, wspólny wygląd Lit i React, lokalizacja                                                                  |
| **Poza zakresem**       | wartości tokenów — [Tokeny](tokens.md); katalog komponentów — [Komponenty](components.md); układ strony nowej karty — [Wzorzec wizualny: nowa karta](../design/pattern-new-card.md) |
| **Dokument nadrzędny**  | [System projektowy Nexus One — dokumentacja](README.md)                                                                                                                                          |
| **Dokumenty powiązane** | [Tokeny](tokens.md) · [Kolor](color.md) · [Ruch](motion.md) · [Komponenty](components.md)                                                                                                        |
| **Źródła normatywne**   | `system-projektowy/packages/tokens/tokens/` · `system-projektowy/packages/styles/src/` · `system-projektowy/packages/styles/src/motion-lint.ts`                                                  |
| **Zasada nadrzędna**    | Każda zasada jest regułą sprawdzalną w przeglądzie albo w teście.                                                                                                                                |

---

## Spis treści

1. [Treść jest ważniejsza niż rama](#1-treść-jest-ważniejsza-niż-rama)
2. [Gęstość i czytelność](#2-gęstość-i-czytelność)
3. [Role kolorów zamiast kolorów](#3-role-kolorów-zamiast-kolorów)
4. [Materiał i głębia](#4-materiał-i-głębia)
5. [Ruch wyjaśnia, nie dekoruje](#5-ruch-wyjaśnia-nie-dekoruje)
6. [Jeden wygląd, dwie implementacje](#6-jeden-wygląd-dwie-implementacje)
7. [Lokalizacja od początku](#7-lokalizacja-od-początku)

---

## 1. Treść jest ważniejsza niż rama

Nexus łączy cztery systemy: z Fluent bierze gęstość informacji i materiałowość powierzchni ramy okna, z Apple HIG hierarchię typografii i przewidywalność gestów, z Material 3 warstwy stanu i role kolorów, z Arc
spokojną ramę, w której treść strony dominuje, oraz pasek boczny jako centrum nawigacji.

| Reguła                                           | Wartość                                                                                        | Sprawdzenie                     |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------- |
| Wysokość paska kart i paska narzędzi             | co najwyżej 84 dip (`size.tab-strip` 40 + `size.toolbar` 44)                                   | stałe w `nexus_design_tokens.h` |
| Kolory ramy                                      | wyłącznie `color.bg.*` i `color.fg.*`; akcent tylko dla aktywnego stanu (aktywna karta, fokus) | przegląd interfejsu             |
| Pasek boczny                                     | szerokość 280–560 dip, szyna ikon 48 dip; zapamiętana dla profilu                              | `size.sidebar-*`                |
| Liczba poziomów elewacji widocznych jednocześnie | co najwyżej 3 (na przykład powierzchnia, karta, menu)                                          | przegląd interfejsu             |

---

## 2. Gęstość i czytelność

| Reguła                                                         | Wartość                                                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Kontrolka domyślna                                             | 32 dip wysokości (`size.control-md`); 28 dip w listach gęstych; 40 dip w formularzach logowania |
| Minimalny obszar dotyku w portalach na urządzeniach dotykowych | 40 × 40 px (`size.control-lg`)                                                                  |
| Tekst podstawowy                                               | 14/20 px; nigdy mniej niż 12 px (`typography.caption`)                                          |
| Długość linii w tekstach ciągłych                              | 60–80 znaków (`max-width: 70ch`)                                                                |
| Hierarchia nagłówków na stronie                                | co najwyżej 3 poziomy: `headline`, `title`, `title-sm`                                          |

---

## 3. Role kolorów zamiast kolorów

- Komponent odwołuje się do roli (`color.accent.default`), nigdy do palety (`palette.violet.600`); wymusza to test „brak surowych kolorów” w `@nexus/styles`.
- Akcent wyłącznie dla: akcji głównej (jedna na widok), zaznaczenia, fokusu, postępu.
- Kolor statusu zawsze z ikoną lub tekstem (WCAG 1.4.1): `nx-alert` ma ikonę tonu, `nx-badge` ma etykietę.
- Stany interakcji (najechanie, naciśnięcie) jako warstwa stanu: `currentColor` z nieprzezroczystością `opacity.state-hover` 0,08 i `opacity.state-pressed` 0,12; działa w każdym motywie bez nowych tokenów.

---

## 4. Materiał i głębia

| Poziom | Token              | Zastosowanie                               |
| ------ | ------------------ | ------------------------------------------ |
| 0      | `color.bg.canvas`  | tło okna i stron WebUI                     |
| 1      | `elevation.card`   | karty, kafelki nowej karty                 |
| 2      | `elevation.raised` | kafelek pod kursorem, przyklejony nagłówek |
| 3      | `elevation.menu`   | menu, podpowiedzi, toast                   |
| 4      | `elevation.panel`  | pasek boczny wysunięty nad treść, arkusz   |
| 5      | `elevation.dialog` | okno modalne                               |

Cień składa się z dwóch warstw: rzucanej (`color.shadow.key`) i konturowej 1 px (`color.shadow.ambient`), dzięki czemu powierzchnie są rozróżnialne także w motywie AMOLED, gdzie cień na czarnym tle jest niewidoczny.

---

## 5. Ruch wyjaśnia, nie dekoruje

Szczegóły: [Ruch](motion.md). Reguła twarda: animowane są tylko `transform` i `opacity` (test `findMotionViolations`), a `prefers-reduced-motion` usuwa przesunięcia i skalowanie.

---

## 6. Jeden wygląd, dwie implementacje

Lit (WebUI przeglądarki) i React (portale) renderują te same elementy z tymi samymi klasami `nx-*`. Testy wizualne porównują obie implementacje z jednym obrazem bazowym na motyw ([Testy](testing.md)).

---

## 7. Lokalizacja od początku

- Teksty nigdy nie są w kodzie komponentów: etykiety przychodzą z właściwości (`label`, `close-label`, `dismiss-label`).
- Układy znoszą wydłużenie tekstu o 40% (typowe dla polskiego względem angielskiego).
- Właściwości logiczne CSS (`inset-inline-end`, `margin-inline-start`) zamiast `left` i `right`.

---

_Koniec dokumentu. Zasady projektowe — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
