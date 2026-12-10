<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/ux.md -->
<!-- Responsibility:   Documents ux.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# UX Nexus Mail

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | UX Nexus Mail |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · projektant |
| **Przeznaczenie** | Opisuje zasady interfejsu i kluczowe ścieżki użytkownika w webmailu, aplikacji desktopowej i aplikacji mobilnej; na tej podstawie powstają i są sprawdzane ekrany oraz scenariusze testów. |
| **Zakres** | zasady UX, rejestracja i konto, ścieżki użytkownika, układ webmaila, ustawienia, skróty klawiszowe, stany i komunikaty, dostępność |
| **Poza zakresem** | tokeny i komponenty wizualne ([design-system](../../../packages/nexus-mail-design-system/)), decyzje o znaku ([ADR-0089](../../adr/nexus-mail/0089-mark-nexus-mail-selection.md)), ekrany Account Center i portalu administratora poza ścieżkami z rozdziału „Kluczowe ścieżki” |
| **Dokument nadrzędny** | [Wymagania produktu](prd.md) |
| **Dokumenty powiązane** | [Testy end-to-end](tests-e2e.md) · [Rejestr decyzji architektonicznych](../../adr/nexus-mail/README.md) |
| **Źródła normatywne** | kod w `apps/nexus-mail-web`, `apps/nexus-mail-desktop`, `apps/nexus-mail-mobile` i `packages/nexus-mail-client-core`; decyzje właściciela o asystencie Nexus, planach w Nexus Home, koncie zaczynającym się w Home, rejestracji z aplikacji, poczcie bez limitów, znaku Nexus Mail i szyfrowaniu na życzenie |
| **Zasada nadrzędna** | Gdy opis i kod się różnią, rozstrzyga kod; opis poprawia się w tym samym commicie. |

## Spis treści

1. [Zasady](#1-zasady)
2. [Konto, rejestracja i skrzynka](#2-konto-rejestracja-i-skrzynka)
   - [2.1 Rejestracja z aplikacji](#21-rejestracja-z-aplikacji)
   - [2.2 Brak limitów poczty](#22-brak-limitów-poczty)
3. [Kluczowe ścieżki](#3-kluczowe-ścieżki)
4. [Układ webmaila](#4-układ-webmaila)
   - [4.1 Ustawienia](#41-ustawienia)
5. [Skróty klawiszowe](#5-skróty-klawiszowe)
6. [Stany i komunikaty](#6-stany-i-komunikaty)
7. [Dostępność](#7-dostępność)
8. [Kryteria odbioru](#8-kryteria-odbioru)

---

## 1. Zasady

1. **Szybkość odczuwalna** — lista wirtualizowana, kopia lokalna w przeglądarce (IndexedDB), która pozwala otworzyć skrzynkę bez czekania na sieć, oraz zmiany pokazywane od razu, z kolejką bez połączenia i komunikatem o konflikcie.
2. **Bezpieczeństwo bez utrudnień** — obrazy zdalne dopiero na żądanie (przez proxy serwera), ostrzeżenia przy podszywaniu się (DMARC), akcje asystenta zawsze do potwierdzenia. Drugi składnik logowania i klucze dostępu należą do Nexus Home (konto jest tam jedno), nie do aplikacji pocztowych. Szyfrowanie wiadomości działa na życzenie osoby (ADR-0082).
3. **Jeden wygląd, cztery motywy** — jasny, ciemny, AMOLED i północ, z tokenów W3C. Kontrast WCAG 2.2 AA jest sprawdzany automatycznie. Ruch używa tylko właściwości `transform` i `opacity` i respektuje `prefers-reduced-motion`. Znak Nexus Mail to „Wysyłka” w palecie „Głębia” (zatwierdzony przez właściciela); akcent interfejsu wynika z jego gradientu (skala `teal`), a zasady użycia, pole ochronne i rozmiary minimalne opisuje [Księga znaku](../../../design/brand/nexus-mail/design-system/brand-book.md).
4. **Klawiatura na równi z myszą** — skróty w stylu Gmaila i Outlooka, pomoc pod „?”, widoczny fokus.
5. **Język polski jako pierwszy** — teksty krótkie, w formie działań („Wyślij”, „Cofnij”); drugi język to angielski.
6. **Asystent to Nexus** — w Nexus Mail jedynym asystentem jest Nexus, wyłącznie przez usługę asystenta Nexusa (ADR-0073).

---

## 2. Konto, rejestracja i skrzynka

Konto zaczyna się w Nexus Home. Przy rejestracji powstaje konto Nexus z adresem `…@nexus.mail.pl`, który jest jednocześnie kontem użytkownika, skrzynką e-mail i kontem przeglądarki Nexus One. Plan i płatności należą wyłącznie do Nexus Home.

### 2.1 Rejestracja z aplikacji

| Klient | Wejście | Przebieg |
|---|---|---|
| web | ekran powitalny: „Utwórz konto Nexus” (`/auth/register`) | przekierowanie na stronę rejestracji Home (`/create-account?next=<żądanie logowania>`), rejestracja, powrót do żądania logowania, sesja webmaila |
| desktop | ekran logowania: „Utwórz konto Nexus” | przeglądarka systemowa otwiera stronę rejestracji Home, po rejestracji powrót na schemat `pl.danaco-core.nexus-mail://callback`, logowanie na nowe konto |
| mobile | ekran logowania: „Utwórz konto Nexus” | jak w desktopie, powrót na schemat `pl.danaco-core.nexus-mail` |

- Rejestracja z aplikacji to ta sama rejestracja konta Nexus Home; skrzynki nie zakłada się osobno, ani w Account Center, ani w aplikacji (ADR-0108).
- Konto, zabezpieczenie przed automatami, weryfikacja adresu i wybór planu należą do Home.
- Gdy skrzynka konta jeszcze powstaje, aplikacja pokazuje „Przygotowujemy Twoją skrzynkę” z przyciskiem „Odśwież” (web) albo komunikatem o przygotowywaniu skrzynki (desktop, mobile).
- Gdy ścieżka żądania logowania z parametrami (wartość `next`) przekracza 500 znaków (granica Home), przycisk prowadzi na samą stronę rejestracji, a osoba loguje się zwykłym przyciskiem.

### 2.2 Brak limitów poczty

Poczta nie ma limitów wysyłania ani odbioru listów ani limitów korzystania ze skrzynki, także w planie bezpłatnym (ADR-0101, ADR-0109). Aplikacje nie pokazują komunikatów, liczników ani blokad przydziału, wysyłki i odbioru zależnych od planu. Zostają: ograniczenie tempa żądań serwera aplikacji (ADR-0081), największy rozmiar przesyłanego pliku i limity asystenta Nexus wynikające z planu konta.

---

## 3. Kluczowe ścieżki

| Ścieżka | Kroki | Test |
|---|---|---|
| Rejestracja prowadzi do pierwsza wiadomość | web, desktop i mobile: „Utwórz konto Nexus” na ekranie startowym prowadzi do rejestracja w Nexus Home (konto, zabezpieczenie przed automatami, weryfikacja adresu, wybór planu oraz akceptacja regulaminu i umów powierzenia przetwarzania danych należą do Home, a ekran startowy aplikacji tylko o tym informuje; konto ma adres `…@nexus.mail.pl`, który jest też skrzynką) prowadzi do powrót do aplikacji i zalogowanie na nowe konto bez drugiego logowania prowadzi do wysyłka (podrozdział „Rejestracja z aplikacji”, ADR-0108) | scenariusz rejestracji z webmaila (`registration-home.spec.ts`), WebdriverIO `registration.e2e.ts` (desktop), Maestro `registration.yaml` (mobile) |
| Skrzynka w Account Center | adres skrzynki, zajęte miejsce (bez limitu — rozmiar wynika z planu konta, ADR-0107) i „Przejdź do poczty” prowadzi do aliasy prowadzi do grupy prowadzi do domeny własne z kreatorem DNS prowadzi do odnośnik do ustawień konta Home | testy komponentów |
| Codzienna praca z pocztą | lista wątków prowadzi do czytnik prowadzi do odpowiedź z cofnięciem (`HOLDUNTIL`) prowadzi do archiwizacja; wyszukiwanie z operatorami (`from:`, `has:attachment`, `newer_than:`) | E2E webmail klasy Outlook (7 scenariuszy) |
| Reguły | Ustawienia lub panel „Reguły”: warunki (wszystkie albo dowolny), wyjątki, akcje, kolejność, okno dat, próba na przykładowej wiadomości prowadzi do skrypt Sieve na serwerze (ADR-0053) | E2E Sieve |
| Porządkowanie poczty | foldery użytkownika (zakładanie, zmiana nazwy, przenoszenie, subskrypcja), kategorie z kolorem, przypięcie, flaga z terminem, odłożenie, przeciągnięcie wiadomości na folder; zaznaczanie wielu wiadomości i pasek akcji zbiorczych (ADR-0051) | testy komponentów |
| Pisanie | edytor HTML (ADR-0050), wybór tożsamości i podpisu, szablony, załączniki z paskiem postępu i wznawianiem, obrazy w treści, autozapis szkicu, wysyłka z cofnięciem lub o wybranej godzinie | testy komponentów |
| Praca bez sieci | start z powłoki aplikacji, lista i wiadomości z kopii lokalnej, pisanie i wysyłka trafiają do kolejki i są dostarczane po powrocie sieci (ADR-0052) | testy jednostkowe synchronizacji |
| Delegacja | Ustawienia prowadzi do „Delegowanie dostępu”: dodanie osoby po adresie, poziom „odczyt” lub „odczyt i wysyłanie”, odebranie dostępu (ADR-0054) | testy komponentów |
| Kalendarz i zaproszenia | widok dnia, tygodnia, miesiąca lub agendy (`#/calendar/<widok>/<data>`) prowadzi do wydarzenie z uczestnikami, powtarzaniem, strefą i przypomnieniami prowadzi do asystent planowania pokazuje wolne okna prowadzi do gość w czytniku: „Przyjmuję”, „Może”, „Odrzucam” z komentarzem albo propozycją innego terminu prowadzi do odpowiedź u organizatora (ADR-0062, ADR-0063) | E2E kalendarz |
| Zadania | `#/tasks/<widok>`: lista z podzadaniami, terminami i powtarzaniem; ukończenie jednym kliknięciem | testy komponentów |
| Kontakty | `#/contacts`: wyszukiwanie, grupy, katalog organizacji, edycja karty ze zdjęciem, import i eksport vCard lub CSV, scalanie duplikatów | testy komponentów |
| Notatki | `#/notes/<id>`: foldery, etykiety, przypięcie, edytor HTML, powiązania z wiadomością lub wydarzeniem (ADR-0060) | testy komponentów |
| Strona rezerwacji | Ustawienia prowadzi do „Strony rezerwacji”: adres, długość, godziny i dni; gość wybiera termin pod `/book/<adres>` (ADR-0061) | testy komponentów |
| Inny program pocztowy lub kalendarz | Ustawienia prowadzi do „Podłącz inny program”: adresy IMAP, SMTP, CalDAV i CardDAV z kopiowaniem i przejście do haseł aplikacji | testy komponentów |
| Hasła aplikacji | webmail prowadzi do „Hasła aplikacji” prowadzi do hasło pokazane raz prowadzi do IMAP i SMTP w innym programie | E2E `app-passwords.spec.ts` |
| Asystent | „Nexus” w czytniku prowadzi do streszczenie, szkic albo wydarzenie prowadzi do akcja po potwierdzeniu | E2E asystent (z próbą prompt injection) |
| Administracja | portal prowadzi do organizacja prowadzi do domeny, użytkownicy (wyszukiwanie kont i zarządzanie ich skrzynkami; konta osobiste powstają w Nexus Home, ADR-0106), skrzynki współdzielone, role, audyt; odmowy widoczne w audycie; bez limitów wysyłki i miejsca (ADR-0107) | E2E panel administratora |
| Mobile | logowanie PKCE przez Nexus Home prowadzi do blokada biometryczna lub kodem urządzenia prowadzi do skrzynka (foldery z zarządzaniem, przypięte na górze, wyszukiwanie z `label:`) prowadzi do czytnik (ostrzeżenie o podszywaniu, karta zaproszenia, zapis `.eml`, źródło wiadomości, druk, zadanie i wydarzenie z wiadomości, obrazy zdalne przez proxy serwera) prowadzi do okno wiadomości (zwykły tekst z podpisem, szablony, opcje: odpowiedzi na, ważność, potwierdzenie odczytu, załączniki przesyłane fragmentami) prowadzi do wysyłka teraz lub o wybranej godzinie; moduły Kalendarz, Zadania, Kontakty, Notatki i asystent Nexus | Maestro na emulatorze |
| Aplikacje natywne: porządkowanie i automatyzacja | desktop: Ustawienia prowadzi do Reguły, Odpowiedź automatyczna, Kategorie, Konta zewnętrzne, Dostęp do skrzynki; mobile: Ustawienia prowadzi do te same podekrany; w czytniku i przy zaznaczeniu pasek: przypnij, odłóż, termin, kategorie; moduł „Wszystkie skrzynki” z kontami zewnętrznymi | WebdriverIO (`e2e/specs/new-features.e2e.ts`), Maestro (`.maestro/new-features.yaml`) |
| Aplikacje natywne: pisanie i poczta (desktop) | okno wiadomości z edytorem HTML (przełącznik trybu tekstowego), podpis tożsamości, szablony, załączniki z paskiem postępu i przeciąganiem plików, obrazy w treści, „odpowiedzi na”, ważność i potwierdzenie odczytu, pomoc asystenta; skróty klawiszowe (pomoc pod „?”, własne przypisania w Ustawieniach prowadzi do Skróty), przeciągnięcie wiadomości na folder, kategorię, „Zadania” lub „Kalendarz” (tworzy zadanie albo wydarzenie) | WebdriverIO (`e2e/specs/mail-desktop.e2e.ts`) |
| Aplikacje natywne: przypomnienia | przypomnienie wydarzenia lub zadania przychodzi w chwili terminu jako powiadomienie systemowe z tytułem i godziną (desktop: komunikat i powiadomienie przy otwartej aplikacji; telefon: planowane w systemie, więc także przy zamkniętej); zapadłe w ciągu ostatnich 15 minut pokazuje się po uruchomieniu | testy jednostkowe `client-core` |
| Aplikacje natywne: ustawienia konta | Ustawienia prowadzi do „Wysyłanie” (czas na cofnięcie wysłania, potwierdzenia odczytu: pytaj, zawsze, nigdy; adres do zgłaszania phishingu) i „Kalendarz” (strefa, pierwszy dzień tygodnia, przypomnienie nowego wydarzenia); zapisane na koncie, więc takie same jak w webmailu; „Zgłoś jako phishing” w menu każdej wiadomości (do spamu i, przy ustawionym adresie, wiadomość z oryginałem w załączniku) (ADR-0121) | WebdriverIO (`e2e/specs/mail-desktop.e2e.ts`), Maestro (`.maestro/settings-accounts.yaml`) |
| Aplikacje natywne: moduły | desktop i mobile: kalendarz (dzień, tydzień, miesiąc, agenda, wiele kalendarzy z nazwą i kolorem, kalendarze z internetu, powtarzanie z zakresem serii, goście i sale, wolne terminy), zadania (podzadania, priorytet, listy, widoki Dziś i Nadchodzące), kontakty (karta, grupy, katalog, import i eksport, duplikaty), notatki (foldery, etykiety, przypięcie, powiązania; na telefonie formatowanie znacznikami) | WebdriverIO, Maestro (`.maestro/modules.yaml`) |
| Aplikacje natywne: praca bez połączenia | pasek „Brak połączenia” (na telefonie na każdym ekranie modułu), lista i wiadomości z kopii na urządzeniu, wiadomość napisana bez serwera czeka w kolejce wychodzącej (licznik w pasku), odrzucona przez serwer wraca z powodem i przyciskami „Wyślij ponownie” i „Odrzuć”; zmiany kalendarza, kontaktów i notatek wychodzą po połączeniu | testy jednostkowe `client-core`, Maestro `offline.yaml` |
| Szyfrowanie wiadomości (web, desktop, mobile) | Ustawienia prowadzi do „Szyfrowanie”: utworzenie klucza OpenPGP albo import klucza lub tożsamości S/MIME (`.p12`), kopia klucza z potwierdzeniem (bez niej klucz nie jest używany), publikacja w katalogu kluczy, klucze rozmówców; w oknie wiadomości „Szyfruj” i „Podpisz” ze stanem kluczy adresatów; w czytniku pasek informacji i „Odszyfruj na tym urządzeniu” z raportem podpisu; hasło klucza pytane przy pierwszym użyciu (ADR-0096 do 0099) | E2E `encryption.spec.ts` (web), testy `client-core` |
| Bezpieczeństwo konta | Account Center odsyła do panelu konta Nexus Home (drugi składnik, kody zapasowe, urządzenia i sesje należą do Home; Account Center nie ma własnych ekranów drugiego składnika ani zabezpieczenia przed automatami) | E2E scenariusz końcowy (`final.spec.ts`) |

---

## 4. Układ webmaila

Nagłówek (przełącznik kont, wyszukiwanie z pomocą operatorów, motyw) · lewa kolumna (moduły: Poczta, Kalendarz, Zadania, Kontakty, Notatki; pod nimi drzewo folderów, kategorie i odłożone) · lista (gęstość: wygodna lub zwarta; wątki włączane w Ustawieniach) · czytnik (po prawej, na dole albo wyłączony na rzecz osobnego widoku) lub okno wiadomości · panel asystenta (wysuwany).

Adres strony ma postać `#/mail/list`, `#/mail/reader`, `#/mail/folders`, `#/calendar/<widok>/<data>`, `#/tasks/<widok>`, `#/contacts`, `#/notes/<id>` albo `#/settings/<sekcja>`, więc przycisk „wstecz” przeglądarki działa. Na wąskim ekranie kolumny stają się kolejnymi widokami z przyciskiem „Wstecz”.

### 4.1 Ustawienia

Ustawienia (`#/settings/<sekcja>`) to jedna strona z listą sekcji po lewej (menu rozwijane na wąskim ekranie). Sekcje w kolejności listy: Wygląd i układ, Wysyłanie, Tożsamości i podpisy, Kategorie, Foldery, Szablony, Reguły, Nieobecność, Skróty, Kalendarz, Strony rezerwacji, Delegowanie dostępu, Powiadomienia, Hasła aplikacji, Podłącz inny program, Konta zewnętrzne (gdy włączone), Praca offline i Szyfrowanie. Reguły, Nieobecność i Hasła aplikacji to te same panele, które są dostępne osobno, osadzone w stronie.

---

## 5. Skróty klawiszowe

Domyślne skróty działają poza polami tekstowymi, pomoc otwiera „?”. Użytkownik przypisuje własne w Ustawieniach prowadzi do Skróty; dwa działania na jednym skrócie są wskazane z nazwy w komunikacie o konflikcie.

---

## 6. Stany i komunikaty

Każdy widok ma cztery stany:

| Stan | Zawartość |
|---|---|
| ładowanie | szkielet |
| pusty | co zrobić dalej |
| błąd | co się stało i jak ponowić |
| bez połączenia | akcje w kolejce, licznik |

Błędy API pokazują tytuł z RFC 9457, nigdy treści technicznych.

---

## 7. Dostępność

| Obszar | Wymóg |
|---|---|
| okna dialogowe | zatrzymują fokus i zamykają się klawiszem Esc |
| menu | role `menu` i obsługa strzałek |
| zmiany stanu | odłożenie, usunięcie i przeniesienie ogłaszane w regionie `aria-live` |
| lista i czytnik | role ARIA list i czytnika; nowe wiadomości ogłaszane w regionie `aria-live` o niskim priorytecie |
| pola dotyku | co najmniej 44 px w aplikacji mobilnej |
| powiększenie tekstu | do 200% bez przewijania w poziomie |

---

## 8. Kryteria odbioru

- Każda ścieżka z rozdziału „Kluczowe ścieżki” ma w kolumnie „Test” scenariusz albo rodzaj testu, który ją sprawdza ([tests-e2e.md](tests-e2e.md)).
- „Utwórz konto Nexus” jest na ekranie startowym webmaila, desktopu i aplikacji mobilnej i prowadzi do rejestracji w Nexus Home; żaden klient nie ma własnej ścieżki zakładania skrzynki.
- W klientach nie ma komunikatów, liczników ani blokad limitu wysyłania, odbioru ani przydziału zależnych od planu.
- Każdy widok ma stany z rozdziału „Stany i komunikaty”, a okna i listy spełniają wymogi z rozdziału „Dostępność”.

---

*Koniec dokumentu. UX Nexus Mail — Specyfikacja docelowa, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
