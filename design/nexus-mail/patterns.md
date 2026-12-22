# Nexus Mail — Wzorce

## Spis treści

1. [Przeznaczenie wzorców](#1-przeznaczenie-wzorców)
2. [Formularze](#2-formularze)
3. [Lista i czytnik](#3-lista-i-czytnik)
4. [Pisanie wiadomości](#4-pisanie-wiadomości)
5. [Stany puste, ładowania i błędu](#5-stany-puste-ładowania-i-błędu)
6. [Okna i powiadomienia](#6-okna-i-powiadomienia)
7. [Responsywność](#7-responsywność)
8. [Dwa języki](#8-dwa-języki)

---

## 1. Przeznaczenie wzorców

Wzorce składają komponenty w całe ekrany. Wskazują, co robi komponent, a co aplikacja; zasady
obowiązują w każdym kliencie.

---

## 2. Formularze

- Każde pole ma widoczną etykietę (`Input`, `Select`, `Textarea`); tekst zastępczy nie jest
  etykietą.
- Błąd pokazuje się pod polem, mówi co się stało i co zrobić („Podaj pełny adres, na przykład
  anna@firma.pl.”), bez żargonu i bez kodów.
- Walidacja następuje po opuszczeniu pola i przy wysłaniu; podczas pisania tylko usuwa błąd, nie
  dodaje go.
- Pole wymagane oznacza gwiazdka dla wzroku i atrybut `required` dla technologii asystujących.
- Główne działanie formularza to jeden przycisk `primary`; pozostałe są `secondary` lub `ghost`.
  Przycisk w trakcie wysyłania ma stan `loading` i nie traci fokusu.

---

## 3. Lista i czytnik

- Lista wiadomości (`MessageList`) jest wirtualizowana; wybór i otwarcie to oddzielne czynności
  (kliknięcie otwiera, Ctrl i Shift zaznaczają).
- Czytnik (`Reader`) ma jeden nagłówek tematu (`h2`), pasek działań w `actions` i baner `notice` dla
  zablokowanych obrazów; treść przychodzi z aplikacji oczyszczona.
- Załączniki to przyciski z nazwą i rozmiarem; rozmiar formatuje `formatBytes` z pakietu i18n.

---

## 4. Pisanie wiadomości

- `Editor` daje układ: pola nagłówka (`EditorRow`), pasek formatowania (`Toolbar`), powierzchnię
  edycji, przyciski i stan zapisu.
- Stan zapisu („Zapisano szkic o 09:12”) jest ogłaszany bez przerywania czytnika ekranu i nie jest
  powtarzany, gdy się nie zmienił.
- Odbiorców wybiera `ContactPicker`; adres spoza książki wymaga poprawnej postaci i jest
  zatwierdzany klawiszem Enter, przecinkiem lub średnikiem.
- Wysyłka skrótem Ctrl lub Cmd z Enter jest zawsze równa przyciskowi „Wyślij”.

---

## 5. Stany puste, ładowania i błędu

| Stan | Komponent | Zasada |
|---|---|---|
| ładowanie listy | `SkeletonList` z nazwą | jedno ogłoszenie dla całej listy, bez migania; po 400 ms bez odpowiedzi |
| ładowanie przycisku | `Button loading` | spinner zamiast ikony, szerokość bez zmian |
| pusta lista | `EmptyState` | tytuł mówi co jest puste, opis co dalej, przycisk następnego kroku |
| błąd żądania | komunikat tekstowy z przyciskiem „Spróbuj ponownie” | bez kodów i śladów stosu; asystent pokazuje to w `AssistantPanel error` |
| brak sieci | baner lub `Toast` | opis skutku (zmiany zostaną wysłane po odzyskaniu połączenia), nie sam fakt |

---

## 6. Okna i powiadomienia

- Okno nakładkowe (`Dialog`) służy tylko do decyzji, której nie da się podjąć w miejscu; sprawy
  poboczne trafiają do `Sheet`.
- Operacje odwracalne kończy `Toast` z akcją „Cofnij”. Operacje nieodwracalne wymagają okna
  potwierdzenia z nazwą działania na przycisku („Usuń folder”, nie „OK”); w aplikacjach web służy do
  tego `ConfirmAction` (okno `Dialog` z nazwanym celem, opisem skutku i zwrotem fokusu na przycisk
  wywołujący). Lokalnych potwierdzeń w miejscu nie robi się.
- Powiadomienia nie zasłaniają pól formularza i znikają po 6 s (z akcją i błędy po 10 s), ale
  zatrzymują się przy wskazaniu kursorem i przy fokusie.
- Jednocześnie widoczne są co najwyżej cztery powiadomienia; starsze są usuwane.

---

## 7. Responsywność

- Rozmiar tekstu pola na telefonie wynosi co najmniej 16 px (iOS powiększa strony przy mniejszym).
- Od 40 rem w dół: jedna kolumna, arkusze od dołu, ukryte godziny w komórkach kalendarza.
- Obrazy i osadzenia mają `max-width: 100%`; tabele przewijają się w swoim pojemniku.

---

## 8. Dwa języki

Wszystkie teksty pochodzą z `@nexus-mail/i18n`; komponenty przyjmują etykiety jako parametry.
Liczby, daty i wielkości plików są formatowane dla języka użytkownika, a liczebniki odmieniane
według reguł języka (`1 wiadomość`, `2 wiadomości`, `5 wiadomości`, `22 wiadomości`).

---


*Koniec dokumentu. Wzorce — Specyfikacja docelowa, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
