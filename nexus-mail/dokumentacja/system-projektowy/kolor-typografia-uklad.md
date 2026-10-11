# Kolor, typografia i układ

Wszystkie wartości pochodzą z tokenów (`aplikacja/packages/design-system/tokens`); kod komponentów nie zawiera kolorów, odstępów ani czasów wpisanych wprost; jedyny wyjątek to biały tekst awatara (`avatar.css`) na kolorach z `AVATAR_COLORS`, każdym sprawdzonym względem bieli (4,5:1).
Nazwy zmiennych CSS: `--nm-` plus ścieżka tokenu (`theme.bg.surface` to `--nm-theme-bg-surface`).

## Role semantyczne

| Grupa | Role | Zastosowanie |
|---|---|---|
| tła | `bg.canvas`, `surface`, `raised`, `subtle`, `selected`, `hover` | tło strony, panel, okno i karta, pola i paski, zaznaczenie, najechanie |
| tła stanów | `bg.dangerSubtle`, `successSubtle`, `warningSubtle` | plakietki, powiadomienia, błędy asystenta, uwagi czytnika |
| zasłona | `bg.scrim` | tło okien modalnych |
| tekst | `text.primary`, `secondary`, `tertiary`, `accent`, `danger`, `success`, `warning` | treść, opisy, tekst pomocniczy, odnośniki i akcenty, stany |
| akcent | `accent.fill`, `fillHover`, `onFill` | przycisk główny, dzień dzisiejszy, zaznaczone pola; jeden akcent w interfejsie |
| obramowania | `border.default`, `strong`, `focus` | podziały, pola formularzy, pierścień fokusu |

Reguła: kolor nigdy nie niesie znaczenia sam. Stan zawsze ma też tekst (plakietka „Odrzucono”, komunikat „Po terminie: 8 paź”) albo ikonę z nazwą.

## Motywy

| Motyw | Tło strony | Tło panelu | Tekst główny | Akcent |
|---|---|---|---|---|
| Light | `#F9FAFE` | `#FFFFFF` | `#191B25` | `#6A45F5` |
| Dark | `#0D0F17` | `#191B25` | `#F9FAFE` | `#9377FF` |
| AMOLED | `#000000` | `#000000` | `#F9FAFE` | `#9377FF` |
| Midnight | `#0B1230` | `#111A40` | `#E8ECFF` | `#9377FF` |

## Typografia

Krój `Figtree` z zapasem `Inter`, `system-ui`; kod `Cascadia Code`, `ui-monospace`. Wagi: 400, 500, 600, 700.

| Rola | Token | Rozmiar | Użycie |
|---|---|---|---|
| pomocniczy | `font.size.xs` | 12 px | daty, liczniki, plakietki |
| mały | `sm` | 13 px | opisy pól, podpowiedzi, błędy |
| treść | `md` | 14 px | lista wiadomości, formularze, przyciski |
| duży | `lg` | 16 px | treść czytnika, pola na telefonie |
| nagłówek sekcji | `xl` | 20 px | tytuł okna, stanu pustego |
| nagłówek widoku | `2xl` | 24 px | temat wiadomości |
| ekran tytułowy | `3xl` | 32 px | logowanie, rejestracja |

Interlinia: 1,25 w nagłówkach, 1,4 do 1,6 w treści. Tekst błędu i podpowiedzi ma co najmniej 13 px; długi tekst nie przekracza 70 znaków w wierszu.

## Odstępy, promienie, rozmiary

| Skala | Wartości |
|---|---|
| odstępy `space.*` | 4, 8, 12, 16, 20, 24, 32, 40, 48 px (kroki 1, 2, 3, 4, 5, 6, 8, 10, 12) |
| promienie `radius.*` | 4 (pola drobne), 8 (przyciski i pola), 12 (karty i okna), 20 (arkusze), pełny (plakietki, awatary) |
| kontrolki `size.control.*` | 24 (najmniejszy cel dotyku w web), 28, 36 (domyślna wysokość), 44 (cel dotyku telefonu) |
| warstwy `layer.*` | 1000 lista podpowiedzi, 1100 okno, 1200 powiadomienia |

## Siatka i układ

- Baza siatki: 4 px. Odstępy między elementami to wielokrotności 4; odstęp wewnątrz kart 16 do 24.
- Układ webmaila (trzy panele: foldery, lista, czytnik) należy do aplikacji. Komponenty zmieniają się od progu 40 rem: pola formularza edytora układają się jedno pod drugim,
  czytnik i edytor zmniejszają marginesy do 16 px, boczny arkusz zajmuje całą szerokość, a kalendarz ukrywa godziny wydarzeń. Na telefonie okna warto wyświetlać jako `Sheet` od dołu.
- Zasada dla aplikacji: marginesy boczne treści 16 px na telefonie, 24 px od 40 rem, nigdy mniej niż 16 px.
- Tabele i bloki kodu mogą być szersze; przewijają się w swoim pojemniku, strona nie przewija się poziomo.

## Ruch

| Token | Czas | Zastosowanie |
|---|---|---|
| `motion.duration.instant` | 80 ms | zarezerwowany dla krótkich zmian przezroczystości; zmiana koloru przy najechaniu następuje od razu, bez przejścia |
| `fast` | 150 ms | przyciski, pola, przełączniki |
| `normal` | 240 ms | okna, powiadomienia, panele |
| `slow` | 360 ms | pulsowanie szkieletu |

Krzywe: `standard` (zmiany stanu), `enter` (wejście), `exit` (wyjście), `emphasized` (okna i powiadomienia). Animuje się wyłącznie `transform` i `opacity`; żadna reguła `transition` ani `animation` nie dotyka koloru, obramowania ani widoczności (kursor odpowiedzi asystenta mruga przez `opacity`).
Przy `prefers-reduced-motion: reduce` czasy z tokenów są zerem, a obracanie przycisku ładowania, pulsowanie szkieletu i kursor odpowiedzi asystenta są wyłączone.
