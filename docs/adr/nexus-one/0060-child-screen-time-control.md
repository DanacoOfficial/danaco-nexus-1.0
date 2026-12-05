<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0060-child-screen-time-control.md -->
<!-- Responsibility:   Documents 0060-child-screen-time-control.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Kontrola czasu u dziecka

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Kontrola czasu u dziecka |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w wariancie „okno godzin dostępu” (decyzja właściciela z 2026-10-12); kod i testy napisane, niezbudowane; Nexus wysyła pole `access_windows` od rewizji `0010` (zgodność z tą decyzją potwierdził zespół Nexusa punkt po punkcie) |
| **Odbiorcy** | deweloper · zespół Nexusa · zespół Nexus Home |
| **Przeznaczenie** | Ustala kontrolę czasu dziecka jako okno godzin dostępu w filtrze nawigacji przeglądarki i opisuje pole `access_windows` odpowiedzi `zasady-profilu`. |
| **Zakres** | rozważone opcje, format pola `access_windows`, zachowanie przeglądarki, strona blokady, strefa czasowa, wymagania wobec Nexusa i Nexus Home |
| **Poza zakresem** | filtr stron dziecka — [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md); dzienny limit czasu aktywności — poza zakresem wersji 1.0 |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Rodzaje profili](0028-profile-kinds-and-family-filter.md) · [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) · [Zasady profilu z konta Nexus jako zasady Chromium](0048-nexus-profile-policies.md) · [Wymagania produktu](../../architecture/nexus-one/architecture/prd.md) |
| **Źródła normatywne** | `przegladarka/browser/profiles/access_windows.cc` · `przegladarka/browser/profiles/profile_policy_provider.cc` · `przegladarka/browser/ui/access/nexus_access_window.cc` · `przegladarka/webui/src/pages/access-blocked/` · `przegladarka/patches/090-profiles.patch` |
| **Zasada nadrzędna** | Poza oknem godzin dostępu przeglądarka anuluje nawigacje; uszkodzone pole godzin nigdy nie zdejmuje ograniczenia. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Rozważone opcje](#2-rozważone-opcje)
3. [Decyzja (2026-10-12)](#3-decyzja-2026-10-12)
4. [Wymagania wobec innych zakresów](#4-wymagania-wobec-innych-zakresów)
5. [Konsekwencje](#5-konsekwencje)

---

## 1. Kontekst

Wymagania produktu wymieniają „kontrolę czasu” w potrzebach persony Rodzic, a w kodzie jej nie było. Sprawdzono, czy da się ją oprzeć
na zasadach Chromium (kod Chromium 154.0.8037.57):

- zasada `UsageTimeLimit` (limity dzienne, okna czasowe) ma `supported_on: chrome_os:69-`, więc nie dotyczy Linuksa, Windowsa ani macOS;
- katalog zasad Chromium nie ma innej zasady ograniczającej czas pracy przeglądarki na komputerze (dzienny limit, godziny działania);
- Family Link ma tę funkcję po stronie usług Google (Android i ChromeOS), niedostępnych dla przeglądarki bez usług Google
  ([Rodzaje profili](0028-profile-kinds-and-family-filter.md)).

---

## 2. Rozważone opcje

| Opcja | Opis | Ocena |
|---|---|---|
| 1. Brak kontroli czasu w wersji 1.0 | filtr stron, bezpieczne wyszukiwanie i blokada incognito; czas ogranicza system operacyjny (Czas przed ekranem, Family Safety, Family Link na Androidzie) | odrzucona: wymaganie zostałoby niespełnione |
| 2. Okno godzin przez filtr nawigacji | rodzic ustawia dni i godziny, w których dziecko może otwierać strony; poza nimi filtr nawigacji w przeglądarce blokuje nawigację; nowy kod w przeglądarce i pole spoza zasad Chromium w kontrakcie `zasady-profilu`; czas według zegara komputera dziecka | wybrana |
| 3. Dzienny limit czasu aktywności | przeglądarka liczy czas aktywnych kart i po limicie blokuje nawigację do północy; licznik w profilu, odporność na restart, suma z wielu urządzeń po stronie Nexusa | odrzucona na wersję 1.0 |

---

## 3. Decyzja (2026-10-12)

Wybrano opcję „Okno godzin przez filtr nawigacji”.

| Obszar | Rozstrzygnięcie |
|---|---|
| Pole zasady | odpowiedź `GET /api/nexus-one/zasady-profilu` ma opcjonalne pole najwyższego poziomu `access_windows` (nie zasada Chromium, więc poza `policies`): `[{"days": [1,2,3,4,5], "from": "15:00", "to": "20:30"}]`; dni ISO od 1 (poniedziałek) do 7 (niedziela); godziny `HH:MM` czasu urządzenia, `to` do `24:00` (okno przez północ to dwa okna); najwyżej 28 okien |
| Brak pola | brak pola albo `null` oznacza brak limitu; puste lub uszkodzone pole odrzuca całą odpowiedź, więc zostają poprzednie godziny, a uszkodzenie nie zdejmuje ograniczenia |
| Przechowywanie | `ProfilePolicyProvider` zapisuje godziny w pliku profilu razem z zasadami, więc działają od pierwszej nawigacji po starcie, także bez sieci |
| Filtr | `NexusAccessWindowThrottle` (łatka `090-profiles.patch`, hak `CreateThrottlesForNavigation`) poza oknem anuluje nawigację głównej ramki i pokazuje `chrome://access-blocked/?next=<ms>` (`nexus://access-blocked`) z godziną najbliższego otwarcia; ramki wewnątrz strony są blokowane kodem `ERR_BLOCKED_BY_CLIENT` |
| Wyjątki | strony Nexus (nowa karta, ustawienia, powitanie, strona blokady), `about:blank` i strony błędów przeglądarki |
| Zegar i strefa | czas urządzenia dziecka; zmiana zegara lub strefy obchodzi limit, co jest ograniczeniem opcji „Okno godzin przez filtr nawigacji”; strona otwarta przed końcem okna zostaje otwarta, bo filtr decyduje o nawigacjach i nie zamyka kart |
| Panel rodzica | po stronie Nexusa i Nexus Home zgodnie z dotychczasowym podziałem: ustawienia dziecka w Nexusie (`ZasadyDziecka`) i widok w panelu konta Home; umowa `rodzina-firma` ma pole `godziny_dostepu`, a umowa `nexus-one` pole `access_windows` (15.11.2026) |

---

## 4. Wymagania wobec innych zakresów

| Zakres | Wymaganie |
|---|---|
| Nexus | dodać do ustawień dziecka (`ZasadyDziecka`, zapis ustawień w `rodzina-firma`) pole godzin dostępu i oddawać je jako `access_windows` w `zasady_profilu` dla `kind: "family"`; wykonane w Nexusie (rewizja `0010`); wcześniejszy kontrakt z gałęzi głównej (commit `1664f715`) takiego pola nie miał |
| Nexus Home | edytor godzin w panelu rodzica i zapis przez punkt wewnętrzny Nexusa |

---

## 5. Konsekwencje

- Wymaganie „kontrola czasu” jest spełnione w wersji „godziny dostępu”; dzienny limit czasu jest poza zakresem.
- Łatka, filtr, strona blokady i testy (`access_windows_unittest`, `NexusAccessWindowBrowserTest`, `access-blocked.test.ts`) nie były
  zbudowane ani uruchomione.

---

*Koniec dokumentu. Kontrola czasu u dziecka — Specyfikacja docelowa, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
