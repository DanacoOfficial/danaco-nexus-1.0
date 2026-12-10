<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/design-system/brand-book.md -->
<!-- Responsibility:   Documents brand-book.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Księga znaku

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta elektroniczna w ekosystemie Danaco Nexus |
| **Opis** | Nexus Mail jest systemem poczty elektronicznej z kalendarzem, kontaktami i notatkami, obsługiwanym przez klienta web, aplikację desktopową i mobilną oraz panele konta i administratora, zintegrowanym z kontem Nexus Home i asystentem Nexus. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | v0.1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Księga znaku |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | projektant, deweloper aplikacji web, desktop i mobile, osoba przygotowująca materiały z logo |
| **Przeznaczenie** | Rozstrzyga ideę, konstrukcję, wersje, barwy, pole ochronne, rozmiary i zakazy użycia znaku Nexus Mail, na podstawie których powstają zasoby, interfejsy i materiały marki. |
| **Zakres** | idea i rodzina Nexus, konstrukcja, pole ochronne, rozmiary minimalne, wersje i pliki, barwy i typografia, zakazy, zastosowania w produkcie, zakres wdrożenia w aplikacjach |
| **Poza zakresem** | historia wyboru kierunków ([Kierunki znaku](mark-directions.md)), wykaz plików zasobów i ich ścieżki (`packages/nexus-mail-brand/documentation/assets.md`), ikony interfejsu ([Ikonografia](iconography.md)), wartości tokenów interfejsu ([Kolor, typografia i układ](color-typography-layout.md)) |
| **Dokument nadrzędny** | [Księga systemu projektowego](README.md) |
| **Dokumenty powiązane** | [Plansze księgi znaku i portfolio](../../../../design/brand/nexus-mail/README.md) · [Kierunki znaku](mark-directions.md) · [Ikonografia](iconography.md) · [Kolor, typografia i układ](color-typography-layout.md) · [Dostępność](accessibility.md) · [Pakiet brand](../../../../packages/nexus-mail-brand/README.md) · [Wybór znaku Nexus Mail](../../../../docs/adr/nexus-mail/0089-mark-nexus-mail-selection.md) |
| **Źródła normatywne** | `packages/nexus-mail-brand/directions/dispatch-depth.json` · `packages/nexus-mail-brand/scripts/` · `repository/nexus/brand/logo/LOGO_CONCEPTS.md` · `packages/nexus-mail-design-system/tokens/` |
| **Zasada nadrzędna** | Gdy opis w tej księdze i definicja `dispatch-depth.json` różnią się, rozstrzyga definicja, a księga podlega poprawce. |

## Spis treści

1. [Czym jest znak](#1-czym-jest-znak)
2. [Rodzina Nexus](#2-rodzina-nexus)
3. [Konstrukcja i siatka](#3-konstrukcja-i-siatka)
4. [Pole ochronne](#4-pole-ochronne)
5. [Rozmiary minimalne](#5-rozmiary-minimalne)
6. [Wersje znaku i pliki](#6-wersje-znaku-i-pliki)
7. [Barwy](#7-barwy)
8. [Logo i napis](#8-logo-i-napis)
9. [Zakazy](#9-zakazy)
10. [Zastosowania w produkcie](#10-zastosowania-w-produkcie)
11. [Zakres wdrożenia w aplikacjach](#11-zakres-wdrożenia-w-aplikacjach)
12. [Plansze księgi i portfolio](#12-plansze-księgi-i-portfolio)
13. [Kryteria odbioru](#13-kryteria-odbioru)

---

## 1. Czym jest znak

Znak Nexus Mail to małe m z dwóch łuków, któremu prawa noga kończy się wcześniej, a na miejscu stopy
stoi punkt: list wyszedł z litery i jest w drodze. Nazwa kierunku: „Wysyłka”, paleta: „Głębia”.

Znak zatwierdził właściciel 12.10.2026 (decyzja o wyborze znaku Nexus Mail:
[Wybór znaku Nexus Mail](../../../../docs/adr/nexus-mail/0089-mark-nexus-mail-selection.md)). Poprzedni znak (dwa łuki na gradiencie
Aurora) zastąpiono; decyzję o jego wyborze zastępuje [Logotyp Nexus Mail](../../../../docs/adr/nexus-mail/0013-logo.md).
Kierunki odrzucone i zestawy z wcześniejszych rund opisuje [Kierunki znaku](mark-directions.md).

---

## 2. Rodzina Nexus

| Cecha | Danaco Nexus | Nexus One | Nexus Mail |
|---|---|---|---|
| Forma | n z jednego łuku | pierścień z przerwą i satelitą | m z dwóch łuków i punktem |
| Kafel | superelipsa n = 4,6, 84 × 84 j. | ta sama | ta sama |
| Linia | 12 j., końce półkoliste r 6 | ta sama | ta sama |
| Łuk | półokrąg o osi R 19 | pierścień o osi R 19 | dwa półokręgi o osi R 10 |
| Punkt | r 6,5 w środku łuku | r 6,5 w przerwie | r 6,5 w miejscu stopy prawej nogi |
| Gradient | Aurora | Laguna | Głębia |
| Pole ochronne | 1/4 boku kafla | 1/4 boku kafla | 1/4 boku kafla |

Niezmienne we wszystkich znakach: kafel, grubość i zakończenia linii, rodzaj gradientu (liniowy 135°, cztery
przystanki, blask), pole ochronne. Zmienne: barwy gradientu i forma pomysłu. Rozbiór reguł rodziny:
`packages/nexus-mail-brand/documentation/kierunki-2026-10-m3/README.md`, rozdz. 2.

---

## 3. Konstrukcja i siatka

Wymiary w jednostkach (j.) siatki 84 × 84, w której kafel zajmuje całe pole.

| Element | Wartość |
|---|---|
| Linia | stała grubość 12 j.; zakończenia półkoliste r 6; bez cieni, obrysów i modulacji |
| Osie nóg | x = 22, 42 i 62 (odstęp 20 j.); lewa i środkowa noga kończą się na y = 60 (środek zakończenia) |
| Łuki | dwa półokręgi o osi R 10 (promień zewnętrzny 16, wewnętrzny 4); środki (32; 34) i (52; 34) |
| Światła między nogami | po 8 j. (od 28 do 36 i od 48 do 56) |
| Prawa noga | skrócona: kończy się na y = 44 (środek zakończenia) |
| Punkt | koło r 6,5 o środku (62; 60), na osi prawej nogi; 3,5 j. od zakończenia nogi |
| Wymiar znaku | 52 × 48,5 j. (62% szerokości kafla), wyśrodkowany w kaflu |
| Rysunek 16 px | ten sam rysunek, skalowany; znak jest czytelny z ubytkami (SSIM 0,66 przy 16 px, 0,83 przy 32 px) |

Rysunek z wymiarami: [Konstrukcja i siatka](../../../../design/brand/nexus-mail/brand-book/03-construction.png).

---

## 4. Pole ochronne

Wokół znaku i logo zostaje wolne pole równe **jednej czwartej boku kafla** (21 j. przy kaflu 84 j.)
z każdej strony. W polu nie ma tekstu, krawędzi ekranu ani innych znaków. W ikonie aplikacji pole ochronne
zapewnia margines pola 66 dp na Androidzie i skala znaku w generatorze.

Rysunek: [Pole ochronne i rozmiary minimalne](../../../../design/brand/nexus-mail/brand-book/04-field-protective.png).

---

## 5. Rozmiary minimalne

| Zastosowanie | Znak | Logo poziome |
|---|---|---|
| ekran | 24 px; 16 px tylko jako favicon | 20 px wysokości (około 103 px szerokości) |
| nagłówek aplikacji | 32 px | 32 px wysokości |
| stopka wiadomości | 52 px (PNG 1x, 2x, 3x) | 40 px wysokości |
| druk | 6 mm | 25 mm szerokości |

Logo pionowe: na ekranie najmniej 64 px wysokości, w druku najmniej 18 mm szerokości.

---

## 6. Wersje znaku i pliki

Pliki w `packages/nexus-mail-brand/assets/dispatch-depth/` (kopia kompletu z generatora) i w `dist/<kierunek>/`.

| Wersja | Plik | Zastosowanie |
|---|---|---|
| znak jasny | `svg/mark-light.svg` | jasne powierzchnie, ikona aplikacji, favicon |
| znak ciemny | `svg/mark-dark.svg` | motywy Dark, AMOLED i Midnight |
| znak jednobarwny | `svg/mark-mono-black.svg`, `svg/mark-mono-white.svg` | druk jednokolorowy, tłoczenie, wycinanki |
| logo poziome | `svg/logo-horizontal-{light,dark,mono-black,mono-white}.svg` | nagłówek webmaila, stopka, strona logowania |
| logo pionowe | `svg/logo-vertical-{light,dark,mono-black,mono-white}.svg` | ekran startowy, plakat, okładka |
| ikona aplikacji | `svg/app-icon.svg`, `ios/`, `android/`, `desktop/`, `expo/` | systemy operacyjne; kształt maski nadaje system |
| web | `web/` (favicon, ICO, apple-touch-icon, ikony PWA, manifest, obraz OG) | strony i aplikacje web |
| sklepy | `store/` | App Store, Google Play |
| e-mail | `email/` | stopka wiadomości, awatar organizacji |
| BIMI | `bimi/bimi.svg` | logo w kliencie poczty odbiorcy (SVG Tiny PS, białe tło) |

Warstwy ikony Androida są osobne: tło (gradient), pierwszy plan (biały znak) i warstwa jednobarwna
(`ic_launcher_background`, `ic_launcher_foreground`, `ic_launcher_monochrome`). Ikona iOS ma wariant jasny,
ciemny (tło `#0D0F17`) i jednobarwny (tinted).

---

## 7. Barwy

### 7.1 Gradient Głębia

Liniowy 135°, przystanki 0, 38, 72 i 100%, blask radialny 30% od lewego górnego rogu (od 24 px).

| Przystanek | Barwa | Biel znaku |
|---|---|---|
| 0% | `#0F8F8A` | 4,0:1 |
| 38% | `#0C7A7E` | 5,1:1 |
| 72% | `#0A6070` | 7,2:1 |
| 100% | `#08475C` | 10,2:1 |

Wymóg WCAG 1.4.11 dla elementów graficznych (3:1) jest spełniony na każdym przystanku. Gradient jest barwą
znaku, nie interfejsu.

### 7.2 Akcent interfejsu

Skala `teal` (tokeny `packages/nexus-mail-design-system/tokens/primitives.tokens.json`) wynika z gradientu: 500 to
pierwszy przystanek, 800 ostatni.

| Stopień | Barwa | Zastosowanie |
|---|---|---|
| 50 | `#E6F5F4` | tło zaznaczenia (motyw jasny) |
| 100 | `#CDEBEA` | tło pomocnicze akcentu (skala, bez roli w motywie) |
| 200 | `#A5DAD8` | tekst akcentu (Midnight) |
| 300 | `#6EC4C2` | tekst akcentu (Dark, AMOLED), wskazanie kursorem na akcencie |
| 400 | `#2FB0AB` | wypełnienie akcentu (Dark, AMOLED, Midnight) |
| 500 | `#0F8F8A` | pierwszy przystanek gradientu |
| 600 | `#0B7378` | wypełnienie i tekst akcentu (Light) |
| 700 | `#095B69` | wskazanie kursorem na akcencie (Light) |
| 800 | `#08475C` | ostatni przystanek gradientu |
| 900 | `#0A2F38` | tło zaznaczenia (motywy ciemne) |

### 7.3 Motywy

| Motyw | Tło strony | Tekst główny | Akcent | Kontrast akcentu |
|---|---|---|---|---|
| Light | `#F9FAFE` | `#191B25` | `#0B7378` | biel na akcencie 5,6:1; tekst akcentu na tłach od 4,6:1 |
| Dark | `#0D0F17` | `#F9FAFE` | `#2FB0AB` | ciemny napis na akcencie 7,2:1; tekst akcentu od 6,8:1 |
| AMOLED | `#000000` | `#F9FAFE` | `#2FB0AB` | 7,9:1; tekst akcentu od 7,0:1 |
| Midnight | `#0B1230` | `#E8ECFF` | `#2FB0AB` | 6,9:1; tekst akcentu od 7,7:1 |

Kontrast każdej roli tekstu na każdym tle i elementów (obramowania, fokus, akcent) policzono według WCAG 2.2 AA
(tekst 4,5:1, elementy 3:1) dla czterech motywów; wymagania zapisuje `packages/nexus-mail-design-system/src/themes.ts`.
Barwy stanów (błąd, sukces, ostrzeżenie) pozostają bez zmian.

---

## 8. Logo i napis

| Parametr | Wartość |
|---|---|
| Napis | „nexus mail”: małe litery, jedna spacja; w plikach jako krzywe |
| Krój | Figtree; *nexus* Bold 700, *mail* Medium 500 |
| Barwy napisu | tło jasne: *nexus* `#1D1B22`, *mail* `#787B87`; tło ciemne: *nexus* `#F9FAFE`, *mail* `#9A9EA9` |
| Odstęp od kafla | 22 j. (przy kaflu 84 j.); wysokość x napisu 36 j. |
| Kolejność | znak, napis; wag i barw części napisu nie zamienia się |
| Typografia interfejsu | Figtree (nagłówki), zapas Inter i system-ui; kod Cascadia Code |

---

## 9. Zakazy

1. Znaku nie rozciąga się, nie ściska, nie pochyla i nie obraca.
2. Nie zmienia się barw gradientu, kolejności ani proporcji elementów znaku.
3. Nie dodaje się cieni, obrysów, poświat ani efektów.
4. Punktu nie usuwa się i nie przesuwa.
5. Znaku nie kładzie się na tle w barwie własnego gradientu (stosuje się wersję jednobarwną), na zdjęciu bez
   jednolitej podkładki ani na wzorze.
6. Napisu nie ustawia się w innym kroju i nie zmienia się jego wag ani barw.
7. Gradientu znaku nie używa się jako koloru interfejsu: w interfejsie obowiązuje jeden akcent (`accent.fill`).
8. Znaku Danaco Nexus ani Nexus One nie przenosi się na Nexus Mail i odwrotnie; rodzinę łączy gramatyka,
   nie kopiowanie.
9. Znaku nie używa się poniżej rozmiarów minimalnych z rozdziału „Rozmiary minimalne”.

Przykłady: [Zakazane użycia](../../../../design/brand/nexus-mail/brand-book/07-prohibitions.png).

---

## 10. Zastosowania w produkcie

| Miejsce | Komponent i rozmiar |
|---|---|
| nagłówek webmaila, Account Center, panel administratora | `Logo` z `variant="horizontal"`, 32 px; na wąskim ekranie `variant="signet"` |
| ekran logowania i wylogowania | `Logo` poziome 48 px nad formularzem |
| ekran startowy (mobile, desktop) | pliki z `splash/` i `expo/` |
| favicon i karta przeglądarki | `web/favicon.svg` i `favicon-dark.svg` wybierane przez `prefers-color-scheme` |
| stopka wiadomości | `email/signature-mark@*.png` lub `signature-logo@*.png` |
| BIMI | `bimi/bimi.svg`, certyfikat VMC jest zasobem zewnętrznym |
| sklepy | `store/app-store-1024.png`, `store/play-store-icon-512.png`, grafiki funkcji |

Account Center i panel administratora pobierają znak i ikony karty poleceniem `pnpm sync-brand`
(`packages/nexus-mail-brand/scripts/sync-web.mjs`); zmiana znaku nie zmienia kodu aplikacji.

---

## 11. Zakres wdrożenia w aplikacjach

| Aplikacja | Pliki z kompletu | Kto wdraża |
|---|---|---|
| webmail (`apps/web`) | `web/` (ikony, manifest, obraz OG), `svg/logo-mark.json`, `email/` przez `pnpm sync-brand`; akcent z tokenów | zespół klientów Nexus Mail; wdrożone: logo 32 px w nagłówku (znak na wąskim ekranie), 48 px na ekranach powitalnym i logowania, karta przeglądarki, ikona przypięta w Safari, obraz podglądu odnośnika, strona bez połączenia |
| desktop (`apps/desktop`) | `desktop/` (ICO, ICNS, PNG, kafle Windows), `svg/logo-mark.json` przez `pnpm run icons` | zespół klientów Nexus Mail; wdrożone: ikony pakietów, ekran startowy ze znakiem, logo na ekranie logowania, dział „O aplikacji” w ustawieniach |
| mobile (`apps/mobile`) | `expo/`, `ios/AppIcon.appiconset` (trzy warianty), `android/` (warstwy ikony), `store/` przez `pnpm run brand`; stała `ACCENT` w `app.config.ts` ma wartość `#0B7378` | zespół klientów Nexus Mail; wdrożone: ikona, ikona adaptacyjna z osobnymi warstwami, ikona iOS jasna, ciemna i jednobarwna, ekran startowy, logo 48 px na ekranie logowania, ikona powiadomień |
| stopka wiadomości | `email/signature-mark@*.png` | zespół klientów Nexus Mail; wdrożone: przycisk „Wstaw stopkę Nexus Mail” w podpisie tożsamości i w szablonie webmaila |
| BIMI, sklepy | `bimi/`, `store/` | właściciel: publikacja BIMI i grafik sklepów wymaga certyfikatu VMC oraz kont sklepów; grafiki sklepów kopiuje `pnpm run brand` do metadanych fastlane |
| Account Center, panel administratora | `web/favicon*`, `web/apple-touch-icon.png`, `svg/logo-mark.json` przez `pnpm sync-brand`; akcent z tokenów | praca nad panelami; pliki pobiera `pnpm sync-brand` |

---

## 12. Plansze księgi i portfolio

| Plansza | Treść |
|---|---|
| [Okładka](../../../../design/brand/nexus-mail/brand-book/01-cover.png) | znak i tytuł |
| [Idea i rodzina Nexus](../../../../design/brand/nexus-mail/brand-book/02-idea-and-family.png) | idea, porównanie trzech znaków |
| [Konstrukcja i siatka](../../../../design/brand/nexus-mail/brand-book/03-construction.png) | wymiary znaku |
| [Pole ochronne i rozmiary minimalne](../../../../design/brand/nexus-mail/brand-book/04-field-protective.png) | pole ochronne, rozmiary |
| [Wersje barwne](../../../../design/brand/nexus-mail/brand-book/05-versions-color.png) | cztery wersje, gradient, tła |
| [Logo i napis](../../../../design/brand/nexus-mail/brand-book/06-logo.png) | układ poziomy i pionowy |
| [Zakazane użycia](../../../../design/brand/nexus-mail/brand-book/07-prohibitions.png) | osiem błędów |
| [Barwy i typografia interfejsu](../../../../design/brand/nexus-mail/brand-book/08-colors-and-typography.png) | skala akcentu, motywy, krój |

Całość w jednym pliku: `docs/architecture/nexus/marka/brand-book/brand-book.pdf`. Portfolio (makiety użycia):
`docs/architecture/nexus/marka/portfolio/` (przegląd, ikona na pulpicie i telefonie, ekran logowania, wiadomość e-mail,
strona produktu, sklepy, materiały firmowe). Plansze powstają poleceniami
`python3 packages/nexus-mail-brand/scripts/build-book.py <katalog>` i `build-portfolio.py <katalog>`.

---

## 13. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Znak ma kontrast co najmniej 3:1 z powierzchnią, na której stoi | pomiar kontrastu znaku względem tła w każdym motywie |
| Kierunek `dispatch-depth` jest jedynym zatwierdzonym i aktywnym | `directions/active.txt` i pole `status` w `directions/*.json` |
| Komplet zasobów jest zbudowany i zgodny z definicją | `pnpm --filter @nexus-mail/brand build` i porównanie z `packages/nexus-mail-brand/assets/dispatch-depth/index.json` |
| Akcent interfejsu spełnia WCAG 2.2 AA w czterech motywach | `pnpm test` w korzeniu `aplikacja` (plik `themes.test.ts`) |
| Account Center i panel administratora pokazują nowy znak | `pnpm sync-brand` i obejrzenie nagłówka oraz karty przeglądarki |

---

*Koniec dokumentu. Księga znaku — Specyfikacja docelowa, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
