<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/design-system/color-typography-layout.md -->
<!-- Responsibility:   Documents color-typography-layout.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Kolor, typografia i układ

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
| **Tytuł** | Kolor, typografia i układ |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper komponentów i aplikacji web oraz React Native, projektant interfejsu |
| **Przeznaczenie** | Podaje role semantyczne kolorów, motywy, skalę typografii, odstępów, promieni, rozmiarów i ruchu, z których deweloper buduje interfejs bez wartości wpisanych na sztywno. |
| **Zakres** | role semantyczne, cztery motywy, typografia, odstępy, promienie, rozmiary kontrolek, warstwy, siatka i układ, ruch |
| **Poza zakresem** | pełny wykaz prymitywów (`packages/nexus-mail-design-system/tokens/primitives.tokens.json`), zachowanie komponentów ([Katalog komponentów](components.md)), wymagania dostępności ([Dostępność](accessibility.md)) |
| **Dokument nadrzędny** | [Księga systemu projektowego](README.md) |
| **Dokumenty powiązane** | [Katalog komponentów](components.md) · [Wzorce](patterns.md) · [Dostępność](accessibility.md) |
| **Źródła normatywne** | `packages/nexus-mail-design-system/tokens/primitives.tokens.json` · `packages/nexus-mail-design-system/tokens/themes/` · `packages/nexus-mail-design-system/src/web/avatar.css` |
| **Zasada nadrzędna** | Gdy wartość w tym dokumencie różni się od tokenu, obowiązuje token. |

## Spis treści

1. [Zasada wartości z tokenów](#1-zasada-wartości-z-tokenów)
2. [Role semantyczne](#2-role-semantyczne)
3. [Motywy](#3-motywy)
4. [Typografia](#4-typografia)
5. [Odstępy, promienie, rozmiary](#5-odstępy-promienie-rozmiary)
6. [Siatka i układ](#6-siatka-i-układ)
7. [Ruch](#7-ruch)
8. [Kryteria odbioru](#8-kryteria-odbioru)

---

## 1. Zasada wartości z tokenów

Wszystkie wartości pochodzą z tokenów (`packages/nexus-mail-design-system/tokens`). Kod komponentów
nie zawiera kolorów, odstępów ani czasów wpisanych wprost. Jedyny wyjątek to biały tekst awatara
(`avatar.css`) na kolorach z `AVATAR_COLORS`, każdym sprawdzonym względem bieli (4,5:1).

Nazwy zmiennych CSS: `--nm-` plus ścieżka tokenu (`theme.bg.surface` to `--nm-theme-bg-surface`).

---

## 2. Role semantyczne

| Grupa | Role | Zastosowanie |
|---|---|---|
| tła | `bg.canvas`, `surface`, `raised`, `subtle`, `selected`, `hover` | tło strony, panel, okno i karta, pola i paski, zaznaczenie, wskazanie kursorem |
| tła stanów | `bg.dangerSubtle`, `successSubtle`, `warningSubtle` | plakietki, powiadomienia, błędy asystenta, uwagi czytnika |
| zasłona | `bg.scrim` | tło okien nakładkowych |
| tekst | `text.primary`, `secondary`, `tertiary`, `accent`, `danger`, `success`, `warning` | treść, opisy, tekst pomocniczy, odnośniki i akcenty, stany |
| akcent | `accent.fill`, `fillHover`, `onFill` | przycisk główny, dzień dzisiejszy, zaznaczone pola; jeden akcent w interfejsie |
| obramowania | `border.default`, `strong`, `focus` | podziały, pola formularzy, pierścień fokusu |

Reguła: kolor nigdy nie niesie znaczenia sam. Stan zawsze ma też tekst (plakietka „Odrzucono”,
komunikat „Po terminie: 8 paź”) albo ikonę z nazwą.

---

## 3. Motywy

| Motyw | Tło strony | Tło panelu | Tekst główny | Akcent |
|---|---|---|---|---|
| Light | `#F9FAFE` | `#FFFFFF` | `#191B25` | `#0B7378` |
| Dark | `#0D0F17` | `#191B25` | `#F9FAFE` | `#2FB0AB` |
| AMOLED | `#000000` | `#000000` | `#F9FAFE` | `#2FB0AB` |
| Midnight | `#0B1230` | `#111A40` | `#E8ECFF` | `#2FB0AB` |

Akcent pochodzi ze skali `teal`, wyprowadzonej z gradientu Głębia znaku Nexus Mail (zatwierdzony 12.10.2026);
skalę i kontrasty opisuje [Księga znaku](brand-book.md), rozdział „Barwy”.

---

## 4. Typografia

Krój `Figtree` z zapasem `Inter`, `system-ui`; kod `Cascadia Code`, `ui-monospace`. Wagi: 400, 500,
600, 700.

| Rola | Token | Rozmiar | Użycie |
|---|---|---|---|
| pomocniczy | `font.size.xs` | 12 px | daty, liczniki, plakietki |
| mały | `sm` | 13 px | opisy pól, podpowiedzi, błędy |
| treść | `md` | 14 px | lista wiadomości, formularze, przyciski |
| duży | `lg` | 16 px | treść czytnika, pola na telefonie |
| nagłówek sekcji | `xl` | 20 px | tytuł okna, stanu pustego |
| nagłówek widoku | `2xl` | 24 px | temat wiadomości |
| ekran tytułowy | `3xl` | 32 px | logowanie, rejestracja |

Interlinia: 1,25 w nagłówkach, od 1,4 do 1,6 w treści. Tekst błędu i podpowiedzi ma co najmniej
13 px; długi tekst nie przekracza 70 znaków w wierszu.

---

## 5. Odstępy, promienie, rozmiary

| Skala | Wartości |
|---|---|
| odstępy `space.*` | 4, 8, 12, 16, 20, 24, 32, 40, 48 px (kroki 1, 2, 3, 4, 5, 6, 8, 10, 12) |
| promienie `radius.*` | 4 (pola drobne), 8 (przyciski i pola), 12 (karty i okna), 20 (arkusze), pełny (plakietki, awatary) |
| kontrolki `size.control.*` | 24 (najmniejszy cel dotyku w web), 28, 36 (domyślna wysokość), 44 (cel dotyku telefonu) |
| warstwy `layer.*` | 1000 lista podpowiedzi, 1100 okno, 1200 powiadomienia |

---

## 6. Siatka i układ

| Zasada | Wymóg |
|---|---|
| Baza siatki | 4 px; odstępy między elementami to wielokrotności 4; odstęp wewnątrz kart od 16 do 24 px |
| Układ webmaila | trzy panele (foldery, lista, czytnik) należą do aplikacji |
| Zmiana od progu 40 rem | pola formularza edytora układają się jedno pod drugim, czytnik i edytor zmniejszają marginesy do 16 px, boczny arkusz zajmuje całą szerokość, kalendarz ukrywa godziny wydarzeń |
| Telefon | okna wyświetla się jako `Sheet` od dołu |
| Marginesy boczne treści (aplikacje) | 16 px na telefonie, 24 px od 40 rem, nigdy mniej niż 16 px |
| Tabele i bloki kodu | szersze od kolumny przewijają się w swoim pojemniku; strona nie przewija się poziomo |

---

## 7. Ruch

| Token | Czas | Zastosowanie |
|---|---|---|
| `motion.duration.instant` | 80 ms | zarezerwowany dla krótkich zmian przezroczystości; zmiana koloru przy wskazaniu kursorem następuje od razu, bez przejścia |
| `fast` | 150 ms | przyciski, pola, przełączniki |
| `normal` | 240 ms | okna, powiadomienia, panele |
| `slow` | 360 ms | pulsowanie szkieletu |

Krzywe: `standard` (zmiany stanu), `enter` (wejście), `exit` (wyjście), `emphasized` (okna
i powiadomienia). Animuje się wyłącznie `transform` i `opacity`; żadna reguła `transition` ani
`animation` nie dotyka koloru, obramowania ani widoczności (kursor odpowiedzi asystenta mruga przez
`opacity`).

Przy `prefers-reduced-motion: reduce` czasy z tokenów są zerem, a obracanie przycisku ładowania,
pulsowanie szkieletu i kursor odpowiedzi asystenta są wyłączone.

---

## 8. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy motyw definiuje te same role, a kontrast ról spełnia WCAG 2.2 AA | `pnpm test` w korzeniu `aplikacja` (plik `themes.test.ts`) |
| Kod komponentów nie zawiera kolorów wpisanych wprost poza `avatar.css` | wyszukanie wartości `#` w `packages/nexus-mail-design-system/src/**/*.css` |
| Żadna reguła `transition` ani `animation` nie dotyka koloru, obramowania ani widoczności | przegląd plików `*.css` w `src/web` |

---

*Koniec dokumentu. Kolor, typografia i układ — Stan wdrożenia, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
