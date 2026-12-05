<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0017-logo-direction.md -->
<!-- Responsibility:   Documents 0017-logo-direction.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Kierunek znaku „Ciągła N” (zastąpiony)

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
| **Tytuł** | Kierunek znaku „Ciągła N” (zastąpiony) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona przez [Znak Nexus One w rodzinie Danaco Nexus](0020-logo-danaco-nexus-family.md), a ta przez [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) |
| **Odbiorcy** | projektant · osoba odpowiedzialna za markę |
| **Przeznaczenie** | Zachowuje pierwotny wybór kierunku znaku Nexus One i kryteria oceny, z których korzystały kolejne decyzje o znaku. |
| **Zakres** | cztery kierunki znaku, kryteria i ocena, pierwotna decyzja |
| **Poza zakresem** | obowiązujący znak i paleta — [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md); zasady systemu projektowego — [Marka](../../../design/brand/nexus-one/design-system/brand.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Znak Nexus One w rodzinie Danaco Nexus](0020-logo-danaco-nexus-family.md) · [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) · [Marka](../../../design/brand/nexus-one/design-system/brand.md) |
| **Źródła normatywne** | `system-projektowy/packages/brand/src/logo/directions/` · `system-projektowy/docs/design-system/mockups/` |
| **Zasada nadrzędna** | Znak marki wynika wyłącznie z decyzji właściciela; ten dokument opisuje wariant zastąpiony. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Kierunki](#2-kierunki)
3. [Ocena (skala 1–5, wyższa jest lepsza)](#3-ocena-skala-15-wyższa-jest-lepsza)
4. [Pierwotna decyzja](#4-pierwotna-decyzja)
5. [Co zastąpiło decyzję](#5-co-zastąpiło-decyzję)

---

## 1. Kontekst i problem

Zlecenie wymagało czterech kierunków znaku i wyboru jednego według kryteriów: rozpoznawalność w 16 px, czytelność
w monochromie, unikalność względem Edge, Chrome, Brave, Arc i Opery oraz skalowalność. Makiety (ikona 128, 64, 32
i 16 px na jasnym i ciemnym tle, wersja monochromatyczna, karta przeglądarki) leżą w
`system-projektowy/docs/design-system/mockups/`.

---

## 2. Kierunki

| Numer | Nazwa | Opis | Uzasadnienie koncepcji |
|---|---|---|---|
| 1 | Ciągła N | litera N z jednej linii; przekątna przechodzi pod pionami jak złożona wstęga | „One” to jedna nieprzerwana linia łącząca wszystko, „Nexus” to punkt połączenia |
| 2 | Orbita | pierścień z węzłem na orbicie i punktem centralnym | globalna sieć, ruch wokół centrum |
| 3 | Zbieżność | trzy węzły połączone z centralnym punktem | urządzenia zbiegające się w jednym koncie |
| 4 | Pryzmat One | sześciokąt z cyfrą 1 | produkt „One”, stabilność bryły |

---

## 3. Ocena (skala 1–5, wyższa jest lepsza)

| Kryterium (waga) | 1 Ciągła N | 2 Orbita | 3 Zbieżność | 4 Pryzmat One |
|---|---|---|---|---|
| Rozpoznawalność w 16 px (0,35) | 5 — trzy grube kreski, czytelne N | 4 — pierścień czytelny, węzeł ginie | 2 — węzły zlewają się w plamę | 3 — cyfra 1 czytelna, obrys sześciokąta cienki |
| Monochrom (0,25) | 5 — przerwa zamiast przezroczystości zachowuje zagięcie | 5 | 4 | 5 |
| Unikalność (0,25) | 5 — żadna z przeglądarek nie używa monogramu | 2 — okrąg z otworem kojarzy się z Operą | 3 — schematy węzłów typowe dla sieci i kryptowalut | 2 — sześciokąty z cyfrą typowe dla marek kryptowalutowych |
| Skalowalność (0,15) | 5 — geometria bez detali poniżej 30 px | 4 | 3 | 4 |
| **Wynik ważony** | **5,00** | **3,75** | **2,90** | **3,40** |

---

## 4. Pierwotna decyzja

Wybrano kierunek 1. Pliki: `app-icon.svg` (kafel z gradientem fiolet 500 do niebieskiego 500), `app-icon-dark.svg`
(kafel ciemny, znak w gradiencie), `symbol.svg` (monochrom, `currentColor`), `wordmark.svg` (Manrope 700 zamieniony
na krzywe) i `lockup.svg`. Pozostałe zasoby generuje `pnpm -C packages/brand build`.

---

## 5. Co zastąpiło decyzję

Znak z tego dokumentu nie miał żadnej cechy znaku rodzica Danaco Nexus, więc zastąpiono go kierunkiem „Okno”
([Znak Nexus One w rodzinie Danaco Nexus](0020-logo-danaco-nexus-family.md)). Obecny znak i paletę wskazuje
[Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md).

---

*Koniec dokumentu. Kierunek znaku „Ciągła N” (zastąpiony) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
