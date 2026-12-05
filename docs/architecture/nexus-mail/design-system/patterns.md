<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/design-system/patterns.md -->
<!-- Responsibility:   Documents patterns.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Wzorce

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
| **Tytuł** | Wzorce |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper klientów web, desktop i mobile, projektant interfejsu |
| **Przeznaczenie** | Rozstrzyga zasady składania komponentów w ekrany (formularze, lista i czytnik, pisanie, stany puste, okna, responsywność, języki), według których deweloper buduje widoki każdego klienta. |
| **Zakres** | formularze, lista i czytnik, pisanie wiadomości, stany puste, ładowania i błędu, okna i powiadomienia, responsywność, dwa języki |
| **Poza zakresem** | opis pojedynczych komponentów ([Katalog komponentów](components.md)), wartości tokenów ([Kolor, typografia i układ](color-typography-layout.md)), wymagania dostępności ([Dostępność](accessibility.md)) |
| **Dokument nadrzędny** | [Księga systemu projektowego](README.md) |
| **Dokumenty powiązane** | [Katalog komponentów](components.md) · [Kolor, typografia i układ](color-typography-layout.md) · [Dostępność](accessibility.md) · [Pakiet i18n](../../../../packages/nexus-mail-i18n/README.md) |
| **Źródła normatywne** | `aplikacja/packages/design-system/src/web/` · `aplikacja/packages/i18n/` |
| **Zasada nadrzędna** | Wzorzec określa, co robi komponent, a co aplikacja; w razie sporu o podział odpowiedzialności rozstrzyga ten dokument. |

## Spis treści

1. [Przeznaczenie wzorców](#1-przeznaczenie-wzorców)
2. [Formularze](#2-formularze)
3. [Lista i czytnik](#3-lista-i-czytnik)
4. [Pisanie wiadomości](#4-pisanie-wiadomości)
5. [Stany puste, ładowania i błędu](#5-stany-puste-ładowania-i-błędu)
6. [Okna i powiadomienia](#6-okna-i-powiadomienia)
7. [Responsywność](#7-responsywność)
8. [Dwa języki](#8-dwa-języki)
9. [Kryteria odbioru](#9-kryteria-odbioru)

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

## 9. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każde pole formularza ma widoczną etykietę i komunikat błędu powiązany z polem | przegląd formularzy w `aplikacja/apps/account-center/src` i `aplikacja/apps/admin/src` |
| Operacja nieodwracalna wymaga okna `ConfirmAction` z nazwą działania na przycisku | przegląd użyć operacji nieodwracalnych w panelach |
| Pole tekstowe na telefonie ma co najmniej 16 px | pomiar rozmiaru tekstu pól w szerokości 375 px |
| Wszystkie teksty ekranu pochodzą z `@nexus-mail/i18n` | wyszukanie tekstów wpisanych na stałe w komponentach |

---

*Koniec dokumentu. Wzorce — Specyfikacja docelowa, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
