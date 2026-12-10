<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-one/design-system/brand.md -->
<!-- Responsibility:   Documents brand.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Marka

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

|                         |                                                                                                                                                                                                                                                                      |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tytuł**               | Marka                                                                                                                                                                                                                                                                |
| **Klasa dokumentu**     | Specyfikacja docelowa                                                                                                                                                                                                                                                |
| **Odbiorcy**            | projektant marki · deweloper pakietu marki · autor wydań                                                                                                                                                                                                             |
| **Przeznaczenie**       | Opisuje znak Nexus One (figura „Satelita” na gradiencie „Laguna”), jego konstrukcję, kolory, pole ochronne i generowanie zasobów graficznych.                                                                                                                        |
| **Zakres**              | wybrany kierunek znaku, pliki znaku, kolory, pole ochronne, generowanie zasobów                                                                                                                                                                                      |
| **Poza zakresem**       | decyzja o znaku — [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](../../../../docs/adr/nexus-one/0042-start-page-and-toolbar-design.md); zasady rodziny znaku Danaco Nexus — repozytorium Nexusa (`design/brand/nexus/logo`)                                                        |
| **Dokument nadrzędny**  | [System projektowy Nexus One — dokumentacja](README.md)                                                                                                                                                                                                              |
| **Dokumenty powiązane** | [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](../../../../docs/adr/nexus-one/0042-start-page-and-toolbar-design.md) · [Znak Nexus One w rodzinie Danaco Nexus](../../../../docs/adr/nexus-one/0020-logo-danaco-nexus-family.md) · [Kolor](color.md) · [Typografia](typography.md) |
| **Źródła normatywne**   | `system-projektowy/packages/brand/src/draw.ts` · `system-projektowy/packages/brand/src/logo/` · `system-projektowy/packages/brand/src/generate.ts` · `system-projektowy/packages/brand/scripts/wordmark-curves.sh`                                                   |
| **Zasada nadrzędna**    | Geometria znaku jest zapisana w kodzie generatora, a pliki SVG są jego wynikiem i nie są edytowane ręcznie.                                                                                                                                                          |

---

## Spis treści

1. [Wybrany kierunek](#1-wybrany-kierunek)
2. [Pliki znaku](#2-pliki-znaku)
3. [Figura „Satelita” i „Okno”](#3-figura-satelita-i-okno)
4. [Kolory](#4-kolory)
5. [Pole ochronne i zakazy](#5-pole-ochronne-i-zakazy)
6. [Generowanie zasobów](#6-generowanie-zasobów)

---

## 1. Wybrany kierunek

Właściciel wybrał figurę „Satelita” na gradiencie „Laguna” ([Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](../../../../docs/adr/nexus-one/0042-start-page-and-toolbar-design.md), 2026-10-01); zastępuje ona „Okno” z decyzji
[Znak Nexus One w rodzinie Danaco Nexus](../../../../docs/adr/nexus-one/0020-logo-danaco-nexus-family.md) (status: zastąpiona). Wybrany kierunek to `SELECTED = '5-satelita'` w `packages/brand/src/draw.ts`. Znak należy do rodziny
znaku Danaco Nexus i stosuje jego reguły konstrukcyjne (repozytorium Nexusa, `design/brand/nexus/logo/LOGO_CONCEPTS.md`, rozdz. 4–8). Opisy „Okna” i gradientu Aurora w tym dokumencie są historią kierunku; obowiązuje geometria
z generatora.

---

## 2. Pliki znaku

| Element                 | Plik                                   | Konstrukcja                                                                 |
| ----------------------- | -------------------------------------- | --------------------------------------------------------------------------- |
| Ikona aplikacji         | `packages/brand/src/logo/app-icon.svg` | kafel-superelipsa n = 4,6, gradient Laguna 135°, blask radialny, znak biały |
| Favicon (poniżej 24 px) | `favicon.svg`                          | jak ikona, bez blasku (reguła rodzica)                                      |
| Glif monochromatyczny   | `symbol.svg`                           | sama figura w `currentColor` (ikona okna prywatnego, zasobnik systemowy)    |
| Znak jednobarwny        | `directions/3-gate-{dark,mono}.svg`    | kafel pełny (`#FFFFFF` albo `brand.ink` `#1D1B22`), figura wycięta          |
| Logotyp poziomy         | `lockup.svg`, `lockup-dark.svg`        | kafel 84, odstęp 22, napis 72 j., linia bazowa y = 60                       |
| Krzywe napisu           | `wordmark-curves.json`                 | Figtree: _nexus_ Medium 500, _one_ Bold 700; `scripts/wordmark-curves.sh`   |

---

## 3. Figura „Satelita” i „Okno”

„Satelita” (obowiązuje): łuk „o” o promieniu osi 19 i grubości 12, otwarty w prawym górnym rogu (kąty −2° do 262°), punkt r 6,5 w środku (42; 42) i satelita, czyli koło o promieniu 6 (połowa grubości) na orbicie
pod kątem −50°. Gradient „Laguna” 135°: `#14D2B8` 0%, `#1FA8F0` 40%, `#5B6CFF` 75%, `#8B4DFF` 100% (`BRAND.laguna`).

Poniższa siatka opisuje „Okno” (kierunek zastąpiony). Siatka 84 × 84 j. (kafel od krawędzi do krawędzi; w plikach przeskalowana do 512).

| Element  | Wartość                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------- |
| Łuk      | środek (42; 41), oś R 19, grubość 12 (krawędzie R 25 i R 13), identyczny z łukiem Danaco Nexus |
| Nogi     | krawędzie x 17–29 i 55–67, do y 63                                                             |
| Podstawa | pas grubości 12 (y 57–69), zewnętrzne narożniki zaokrąglone r 6                                |
| Punkt    | koło r 6,5, środek (42; 41) = środek łuku                                                      |
| Światło  | 26 × 29 j.; punkt odsunięty od łuku o 6,5 = promień punktu                                     |

---

## 4. Kolory

| Rola                                                     | Wartość                                       | Token rodzica                 |
| -------------------------------------------------------- | --------------------------------------------- | ----------------------------- |
| Laguna 0% / 40% / 75% / 100% (obowiązuje)                | `#14D2B8` / `#1FA8F0` / `#5B6CFF` / `#8B4DFF` | `BRAND.laguna`                |
| Aurora (historia kierunku „Okno”; gradient znaku Nexusa) | `#FF8A5B` / `#F2528F` / `#7B5CFF` / `#3BA7FF` | `brand.apricot/rose/iris/sky` |
| _one_ (jasne tło) / _nexus_ (jasne tło)                  | `#1D1B22` / `#787B87`                         | `brand.ink` / `neutral.500`   |
| _one_ (ciemne tło) / _nexus_ (ciemne tło)                | `#F9FAFE` / `#9A9EA9`                         | `neutral.50` / `neutral.400`  |

---

## 5. Pole ochronne i zakazy

Pole ochronne: ¼ boku kafla z każdej strony. Minimalny rozmiar: ikona 16 px, logotyp poziomy 48 px wysokości.

Zabronione: zmiana grubości figury, przesunięcie punktu poza środek łuku, obrys kafla, inny gradient niż Laguna (nazwa wariantu `aurora` w `draw.ts` oznacza tylko identyfikator gradientu, kolory są z palety Laguna),
odwracanie wag lub barw części napisu, kafel w gradiencie na tle w gradiencie.

---

## 6. Generowanie zasobów

Polecenie `pnpm -C packages/brand build` najpierw rysuje źródła z geometrii, potem generuje 119 plików (favicony, ICO, ICNS, hicolor, `.desktop`, splash, banery, sklepy Microsoft, Mac App Store, Flathub i Snap, nadpisania
Chromium) i instaluje nadpisania w `apps/nexus-one-browser/overrides/chrome/app/theme/chromium/`. Makiety czterech kierunków: [mockups](mockups/README.md) (kopie wyników generatora). Plik `mac/Assets.car` (katalog zasobów macOS 26)
kompiluje `actool` na hoście macOS w potoku wydania.

---

_Koniec dokumentu. Marka — Specyfikacja docelowa, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
