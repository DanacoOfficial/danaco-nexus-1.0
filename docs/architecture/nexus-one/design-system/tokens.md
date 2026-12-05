<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/design-system/tokens.md -->
<!-- Responsibility:   Documents tokens.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Tokeny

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

|                         |                                                                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tytuł**               | Tokeny                                                                                                                                                    |
| **Klasa dokumentu**     | Specyfikacja docelowa                                                                                                                                     |
| **Odbiorcy**            | projektant interfejsu · deweloper pakietu tokenów                                                                                                         |
| **Przeznaczenie**       | Opisuje architekturę tokenów projektowych W3C, ich warstwy, wyjścia budowy i zasady dodawania nowego tokenu.                                              |
| **Zakres**              | warstwy tokenów, format, wyjścia budowy, dodawanie tokenu                                                                                                 |
| **Poza zakresem**       | wartości kolorów — [Kolor](color.md); odstępy i promienie — [Układ](layout.md); czasy i krzywe — [Ruch](motion.md)                                        |
| **Dokument nadrzędny**  | [System projektowy Nexus One — dokumentacja](README.md)                                                                                                   |
| **Dokumenty powiązane** | [Kolor](color.md) · [Układ](layout.md) · [Ruch](motion.md) · [Testy](testing.md)                                                                          |
| **Źródła normatywne**   | `system-projektowy/packages/tokens/tokens/` · `system-projektowy/packages/tokens/scripts/build.mjs` · `system-projektowy/packages/tokens/src/contrast.ts` |
| **Zasada nadrzędna**    | Komponent używa tokenów semantycznych; prymitywy zna tylko warstwa semantyczna.                                                                           |

---

## Spis treści

1. [Warstwy](#1-warstwy)
2. [Wyjścia budowy](#2-wyjścia-budowy)
3. [Dodawanie tokenu](#3-dodawanie-tokenu)

---

## 1. Warstwy

| Warstwa             | Pliki                                             | Przykład                                                  | Kto używa                               |
| ------------------- | ------------------------------------------------- | --------------------------------------------------------- | --------------------------------------- |
| Prymitywy           | `packages/tokens/tokens/primitives/*.json`        | `palette.violet.600`, `space.400`, `motion.duration.fast` | tylko tokeny semantyczne i dokumentacja |
| Semantyczne wspólne | `tokens/semantic/*.json`                          | `shadow.3`, `elevation.menu`                              | komponenty                              |
| Semantyczne motywu  | `tokens/themes/{light,dark,amoled,midnight}.json` | `color.bg.canvas`, `color.accent.default`                 | komponenty                              |

Format: W3C Design Tokens (`$value`, `$type`, `$description`), wymiary jako `{ "value": 8, "unit": "px" }`. Test `every token declares a W3C $type` odrzuca token bez typu; test `all themes define exactly the same semantic tokens`
odrzuca motyw z brakującym tokenem.

---

## 2. Wyjścia budowy

Polecenie `pnpm -C packages/tokens build`:

| Plik                                     | Format                                                                                             | Konsument                                        |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `dist/css/tokens.css`                    | zmienne `--nx-*`; motywy przez `[data-nx-theme]`, `prefers-color-scheme`, `prefers-reduced-motion` | portale, WebUI, Storybook                        |
| `dist/tailwind/theme.css`                | `@theme inline` Tailwind 4, domyślna paleta Tailwind wyczyszczona                                  | portale React                                    |
| `dist/ts/tokens.js` i `.d.ts`            | wartości dla motywu, `cssVar()`, `tokenValue()`, unie typów ścieżek                                | kod TypeScript                                   |
| `dist/chromium/nexus_design_tokens.h`    | `SkColor` dla motywu, stałe `k*Dip`, `k*Ms` (C++20)                                                | mikser kolorów ramy (`//nexus/browser/ui/color`) |
| `dist/chromium/nexus_design_tokens.json` | kolory dla motywu                                                                                  | testy kontrastu, narzędzia                       |

Nagłówek C++ jest kompilowany w teście (`clang++ -std=c++20 -Werror`) z asercjami `static_assert`.

---

## 3. Dodawanie tokenu

1. Czy istniejąca rola wystarcza? Nowy token tylko dla nowej roli, nie dla nowego koloru.
2. Dodaj token do wszystkich czterech motywów (test równości zbiorów).
3. Jeśli to kolor tekstu lub obramowania, dopisz parę do `requiredPairs` w `src/contrast.ts`.
4. `pnpm test`: kontrast, kompilacja C++, brak nierozwiązanych referencji.

---

_Koniec dokumentu. Tokeny — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
