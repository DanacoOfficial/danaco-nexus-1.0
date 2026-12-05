<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0020-logo-danaco-nexus-family.md -->
<!-- Responsibility:   Documents 0020-logo-danaco-nexus-family.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Znak w rodzinie Danaco Nexus: kierunek „Okno” (zastąpiony)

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
| **Tytuł** | Znak w rodzinie Danaco Nexus: kierunek „Okno” (zastąpiony) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona przez [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) (2026-10-01); sama zastąpiła [Kierunek znaku „Ciągła N”](0017-logo-direction.md) |
| **Odbiorcy** | projektant · osoba odpowiedzialna za markę |
| **Przeznaczenie** | Zachowuje decyzję o znaku Nexus One spójnym ze znakiem Danaco Nexus: wspólne cechy rodziny, cztery kierunki i ocenę. |
| **Zakres** | cechy wspólne rodziny znaków, kierunki, ocena, decyzja i jej skutki |
| **Poza zakresem** | obecny znak i paleta Nexus One — [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Kierunek znaku „Ciągła N”](0017-logo-direction.md) · [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md) · [Marka](../../../design/brand/nexus-one/design-system/brand.md) |
| **Źródła normatywne** | `system-projektowy/packages/brand/src/draw.ts` · `system-projektowy/packages/brand/src/logo/` · specyfikacja znaku Danaco Nexus w repozytorium Nexus (`design/brand/nexus/logo/LOGO_CONCEPTS.md`) |
| **Zasada nadrzędna** | Gradient Aurora jest kolorem wyłącznie znaku Nexusa; inne aplikacje rodziny mają własne gradienty. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Cechy wspólne rodziny](#2-cechy-wspólne-rodziny)
3. [Kierunki](#3-kierunki)
4. [Ocena (skala 1–5)](#4-ocena-skala-15)
5. [Decyzja i skutki](#5-decyzja-i-skutki)
6. [Co zastąpiło decyzję](#6-co-zastąpiło-decyzję)

---

## 1. Kontekst i problem

Właściciel marki polecił opracować znak Nexus One spójny z tożsamością Danaco Nexus. Znak z decyzji
[Kierunek znaku „Ciągła N”](0017-logo-direction.md) nie miał żadnej cechy znaku rodzica. Źródłem normatywnym rodzica jest
specyfikacja znaku w repozytorium Nexus (geometria, logotyp, kolory) i generator znaków.

---

## 2. Cechy wspólne rodziny

| Cecha | Wartość przejęta z Danaco Nexus |
|---|---|
| Kafel | superelipsa \|x\|ⁿ + \|y\|ⁿ = 42ⁿ, n = 4,6, siatka 84 jednostek |
| Gradient | Aurora 135°: `#FF8A5B` (0), `#F2528F` (0,38), `#7B5CFF` (0,72), `#3BA7FF` (1) |
| Blask | radialny (25%; 12%), promień 75%, biel 30% do 0; tylko od 24 px |
| Figura | biała, jedna grubość 12 jednostek, zakończenia półkoliste o promieniu 6 |
| Punkt | promień 6,5, współśrodkowy z łukiem; odstęp od łuku równy promieniowi punktu |
| Wersje jednobarwne | kafel pełny (biel albo kolor atramentu), figura wycięta regułą even-odd |
| Napis | Figtree, małe litery, światło −25/1000 em; marka parasolowa Medium 500 w kolorze drugorzędnym, nazwa produktu Bold 700 w kolorze podstawowym |

W napisie „nexus one” rolę marki parasolowej pełni „nexus” (ekosystem: konto, pliki, Sync), a nazwy produktu — „one”.

---

## 3. Kierunki

| Numer | Nazwa | Figura | Koncepcja |
|---|---|---|---|
| 1 | Jedna noga | łuk rodzica z jedną (prawą) nogą | „One” to jedna noga zamiast dwóch |
| 2 | Otwarta orbita | łuk 302° wokół punktu, przerwa od północnego wschodu | sieć wokół użytkownika |
| 3 | Okno | łuk rodzica domknięty podstawą, punkt w środku łuku | okno i wejście do sieci; ta sama konstrukcja co rodzic |
| 4 | Pierścień | pełny pierścień z punktem | centrum i zasięg |

---

## 4. Ocena (skala 1–5)

| Kryterium (waga) | 1 Jedna noga | 2 Otwarta orbita | 3 Okno | 4 Pierścień |
|---|---|---|---|---|
| Rozpoznawalność w 16 px (0,30) | 3 — czyta się jak „a” albo „9” | 4 — pierścień czytelny, przerwa zanika | 5 — zwarta sylwetka, otwór i punkt widoczne | 4 |
| Monochrom (0,20) | 5 | 5 | 5 | 5 |
| Unikalność wobec Edge, Chrome, Brave, Arc, Opery (0,20) | 4 | 2 — okrąg z przerwą kojarzy się z Operą | 4 — łuk jak w Arc, ale zamknięty podstawą i z punktem | 1 — okrąg jak w Operze |
| Skalowalność (0,10) | 4 | 5 | 5 | 5 |
| Spójność z Danaco Nexus (0,20) | 5 | 3 — traci nogi rodzica | 5 — łuk, nogi i punkt rodzica bez zmian | 2 |
| **Wynik ważony** | **4,10** | **3,70** | **4,80** | **3,30** |

---

## 5. Decyzja i skutki

Wybrano kierunek 3 „Okno”. Znak różni się od rodzica jednym elementem (podstawa domykająca nogi), więc w każdym rozmiarze
jest odrębny, a należy do tej samej rodziny. Źródła SVG są generowane z geometrii (`pnpm -C packages/brand build`,
plik `draw.ts`); ręczna edycja SVG jest niedozwolona.

- Rodzina ma wspólny kafel, gradient, grubość, punkt i krój, odtwarzalne z kodu.
- Gradient Aurora nie jest akcentem interfejsu: biel na kolorach Apricot (kontrast 2,32:1) i Rose (3,29:1) nie spełnia
  WCAG AA dla tekstu, więc Aurora jest wyłącznie kolorem znaku.
- Sylwetka bywa podobna do ogólnych ikon „dom” i „kłódka”; rozpoznanie rozstrzygają kafel i gradient.

---

## 6. Co zastąpiło decyzję

Obecny znak i paletę Nexus One („Satelita” na gradiencie „Laguna”) ustala
[Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md). Gradient Aurora zostaje
zatwierdzony wyłącznie dla znaku Nexusa.

---

*Koniec dokumentu. Znak w rodzinie Danaco Nexus: kierunek „Okno” (zastąpiony) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
