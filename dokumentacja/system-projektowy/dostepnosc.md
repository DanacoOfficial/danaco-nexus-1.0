# Dostępność

Cel: WCAG 2.2 poziom AA dla wszystkich komponentów i motywów. Poniżej wymagania, sposób ich spełnienia w komponentach i wyniki pomiaru.

## Wymagania i realizacja

| Kryterium | Realizacja |
|---|---|
| 1.1.1 Treść nietekstowa | ikony dekoracyjne mają `aria-hidden`; ikona samodzielna ma nazwę (`IconButton label`); `Logo` ma nazwę lub jest ukryte, gdy obok stoi tekst |
| 1.3.1 Informacje i relacje | etykiety powiązane z polami, listy jako listy, siatka kalendarza jako `grid`, nagłówki jako nagłówki |
| 1.3.5 Cel pola | aplikacja ustawia `autocomplete` w polach konta; komponenty przekazują atrybuty do elementu |
| 1.4.1 Użycie koloru | każdy stan ma tekst: plakietki, błędy, „Po terminie: …”, stan zapisu |
| 1.4.3 Kontrast tekstu | 4,5:1 dla każdej roli tekstu na każdym tle, w tym tła stanów, we wszystkich czterech motywach (test `themes.test.ts`) |
| 1.4.11 Kontrast elementów | 3:1 dla obramowań, fokusu i wypełnienia akcentu (ten sam test) |
| 1.4.4 i 1.4.10 Powiększenie i zawijanie | rozmiary w `px` z tokenów, ale układ zawija się od 40 rem; pola nie mają stałych szerokości większych od ekranu |
| 1.4.13 Treść po najechaniu | powiadomienia zatrzymują się przy najechaniu i fokusie; podpowiedzi kontaktów zamykają się Escape |
| 2.1.1 i 2.1.2 Klawiatura | wszystkie funkcje dostępne klawiaturą, bez pułapek; `Dialog` ma celową pętlę fokusu z wyjściem klawiszem Escape |
| 2.4.3 i 2.4.7 Kolejność i widoczność fokusu | pierścień 2 px w `border.focus` (3:1 względem każdego tła), kolejność zgodna z układem, fokus wraca po zamknięciu okna |
| 2.5.8 Rozmiar celu | co najmniej 24 px w web; React Native 44 px |
| 3.3.1 i 3.3.3 Błędy | komunikat tekstowy przy polu, powiązany z nim, z podpowiedzią poprawy |
| 4.1.2 Nazwa, rola, wartość | natywne elementy, gdzie się da; role ARIA tylko dla wzorców bez odpowiednika (combobox, grid, tablist, toolbar) |
| 4.1.3 Komunikaty stanu | `role="status"` i `role="alert"` w powiadomieniach, stanie zapisu, liczbie podpowiedzi i błędach asystenta |
| Ruch | `prefers-reduced-motion` zeruje czasy z tokenów i wyłącza ruch ciągły; w React Native nie ma animacji |

## Pomiar (arkusz podglądu studia, 2026-10-11)

Strona z wszystkimi komponentami w czterech motywach została zmierzona w szerokościach 375, 768 i 1280 px (jasny i ciemny układ strony):

| Wynik | Wartość |
|---|---|
| błędy blokujące po poprawkach | 0 (pozostało tylko „brak nagłówka h1”, bo strona pomiarowa nie jest stroną aplikacji) |
| przepełnienia poziome | 0 |
| najsłabszy kontrast WCAG | 4,95:1 |
| ostrzeżenia APCA | 15; dotyczą tekstu 12 do 14 px o ciężarze 500 do 700 w kolorze roli akcentu i stanów (Lc 69 do 74 przy sugerowanych 75), bez znaczenia dla zgodności z WCAG 2.2 AA |

Pierwszy pomiar wykrył cele dotyku poniżej 24 px (pole wyboru zadania 20 px, przycisk usunięcia plakietki 18 px, przyciski wydarzeń w kalendarzu 18 px) i trzy nagłówki `h1` w czytniku;
poprawiono je: `size.control.xs` = 24 px, nagłówek tematu w czytniku to `h2`.

## Zakres nieobjęty pomiarem

Czytnik ekranu (NVDA, VoiceOver, TalkBack) nie był uruchamiany; zachowanie wzorców (combobox, grid, dialog) opiera się na specyfikacji WAI-ARIA Authoring Practices i na testach napisanych w repozytorium.
Pełną ścieżkę klawiatury i czytnika trzeba przejść w aplikacjach po ich integracji z komponentami.
