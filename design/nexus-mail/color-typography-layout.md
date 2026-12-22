# Nexus Mail — Kolor, typografia i układ

## Spis treści

1. [Zasada wartości z tokenów](#1-zasada-wartości-z-tokenów)
2. [Role semantyczne](#2-role-semantyczne)
3. [Motywy](#3-motywy)
4. [Typografia](#4-typografia)
5. [Odstępy, promienie, rozmiary](#5-odstępy-promienie-rozmiary)
6. [Siatka i układ](#6-siatka-i-układ)
7. [Ruch](#7-ruch)

---

## 1. Zasada wartości z tokenów

Wszystkie wartości pochodzą z tokenów. Kod komponentów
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
skalę i kontrasty opisuje [Księga znaku](brand-book/brand-book.pdf), rozdział „Barwy”.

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


*Koniec dokumentu. Kolor, typografia i układ — Stan wdrożenia, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
