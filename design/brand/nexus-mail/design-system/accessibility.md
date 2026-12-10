<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/design-system/accessibility.md -->
<!-- Responsibility:   Documents accessibility.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Dostępność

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
| **Tytuł** | Dostępność |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper komponentów web i React Native, projektant interfejsu, osoba przeprowadzająca przegląd dostępności |
| **Przeznaczenie** | Podaje wymagania WCAG 2.2 poziomu AA, sposób ich spełnienia w komponentach i wyniki pomiaru, na podstawie których deweloper ocenia zgodność nowego komponentu. |
| **Zakres** | kryteria WCAG 2.2 AA spełniane przez system projektowy, pomiar strony ze wszystkimi komponentami z 2026-10-11, zakres nieobjęty pomiarem |
| **Poza zakresem** | wartości kontrastu poszczególnych ról ([Kolor, typografia i układ](color-typography-layout.md)), opis klawiatury i ARIA komponentów ([Katalog komponentów](components.md)), testy aplikacji (`docs/architecture/nexus/testy-e2e.md`) |
| **Dokument nadrzędny** | [Księga systemu projektowego](README.md) |
| **Dokumenty powiązane** | [Katalog komponentów](components.md) · [Kolor, typografia i układ](color-typography-layout.md) · [Wzorce](patterns.md) · [Ikonografia](iconography.md) |
| **Źródła normatywne** | `packages/nexus-mail-design-system/src/themes.test.ts` · `packages/nexus-mail-design-system/src/web/` · pomiar arkuszem podglądu studia z 2026-10-11 |
| **Zasada nadrzędna** | Gdy wynik pomiaru i opis realizacji różnią się, obowiązuje wynik pomiaru. |

## Spis treści

1. [Cel i wymagania](#1-cel-i-wymagania)
2. [Pomiar](#2-pomiar)
3. [Zakres nieobjęty pomiarem](#3-zakres-nieobjęty-pomiarem)
4. [Kryteria odbioru](#4-kryteria-odbioru)

---

## 1. Cel i wymagania

Cel: zgodność z WCAG 2.2 poziomu AA dla wszystkich komponentów i motywów. Tabela podaje wymagania
i sposób ich spełnienia w komponentach.

| Kryterium | Realizacja |
|---|---|
| 1.1.1 Treść nietekstowa | ikony dekoracyjne mają `aria-hidden`; ikona samodzielna ma nazwę (`IconButton label`); `Logo` ma nazwę lub jest ukryte, gdy obok stoi tekst |
| 1.3.1 Informacje i relacje | etykiety powiązane z polami, listy jako listy, siatka kalendarza jako `grid`, nagłówki jako nagłówki |
| 1.3.5 Cel pola | aplikacja ustawia `autocomplete` w polach konta; komponenty przekazują atrybuty do elementu |
| 1.4.1 Użycie koloru | każdy stan ma tekst: plakietki, błędy, „Po terminie: …”, stan zapisu |
| 1.4.3 Kontrast tekstu | 4,5:1 dla każdej roli tekstu na każdym tle, w tym tła stanów, we wszystkich czterech motywach (test `themes.test.ts`) |
| 1.4.11 Kontrast elementów | 3:1 dla obramowań, fokusu i wypełnienia akcentu (ten sam test) |
| 1.4.4 i 1.4.10 Powiększenie i zawijanie | rozmiary w `px` z tokenów, ale układ zawija się od 40 rem; pola nie mają stałych szerokości większych od ekranu |
| 1.4.13 Treść po wskazaniu kursorem | powiadomienia zatrzymują się przy wskazaniu kursorem i przy fokusie; podpowiedzi kontaktów zamykają się klawiszem Escape |
| 2.1.1 i 2.1.2 Klawiatura | wszystkie funkcje dostępne klawiaturą, bez pułapek; `Dialog` ma celową pętlę fokusu z wyjściem klawiszem Escape |
| 2.4.3 i 2.4.7 Kolejność i widoczność fokusu | pierścień 2 px w `border.focus` (3:1 względem każdego tła), kolejność zgodna z układem, fokus wraca po zamknięciu okna |
| 2.5.8 Rozmiar celu | co najmniej 24 px w web; React Native 44 px |
| 3.3.1 i 3.3.3 Błędy | komunikat tekstowy przy polu, powiązany z nim, z podpowiedzią poprawy |
| 4.1.2 Nazwa, rola, wartość | elementy natywne, gdy element natywny istnieje; role ARIA tylko dla wzorców bez elementu natywnego (combobox, grid, tablist, toolbar) |
| 4.1.3 Komunikaty stanu | `role="status"` i `role="alert"` w powiadomieniach, stanie zapisu, liczbie podpowiedzi i błędach asystenta |
| Ruch | `prefers-reduced-motion` zeruje czasy z tokenów i wyłącza ruch ciągły; w React Native nie ma animacji |

---

## 2. Pomiar

Pomiar arkuszem podglądu studia, 2026-10-11. Strona z wszystkimi komponentami w czterech motywach
została zmierzona w szerokościach 375, 768 i 1280 px (jasny i ciemny układ strony).

| Wynik | Wartość |
|---|---|
| błędy blokujące po poprawkach | 0 (pozostało tylko „brak nagłówka h1”, bo strona pomiarowa nie jest stroną aplikacji) |
| przepełnienia poziome | 0 |
| najsłabszy kontrast WCAG | 4,95:1 |
| ostrzeżenia APCA | 15; dotyczą tekstu 12 do 14 px o ciężarze 500 do 700 w kolorze roli akcentu i stanów (Lc 69 do 74 przy sugerowanych 75), bez znaczenia dla zgodności z WCAG 2.2 AA |

Pierwszy pomiar wykrył cele dotyku poniżej 24 px (pole wyboru zadania 20 px, przycisk usunięcia
plakietki 18 px, przyciski wydarzeń w kalendarzu 18 px) i trzy nagłówki `h1` w czytniku. Poprawka:
`size.control.xs` ma 24 px, a nagłówek tematu w czytniku jest nagłówkiem `h2`.

---

## 3. Zakres nieobjęty pomiarem

| Obszar | Stan | Konsekwencja |
|---|---|---|
| Czytnik ekranu (NVDA, VoiceOver, TalkBack) | [BRAK] — nie był uruchamiany | zachowanie wzorców (combobox, grid, dialog) opiera się na specyfikacji WAI-ARIA Authoring Practices i na testach napisanych w repozytorium |
| Pełna ścieżka klawiatury i czytnika w aplikacjach | [BRAK] — nie została przejęta po integracji z komponentami | przejście jest warunkiem zakończenia integracji aplikacji z komponentami |

---

## 4. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Kontrast tekstu i elementów jest zgodny z rozdziałem „Cel i wymagania” we wszystkich czterech motywach | `pnpm test` w korzeniu `aplikacja` (plik `themes.test.ts`) |
| Cele dotyku mają co najmniej 24 px w web i 44 px w React Native | przegląd tokenu `size.control.xs` i wymiarów komponentów native |
| Strona pomiarowa nie ma błędów blokujących ani przepełnień poziomych | powtórzenie pomiaru z rozdziału „Pomiar” w szerokościach 375, 768 i 1280 px |
| Czytnik ekranu został uruchomiony na wzorcach combobox, grid i dialog | przejście ścieżki z rozdziału „Zakres nieobjęty pomiarem” i zapis wyniku w tym dokumencie |

---

*Koniec dokumentu. Dostępność — Stan wdrożenia, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
