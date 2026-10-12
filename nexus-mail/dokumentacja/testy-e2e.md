# Nexus Mail — Testy end-to-end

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
| **Tytuł** | Testy end-to-end |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Opisuje uprząż testów end-to-end klientów Nexus Mail, stos testowy, scenariusze i sposób uruchomienia. |
| **Zakres** | stos testowy, scenariusze webmaila, Account Center i portalu, klienci natywni, pomiary wydajności, uruchomienie |
| **Poza zakresem** | testy jednostkowe i integracyjne serwera — [README serwera](../serwer/README.md); testy Nexus Home — repozytorium Nexus Home |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Instalacja od zera](instalacja-od-zera.md) · [Raport wydajności](wydajnosc/README.md) · [Rejestr blokad](blokady.md) |
| **Źródła normatywne** | `aplikacja/tests/e2e` · `aplikacja/playwright.config.ts` · `serwer/scripts/e2e-stalwart.mjs` |
| **Zasada nadrzędna** | Scenariusz napisany, ale nieuruchomiony, jest w dokumencie oznaczony jako nieuruchomiony. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Stos](#2-stos)
3. [Scenariusze](#3-scenariusze)
   - [3.1 Uruchomienie](#31-uruchomienie)
   - [3.2 Wysyłka z załącznikiem (`attachments.spec.ts`)](#32-wysyłka-z-załącznikiem-attachmentsspects)
   - [3.3 Wątek odpowiedzi (`threads.spec.ts`)](#33-wątek-odpowiedzi-threadsspects)
   - [3.4 Podpowiedzi z książki adresowej (`contacts.spec.ts`)](#34-podpowiedzi-z-książki-adresowej-contactsspects)
   - [3.5 Kalendarz (`calendar.spec.ts`)](#35-kalendarz-calendarspects)
   - [3.6 Notatki (`notes.spec.ts`)](#36-notatki-notesspects)
   - [3.7 Zaproszenia (`invitations.spec.ts`)](#37-zaproszenia-invitationsspects)
   - [3.8 Skrzynka udostępniona (`shared-mailbox.spec.ts`)](#38-skrzynka-udostępniona-shared-mailboxspects)
   - [3.9 Opóźnienie dostarczenia (`latency.spec.ts`)](#39-opóźnienie-dostarczenia-latencyspects)
   - [3.10 Asystent (`assistant.spec.ts`)](#310-asystent-assistantspects)
   - [3.11 Szyfrowanie wiadomości (`encryption.spec.ts`)](#311-szyfrowanie-wiadomości-encryptionspects)
   - [3.12 Portal administratora (`admin.spec.ts`)](#312-portal-administratora-adminspects)
   - [3.13 Uwaga o selektorach redaktora](#313-uwaga-o-selektorach-redaktora)
4. [Klienci natywni (desktop i mobile)](#4-klienci-natywni-desktop-i-mobile)

---

## 1. Przeznaczenie

Uprząż: `aplikacja/tests/e2e` (scenariusze), `aplikacja/playwright.config.ts`, skrypt stosu
`aplikacja/tests/e2e/stack.sh` i przełączniki Stalwarta `serwer/scripts/e2e-stalwart.mjs`.

Testy end-to-end uruchamia lokalna bramka wydań (`infrastruktura/deploy/wydania/aplikacja.sh`, ADR-0038); nie ma CI ani GitHub Actions.

---

## 2. Stos

| Usługa | Adres | Uwagi |
|---|---|---|
| Stalwart, DNS, Mailpit (TLS), clamav-milter | stos serwera (`dev-stack.sh up`) | domena `example.edu` w katalogu OIDC |
| Nexus Home | `127.0.0.1:13200` (strony), `127.0.0.1:13201` (zaplecze) | klienci `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`; baza SQLite w `.run/e2e/home` |
| brama Caddy | `poczta.localhost:13110` | webmail w katalogu głównym, `/ustawienia` i `/admin` jak na produkcji |
| webmail (BFF) | `127.0.0.1:13100` | Valkey DB 6 |
| płaszczyzna sterowania | `127.0.0.1:13002` | baza `nexus_e2e_control`, domena samoobsługowa `example.edu`, wystawca tokenów poczty |
| Account Center | `127.0.0.1:13101` | Valkey DB 7 |
| admin-api, portal | `127.0.0.1:13004`, `127.0.0.1:13102` | baza `nexus_e2e_admin`, Valkey DB 8 |
| asystent | `127.0.0.1:13003` | atrapa API asystenta Nexusa (`127.0.0.1:13005`, `aplikacja/tests/e2e/nexus-assistant-double.mjs`) |

`NEXUS_HOME_KOD=<checkout nexus-home z .venv> stack.sh up` uruchamia Home, płaszczyznę sterowania, asystenta, admin-api i aplikacje, ponownie
stosuje plan Stalwarta (Stalwart sprawdza discovery OIDC przy przeładowaniu, dlatego płaszczyzna sterowania działa już wtedy), ustawia
katalog tokenów poczty jako domyślny (tokeny Bearer weryfikuje tylko katalog domyślny) i zapisuje `.run/e2e/e2e.env` (adresy i dane testowe, prawa
0600). Po przełączeniu Basic administratora nie działa: plan i testy integracyjne serwera — dopiero po `stack.sh down`, które przywraca katalog
wewnętrzny i usuwa dane Home. Właściciela platformy rejestruje skrypt przed startem admin-api (`PLATFORM_OWNERS`).

---

## 3. Scenariusze

| Plik | Co sprawdza |
|---|---|
| `rejestracja-home.spec.ts` | scenariusz rejestracji z aplikacji (konto zakłada Nexus Home): „Utwórz konto Nexus” w webmailu → rejestracja w Nexus Home (nazwa adresu, zastrzeżona odrzucona; adres jest kontem i skrzynką, którą Home zakłada trasą usługową Mail) → webmail loguje na nowe konto bez drugiego logowania (ekran „Przygotowujemy Twoją skrzynkę”, jeśli skrzynka jeszcze powstaje) → wysyłka i odbiór. Wymaga w formularzu Home pola „Nazwa adresu” i zmiennej `E2E_HOME_URL`; domena adresów z `E2E_ACCOUNT_DOMAIN` (domyślnie `example.edu`) |
| `rules.spec.ts` | reguła zapisana w webmailu staje się skryptem Sieve konta; Stalwart odkłada pasującą pocztę do wskazanego folderu przy doręczeniu |
| `webmail.spec.ts` | logowanie OIDC w Nexus Home, wysyłka do siebie i odczyt w czytniku (iframe), wyszukiwanie z operatorami, cofnięcie wysyłki do szkiców, wylogowanie kończące sesję webmaila i Home |
| `app-passwords.spec.ts` | hasło aplikacji utworzone w webmailu loguje przez IMAPS (katalog OIDC domyślny), złe hasło i hasło odwołane są odrzucane |
| `final.spec.ts` | scenariusz końcowy: konto Home (adres jest skrzynką) → nowa sesja przeglądarki i logowanie w Home → reguła Sieve i poczta do siebie (jedna wiadomość odłożona regułą) → Nexus (atrapa API asystenta Nexusa) → zaproszenie od współpracownika przyjęte w kalendarzu (odpowiedź iTIP u organizatora) → właściciel platformy zakłada organizację i domenę w portalu |

Drugi czynnik, zasady haseł i captcha należą do Nexus Home i są sprawdzane w jego testach, nie tutaj.

Pomiary wydajności na tym samym stosie: `pnpm test:perf` (`tests/perf`, konfiguracja
`playwright.perf.config.ts`) — skrzynka 10 000 wiadomości dostarczonych przez SMTP, 10 powtórzeń listy,
listy wątków i wyszukiwania pełnotekstowego przez BFF webmaila; wynik w `.run/perf/mailbox.jsonl`.

Użytkownicy powstają przez publiczne API rejestracji Nexus Home (`POST /api/konto/rejestracja` z polem `nazwa`): adres `<nazwa>@$E2E_ACCOUNT_DOMAIN`
jest loginem i skrzynką, którą Home zakłada trasą usługową Mail (`POST /v1/service/accounts/<sub>/mailbox`, tokenem `HOME_SERVICE_TOKENS`); każde konto
ma więc skrzynkę, a opcja `withMailbox` w `createUser` nic już nie zmienia. Konto właściciela platformy rejestruje `stack.sh` po przełączeniu katalogu
Stalwarta (wcześniej płaszczyzna sterowania nie ma klucza Stalwarta). Logowanie w testach to formularz Home (`signInAtHome`).
Wyszukiwanie obejmuje wszystkie foldery, więc wiadomość wysłana do siebie ma w wynikach dwie kopie
(Wysłane i Odebrane).


### 3.1 Uruchomienie

```bash
cd serwer && scripts/dev-stack.sh up
cd ../aplikacja && NEXUS_HOME_KOD=<checkout nexus-home> tests/e2e/stack.sh up && pnpm test:e2e
tests/e2e/stack.sh down
```

Raport HTML: `aplikacja/.run/e2e/report`, ślady nieudanych testów: `.run/e2e/results`.

### 3.2 Wysyłka z załącznikiem (`attachments.spec.ts`)

Użytkownik dołącza plik w redaktorze (upload JMAP przez BFF), wysyła wiadomość do siebie i widzi
załącznik w czytniku po jej dostarczeniu przez Stalwarta.

### 3.3 Wątek odpowiedzi (`threads.spec.ts`)

Użytkownik wysyła wiadomość do siebie, odpowiada na nią z czytnika i po otwarciu odpowiedzi widzi
sekcję „Pozostałe wiadomości w wątku” — Stalwart łączy obie wiadomości w jeden wątek JMAP po
nagłówkach `In-Reply-To`/`References`. Scenariusz wykrył komunikat „Wiadomość wysłana.”
zasłaniający przycisk „Wyślij” redaktora.

### 3.4 Podpowiedzi z książki adresowej (`contacts.spec.ts`)

Karta kontaktu zapisana w Stalwarcie przez JMAP for Contacts (`ContactCard/set` przez BFF) jest
podpowiadana w polu „Do” redaktora po wpisaniu fragmentu nazwy.

### 3.5 Kalendarz (`calendar.spec.ts`)

Wydarzenie codzienne (5 wystąpień) zapisane przez JMAP for Calendars wraca z zapytania o tydzień
jako pięć wystąpień (`expandRecurrences`). Stalwart przyjmuje pojedyncze `recurrenceRule`
(JSCalendar 2.0); tablicę `recurrenceRules` z RFC 8984 odrzuca jako `invalidProperties`.

Drugi scenariusz tego pliku dodaje wydarzenie z panelu „Kalendarz” webmaila, sprawdza je na liście
tygodnia (godzina, czas trwania) i usuwa.

Drugi scenariusz `contacts.spec.ts` dodaje kontakt z panelu „Kontakty”, znajduje go po fragmencie
nazwiska i usuwa.

Trzeci scenariusz `calendar.spec.ts` dodaje zadanie z terminem w panelu „Zadania”, oznacza je jako
wykonane, sprawdza stan po ponownym otwarciu panelu i usuwa. Wykrył, że wysłanie z powrotem całego
obiektu zadania (z polami zarządzanymi przez serwer) nie zmienia go w Stalwarcie — stan wykonania
zmienia się częściową aktualizacją (`CalendarApi.update`).

### 3.6 Notatki (`notes.spec.ts`)

Notatka napisana w panelu „Notatki” trafia jako wiadomość tekstowa do folderu `Notes` (tworzonego
przy pierwszym użyciu); edycja zastępuje wiadomość nową w tym samym żądaniu, więc lista ma nadal
jedną pozycję; usunięcie opróżnia listę.

### 3.7 Zaproszenia (`invitations.spec.ts`)

Organizator zapisuje wydarzenie z gościem (`sendSchedulingMessages`, uczestnicy przez
`calendarAddress`, `organizerCalendarAddress`); gość na tym samym serwerze ma je w kalendarzu i dostaje
`CalendarEventNotification` typu `created`. Forma RFC 8984 (`sendTo`) nie wysyła niczego.

### 3.8 Skrzynka udostępniona (`shared-mailbox.spec.ts`)

Właściciel wysyła wiadomość do siebie i udostępnia Odebrane drugiemu użytkownikowi
(`Principal/query`, `Mailbox/set` z `shareWith/<principalId>`); drugi użytkownik wybiera
„<adres właściciela> (udostępniona)” w przełączniku kont i widzi tę wiadomość.
Przed przełączeniem scenariusz otwiera panel „Wszystkie skrzynki” i sprawdza, że wiadomość właściciela
jest na liście łączącej konto własne i udostępnione.

### 3.9 Opóźnienie dostarczenia (`latency.spec.ts`)

Wiadomość wysłana do siebie pojawia się na otwartej liście przez push; test odejmuje 10 s okna
cofnięcia wysyłki i wymaga dostarczenia poniżej 2 s (zmierzone od 29 ms do 0,45 s).

### 3.10 Asystent (`assistant.spec.ts`)

Wiadomość zawiera zwykłą treść i próbę prompt injection. Użytkownik otwiera ją, wybiera „Nexus” →
„Streść”; BFF pobiera token z zakresem `nexus.assistant`, usługa `assistant` (13003) weryfikuje go i streamuje
streszczenie z atrapy API asystenta Nexusa (ADR-0073; prawdziwe API działa tylko na produkcji). Scenariusz wymaga niepustej odpowiedzi, braku
błędu i braku propozycji wysyłki. Atrapę uruchamia `stack.sh up`.

### 3.11 Szyfrowanie wiadomości (`encryption.spec.ts`)

Użytkownik tworzy klucz OpenPGP w ustawieniach „Szyfrowanie”, potwierdza kopię klucza (bez niej klucz nie jest
używany), pisze wiadomość do siebie z zaznaczonym „Szyfruj” i widzi „klucz znaleziony” przy adresie. Na liście
wiadomość ma jawny temat, a czytnik mówi, że jest zaszyfrowana; treść pojawia się dopiero po „Odszyfruj na tym
urządzeniu”. Panel Nexusa odmawia pracy na takiej wiadomości (ADR-0096, ADR-0073). Scenariusz jest napisany, ale nie był
uruchamiany w etapie A2 (uruchomienia testów były wyłączone); do uruchomienia przy pierwszym przebiegu bramki.
Scenariusze desktopu i telefonu (utworzenie klucza, wysyłka do siebie, odszyfrowanie, kopia lokalna zapieczętowana,
wylogowanie usuwające klucz kopii) należą do przebiegu na urządzeniach (`dokumentacja/blokady.md`: telefon wymaga
sprawdzenia `react-native-quick-crypto` na urządzeniu).

### 3.12 Portal administratora (`admin.spec.ts`)

Właściciel platformy (konto zarejestrowane w Home przez `stack.sh` i wpisane w `PLATFORM_OWNERS`) zakłada organizację, dodaje jej domenę i
nadaje rolę helpdesk drugiemu użytkownikowi; helpdesk dostaje od żywego `admin-api` odmowę dodania domeny i nadania sobie roli właściciela, a
audyt właściciela pokazuje obie odmowy. Drugi scenariusz: użytkownik bez roli widzi komunikat o braku uprawnień. Komunikaty są wyszukiwane po
tekście: Next.js dodaje własny element `role="alert"` (ogłaszanie tras). Zasady logowania (drugi składnik, długość hasła) należą do Home i nie
są sprawdzane w portalu.

### 3.13 Uwaga o selektorach redaktora

Pola odbiorców mają podpowiedzi z kontaktów (`datalist`), więc w redaktorze jest kilka pól typu
`combobox`; scenariusze sprawdzają nadawcę jako pierwsze z nich (`getByRole('combobox').first()`).

---

## 4. Klienci natywni (desktop i mobile)

Scenariusze aplikacji natywnych nie używają Playwrighta. Desktop: WebdriverIO przez `tauri-driver`
(`aplikacja/apps/desktop/e2e/specs`), mobile: Maestro (`aplikacja/apps/mobile/.maestro`). Wszystkie wymagają stosu
deweloperskiego, a scenariusze desktopu tokenów w `NEXUS_E2E_TOKENS`; bez nich są pomijane.

| Plik | Co sprawdza |
|---|---|
| `launch.e2e.ts` (desktop) | okno, ekran logowania, motyw, język, jedna instancja przy `mailto:` |
| `mailbox.e2e.ts` (desktop) | skrzynka z kopii, lista i czytnik |
| `nowe-funkcje.e2e.ts` (desktop) | działy ustawień (reguły, odpowiedź automatyczna, kategorie, konta zewnętrzne), skrzynka zbiorcza, przypięcie i odkładanie |
| `poczta-desktop.e2e.ts` (desktop) | skróty klawiszowe i ich pomoc, tożsamości, szablony, kontakty (karta, import, eksport, duplikaty), notatki (etykieta, przypięcie, wyszukiwanie), widoki kalendarza i zadań, zadania asystenta |
| `launch.yaml`, `logowanie.yaml`, `lista-i-czytnik.yaml`, `wysylka.yaml`, `wyszukiwanie-i-zaznaczanie.yaml`, `offline.yaml`, `ustawienia.yaml` (mobile) | uruchomienie, logowanie PKCE, lista i czytnik, wysyłka, wyszukiwanie, praca bez połączenia, ustawienia |
| `moduly.yaml`, `kontakty-i-notatki.yaml`, `kalendarz-i-zadania.yaml` (mobile) | zakładki i pełne moduły: karta kontaktu, grupy, import i eksport; notatki z folderami, etykietami i przypięciem; widoki kalendarza i zadań |
| `asystent.yaml`, `asystent-zadania.yaml` (mobile) | asystent: zadania wiadomości, skrzynki, kalendarza i zmiany tekstu; propozycje wymagają stuknięcia |
| `foldery-i-wysylka.yaml`, `nowe-funkcje.yaml` (mobile) | zarządzanie folderami, pomoc składni wyszukiwania, wysyłka o wybranej godzinie, reguły, kategorie, odkładanie |

Pomiar „zmiana widoczna w drugim kliencie w mniej niż 2 s” robi `latency.spec.ts` na stosie webmaila; pomiar na urządzeniu
mobilnym i w desktopie — niepotwierdzony uruchomieniem.

---

*Koniec dokumentu. Testy end-to-end — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
