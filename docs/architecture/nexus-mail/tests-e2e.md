<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/tests-e2e.md -->
<!-- Responsibility:   Documents tests-e2e.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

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
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Testy end-to-end Nexus Mail (Playwright, WebdriverIO, Maestro) |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · osoba prowadząca kontrolę wydań |
| **Przeznaczenie** | Opisuje stos testowy, konta testowe i scenariusze end-to-end oraz sposób ich uruchomienia; na tej podstawie kontrola wydań uruchamia i ocenia testy. |
| **Zakres** | stos na żywych usługach, tworzenie kont, scenariusze webmaila, portalu i asystenta, testy klientów natywnych, pomiary wydajności |
| **Poza zakresem** | testy jednostkowe i komponentów (opis w README pakietów), testy serwera poczty ([tests/nexus-mail-server](../../../tests/nexus-mail-server/README.md)), drugi składnik, zasady haseł i captcha (testy Nexus Home) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [UX Nexus Mail](ux.md) · [Wdrożenie](deployment.md) · Blokady · [Scenariusze w repozytorium](../../../tests/nexus-mail-client/e2e/README.md) |
| **Źródła normatywne** | `tests/nexus-mail-client/e2e` (`stack.sh`, `accounts.ts`, `native-account.mjs`, scenariusze), `tests/nexus-mail-client/playwright.config.ts`, `tools/nexus-mail-server/e2e-stalwart.mjs`, `apps/nexus-mail-desktop/e2e`, `apps/nexus-mail-mobile/.maestro`, `tools/workspace-config/nexus-mail/vitest.config.ts` (wykluczenia z pomiaru, rozdział 8) |
| **Zasada nadrzędna** | Scenariusz napisany, ale nieuruchomiony, jest w dokumencie oznaczony jako nieuruchomiony. Gdy opis i kod się różnią, rozstrzyga kod. |

## Spis treści

1. [Zestaw testowy i uruchomienie](#1-zestaw-testowy-i-uruchomienie)
2. [Stos](#2-stos)
3. [Konta testowe](#3-konta-testowe)
4. [Scenariusze webmaila i portali](#4-scenariusze-webmaila-i-portali)
   - [4.1 Wykaz](#41-wykaz)
   - [4.2 Opisy scenariuszy](#42-opisy-scenariuszy)
   - [4.3 Uwaga o selektorach okna wiadomości](#43-uwaga-o-selektorach-okna-wiadomości)
5. [Klienci natywni (desktop i mobile)](#5-klienci-natywni-desktop-i-mobile)
   - [5.1 Stan uruchomień (15.11.2026)](#51-stan-uruchomień-15112026)
6. [Pomiary wydajności](#6-pomiary-wydajności)
7. [Kryteria odbioru](#7-kryteria-odbioru)
8. [Warstwy wyłączone z pomiaru pokrycia testów jednostkowych](#8-warstwy-wyłączone-z-pomiaru-pokrycia-testów-jednostkowych)
   - [8.1 Desktop](#81-desktop-webdriverio-appsnexus-mail-desktope2especs)
   - [8.2 Telefon](#82-telefon-maestro-appsnexus-mail-mobilemaestro)
   - [8.3 Ograniczenia tych wykluczeń](#83-ograniczenia-tych-wykluczeń)

---

## 1. Zestaw testowy i uruchomienie

Zestaw składa się ze scenariuszy w `tests/nexus-mail-client/e2e`, konfiguracji `tests/nexus-mail-client/playwright.config.ts`, skryptu stosu `tests/nexus-mail-client/e2e/stack.sh` i przełączników Stalwarta `tools/nexus-mail-server/e2e-stalwart.mjs`.

Krok `tools/run-tests.sh mail` lokalnej kontroli wydań (ADR-0038) obejmuje lint i testy jednostkowe; testy end-to-end uruchamia się poleceniami poniżej z katalogu głównego repozytorium, na stosie deweloperskim. Nie ma CI ani GitHub Actions.

Wymagania: `DANACO_NEXUS_1_MAIL_SERVER_DIR` (katalog z `app/0.16.24/stalwart` i `stalwart-cli`), gniazdo `clamd`, kontenery `nexus-mail-postgres` (127.0.0.1:15432) i `nexus-mail-valkey` (127.0.0.1:16379), środowisko Nexus Home (`cd services/nexus-home && uv sync --extra test`), `PLAYWRIGHT_BROWSERS_PATH` z Chromium. Kontener PostgreSQL z innym administratorem niż `nexus` wskazuje `E2E_POSTGRES_USER`, a Valkey bez hasła — `E2E_VALKEY_URL=redis://127.0.0.1:16379`.

```bash
tools/nexus-mail-server/dev-stack.sh up
tests/nexus-mail-client/e2e/stack.sh up && pnpm run test:nexus-mail:e2e
node tests/nexus-mail-client/e2e/native-account.mjs    # konto scenariuszy natywnych (rozdział 3), przed rozdziałem 5
tests/nexus-mail-client/e2e/stack.sh down
```

Stos używa wspólnych kontenerów projektu `nexus-mail-postgres` (`127.0.0.1:15432`) i `nexus-mail-valkey` (`127.0.0.1:16379`),
z których korzystają też testy integracyjne serwera. Na serwerze produkcyjnym cały przebieg (od `dev-stack.sh up` do
`stack.sh down`) uruchamia się pod blokadą `flock <drzewo robocze>`.

Raport HTML: `.run/e2e/report`, ślady nieudanych testów: `.run/e2e/results`.

---

## 2. Stos

| Usługa | Adres | Uwagi |
|---|---|---|
| Stalwart, DNS, Mailpit (TLS), clamav-milter | stos serwera (`dev-stack.sh up`) | domena `example.edu` w katalogu OIDC |
| PostgreSQL projektu | `127.0.0.1:15432` (kontener `nexus-mail-postgres`) | stos łączy się własną rolą `nexus_e2e` (hasło w `.run/e2e/secrets/postgres`, przekazywane na standardowym wejściu); rolę i bazy `nexus_e2e_control`, `nexus_e2e_admin` zakłada rola administratora z `E2E_POSTGRES_USER` (domyślnie `nexus` jak w `tools/nexus-mail-stack/compose/compose.yaml`; kontener założony 30.09.2026 ma rolę `accounts`) przez `sudo docker exec nexus-mail-postgres psql` |
| Valkey projektu | `127.0.0.1:16379` (kontener `nexus-mail-valkey`) | hasło z `E2E_VALKEY_URL` albo z pliku `E2E_VALKEY_PASSWORD_FILE` (domyślnie `tools/nexus-mail-stack/compose/secrets/valkey_password`); wartość nie jest wypisywana |
| Nexus Home | `127.0.0.1:13200` (strony), `127.0.0.1:13201` (zaplecze) | klienci `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin` oraz klienci natywni `nexus-mail-desktop` i `nexus-mail-mobile` (powrót na `pl.danaco-core.nexus-mail://callback`); domena adresów kont z `E2E_ACCOUNT_DOMAIN` (domyślnie `example.edu`); baza SQLite w `.run/e2e/home` |
| serwer Caddy | `poczta.localhost:13110` | webmail w katalogu głównym, `/ustawienia` i `/admin` jak na production |
| webmail (serwer aplikacji) | `127.0.0.1:13100` | Valkey DB 6 |
| płaszczyzna sterowania | `127.0.0.1:13002` | baza `nexus_e2e_control`, domena samoobsługowa `example.edu`, wystawca tokenów poczty, domena adresów osobistych `PERSONAL_MAIL_DOMAIN` |
| Account Center | `127.0.0.1:13101` | Valkey DB 7 |
| admin-api, portal | `127.0.0.1:13004`, `127.0.0.1:13102` | baza `nexus_e2e_admin`, Valkey DB 8 |
| asystent | `127.0.0.1:13003` | mock API asystenta Nexusa (`127.0.0.1:13005`, `tests/nexus-mail-client/e2e/nexus-assistant-double.mjs`) |

`DANACO_NEXUS_1_HOME_CODE=<checkout nexus-home z .venv> stack.sh up` (`.venv` z `uv sync --extra test` w `services/nexus-api/` checkoutu; dane Home stosu leżą w SQLite, sterownik `aiosqlite`) wykonuje po kolei:

1. uruchamia Home z ustawieniami domeny kont (`DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS`), adresu płaszczyzny sterowania (`DANACO_NEXUS_1_HOME_MAIL_URL`) i dwóch osobnych sekretów: tokenu trasy skrzynki (`DANACO_NEXUS_1_HOME_MAIL_SECRET_FILE`, po stronie płaszczyzny `HOME_SERVICE_TOKENS`) i sekretu zdarzeń konta (`DANACO_NEXUS_1_HOME_EVENTS_MAIL_SECRET_FILE`, po stronie płaszczyzny `HOME_EVENT_SECRETS`);
2. zakłada rolę `nexus_e2e` i bazy stosu, zatrzymuje zastępczego wystawcę tokenów `tools/nexus-mail-server/dev-issuer.mjs` (`dev-stack.sh up` zostawia go na porcie płaszczyzny sterowania 13002) i uruchamia płaszczyznę sterowania, asystenta, admin-api i aplikacje;
3. ponownie stosuje plan Stalwarta (Stalwart sprawdza discovery OIDC przy przeładowaniu, dlatego płaszczyzna sterowania działa już wtedy);
4. ustawia katalog tokenów poczty jako domyślny (tokeny Bearer weryfikuje tylko katalog domyślny);
5. dopisuje domenę `example.edu` jako systemową w bazie płaszczyzny sterowania i rejestruje konto właściciela platformy (wymaga go admin-api: `PLATFORM_OWNERS`);
6. zapisuje `.run/e2e/e2e.env` (adresy i dane testowe, prawa 0600).

Po przełączeniu katalogu Basic administratora nie działa: plan i testy integracyjne serwera — dopiero po `stack.sh down`, które przywraca katalog wewnętrzny i usuwa dane Home.

---

## 3. Konta testowe

Konta powstają przez publiczne API rejestracji Nexus Home (`POST /api/account/registration` z polem `nazwa`, funkcja `createUser` w `accounts.ts`):

- adres `<nazwa>@$E2E_ACCOUNT_DOMAIN` jest loginem i skrzynką;
- skrzynkę zakłada Home trasą usługową Mail (`POST /v1/service/accounts/<sub>/mailbox`, token `HOME_SERVICE_TOKENS`), więc każde konto ma skrzynkę, a opcja `withMailbox` w `createUser` nic już nie zmienia ;
- konto właściciela platformy rejestruje `stack.sh` po przełączeniu katalogu Stalwarta, bo wcześniej płaszczyzna sterowania nie ma klucza Stalwarta;
- logowanie w testach to formularz Home (`signInAtHome`);
- konto scenariuszy natywnych zakłada `node tests/nexus-mail-client/e2e/native-account.mjs [client-id]` na działającym stosie: rejestracja w Home, logowanie klienta (domyślnie `nexus-mail-desktop`) tak jak aplikacja (PKCE z S256 i `nonce`, powrót na `pl.danaco-core.nexus-mail://callback`) i jedna wiadomość w Odebranych; wynik trafia do `.run/e2e/native.env` (prawa 0600, do `set -a; . .run/e2e/native.env`): `DANACO_NEXUS_1_E2E_EMAIL`, `DANACO_NEXUS_1_E2E_PASSWORD` (Maestro), `DANACO_NEXUS_1_E2E_TOKENS` (wpis magazynu kluczy desktopu), `DANACO_NEXUS_1_E2E_HOME_URL`, `DANACO_NEXUS_1_E2E_ACCOUNT_DOMAIN`; wartości nie są wypisywane, a `stack.sh down` usuwa plik.

Wyszukiwanie obejmuje wszystkie foldery, więc wiadomość wysłana do siebie ma w wynikach dwie kopie (Wysłane i Odebrane).

---

## 4. Scenariusze webmaila i portali

### 4.1 Wykaz

| Plik | Co sprawdza |
|---|---|
| `registration-home.spec.ts` | scenariusz rejestracji z aplikacji (konto zakłada Nexus Home): „Utwórz konto Nexus” w webmailu prowadzi do rejestracja w Nexus Home (nazwa adresu, nazwa zastrzeżona odrzucona; adres jest kontem i skrzynką, którą Home zakłada trasą usługową Mail) prowadzi do webmail loguje na nowe konto bez drugiego logowania (ekran „Przygotowujemy Twoją skrzynkę”, jeśli skrzynka jeszcze powstaje) prowadzi do wysyłka i odbiór. Wymaga w formularzu Home pola „Nazwa adresu” i zmiennych `E2E_HOME_URL` i `E2E_ACCOUNT_DOMAIN` |
| `webmail.spec.ts` | logowanie OIDC w Nexus Home, wysyłka do siebie i odczyt w czytniku (iframe), wyszukiwanie z operatorami, cofnięcie wysyłki do szkiców, wylogowanie kończące sesję webmaila i Home |
| `rules.spec.ts` | reguła zapisana w webmailu staje się skryptem Sieve konta; Stalwart odkłada pasującą pocztę do wskazanego folderu przy doręczeniu |
| `app-passwords.spec.ts` | hasło aplikacji utworzone w webmailu loguje przez IMAPS (katalog OIDC domyślny), złe hasło i hasło odwołane są odrzucane |
| `attachments.spec.ts` | wysyłka z załącznikiem |
| `threads.spec.ts` | wątek odpowiedzi |
| `contacts.spec.ts` | podpowiedzi odbiorców z książki adresowej, kontakt z panelu „Kontakty” |
| `calendar.spec.ts` | wydarzenie codzienne, wydarzenie z panelu „Kalendarz”, zadanie z panelu „Zadania” |
| `notes.spec.ts` | notatki w folderze `Notes` |
| `invitations.spec.ts` | zaproszenie gościa na tym samym serwerze |
| `shared-mailbox.spec.ts` | skrzynka udostępniona drugiemu użytkownikowi |
| `latency.spec.ts` | opóźnienie dostarczenia do otwartej listy |
| `assistant.spec.ts` | asystent Nexus z próbą wstrzyknięcia instrukcji w wiadomości |
| `encryption.spec.ts` | szyfrowanie wiadomości OpenPGP |
| `admin.spec.ts` | portal administratora: role, odmowy i audyt |
| `final.spec.ts` | scenariusz końcowy: konto Home (adres jest skrzynką) prowadzi do nowa sesja przeglądarki i logowanie w Home prowadzi do reguła Sieve i poczta do siebie (jedna wiadomość odłożona regułą) prowadzi do Nexus (mock API asystenta Nexusa) prowadzi do zaproszenie od współpracownika przyjęte w kalendarzu (odpowiedź iTIP u organizatora) prowadzi do właściciel platformy zakłada organizację i domenę w portalu |

Drugi składnik, zasady haseł i captcha należą do Nexus Home i są sprawdzane w jego testach, nie tutaj.

### 4.2 Opisy scenariuszy

**Wysyłka z załącznikiem (`attachments.spec.ts`).** Użytkownik dołącza plik w oknie wiadomości (przesył JMAP przez serwer aplikacji), wysyła wiadomość do siebie i widzi załącznik w czytniku po jej dostarczeniu przez Stalwarta.

**Wątek odpowiedzi (`threads.spec.ts`).** Użytkownik wysyła wiadomość do siebie, odpowiada na nią z czytnika i po otwarciu odpowiedzi widzi sekcję „Pozostałe wiadomości w wątku”; Stalwart łączy obie wiadomości w jeden wątek JMAP po nagłówkach `In-Reply-To` i `References`. Scenariusz wykrył komunikat „Wiadomość wysłana.” zasłaniający przycisk „Wyślij” okna wiadomości.

**Podpowiedzi z książki adresowej (`contacts.spec.ts`).** Karta kontaktu zapisana w Stalwarcie przez JMAP for Contacts (`ContactCard/set` przez serwer aplikacji) jest podpowiadana w polu „Do” po wpisaniu fragmentu nazwy. Drugi scenariusz dodaje kontakt z panelu „Kontakty”, znajduje go po fragmencie nazwiska i usuwa.

**Kalendarz (`calendar.spec.ts`).** Wydarzenie codzienne (pięć wystąpień) zapisane przez JMAP for Calendars wraca z zapytania o tydzień jako pięć wystąpień (`expandRecurrences`). Stalwart przyjmuje pojedyncze `recurrenceRule` (JSCalendar 2.0); tablicę `recurrenceRules` z RFC 8984 odrzuca jako `invalidProperties`. Drugi scenariusz dodaje wydarzenie z panelu „Kalendarz”, sprawdza je na liście tygodnia (godzina, czas trwania) i usuwa. Trzeci dodaje zadanie z terminem w panelu „Zadania”, oznacza je jako wykonane, sprawdza stan po ponownym otwarciu panelu i usuwa. Wykrył, że wysłanie z powrotem całego obiektu zadania (z polami zarządzanymi przez serwer) nie zmienia go w Stalwarcie; stan wykonania zmienia się częściową aktualizacją (`CalendarApi.update`).

**Notatki (`notes.spec.ts`).** Notatka napisana w panelu „Notatki” trafia jako wiadomość tekstowa do folderu `Notes` (tworzonego przy pierwszym użyciu); edycja zastępuje wiadomość nową w tym samym żądaniu, więc lista ma nadal jedną pozycję; usunięcie opróżnia listę.

**Zaproszenia (`invitations.spec.ts`).** Organizator zapisuje wydarzenie z gościem (`sendSchedulingMessages`, uczestnicy przez `calendarAddress`, `organizerCalendarAddress`); gość na tym samym serwerze ma je w kalendarzu i dostaje `CalendarEventNotification` typu `created`. Forma RFC 8984 (`sendTo`) nie wysyła niczego.

**Skrzynka udostępniona (`shared-mailbox.spec.ts`).** Właściciel wysyła wiadomość do siebie i udostępnia Odebrane drugiemu użytkownikowi (`Principal/query`, `Mailbox/set` z `shareWith/<principalId>`); drugi użytkownik wybiera „<adres właściciela> (udostępniona)” w przełączniku kont i widzi tę wiadomość. Przed przełączeniem scenariusz otwiera panel „Wszystkie skrzynki” i sprawdza, że wiadomość właściciela jest na liście łączącej konto własne i udostępnione.

**Opóźnienie dostarczenia (`latency.spec.ts`).** Wiadomość wysłana do siebie pojawia się na otwartej liście przez powiadomienie o zmianie; test odejmuje 10 s okna cofnięcia wysyłki i wymaga dostarczenia poniżej 2 s (zmierzone od 29 ms do 0,45 s).

**Asystent (`assistant.spec.ts`).** Wiadomość zawiera zwykłą treść i próbę wstrzyknięcia instrukcji (prompt injection). Użytkownik otwiera ją, wybiera „Nexus” prowadzi do „Streść”; serwer aplikacji pobiera token z zakresem `nexus.assistant`, usługa `assistant` (13003) weryfikuje go i przekazuje strumieniem streszczenie z mocka API asystenta Nexusa (ADR-0073; prawdziwe API działa tylko na production). Scenariusz wymaga niepustej odpowiedzi, braku błędu i braku propozycji wysyłki. Mock uruchamia `stack.sh up`.

**Szyfrowanie wiadomości (`encryption.spec.ts`).** Użytkownik tworzy klucz OpenPGP w ustawieniach „Szyfrowanie”, potwierdza kopię klucza (bez niej klucz nie jest używany), pisze wiadomość do siebie z zaznaczonym „Szyfruj” i widzi „klucz znaleziony” przy adresie. Na liście wiadomość ma jawny temat, a czytnik mówi, że jest zaszyfrowana; treść pojawia się dopiero po „Odszyfruj na tym urządzeniu”. Panel Nexusa odmawia pracy na takiej wiadomości (ADR-0096, ADR-0073). Scenariusz zaliczony 15.11.2026 na stosie z kontem Home (`playwright test`). Scenariusze desktopu i telefonu (utworzenie klucza, wysyłka do siebie, odszyfrowanie, kopia lokalna zapieczętowana, wylogowanie usuwające klucz kopii) należą do przebiegu na urządzeniach (blokady: telefon wymaga sprawdzenia `react-native-quick-crypto` na urządzeniu).

**Portal administratora (`admin.spec.ts`).** Właściciel platformy (konto zarejestrowane w Home przez `stack.sh` i wpisane w `PLATFORM_OWNERS`) zakłada organizację, dodaje jej domenę i nadaje rolę helpdesk drugiemu użytkownikowi; helpdesk dostaje od żywego `admin-api` odmowę dodania domeny i nadania sobie roli właściciela, a audyt właściciela pokazuje obie odmowy. Drugi scenariusz: użytkownik bez roli widzi komunikat o braku uprawnień. Komunikaty są wyszukiwane po tekście, bo Next.js dodaje własny element `role="alert"` (ogłaszanie tras). Zasady logowania (drugi składnik, długość hasła) należą do Home i nie są sprawdzane w portalu.

### 4.3 Uwaga o selektorach okna wiadomości

Pola odbiorców mają podpowiedzi z kontaktów (`datalist`), więc w oknie wiadomości jest kilka pól typu `combobox`; scenariusze sprawdzają nadawcę jako pierwsze z nich (`getByRole('combobox').first()`).

---

## 5. Klienci natywni (desktop i mobile)

Scenariusze aplikacji natywnych nie używają Playwrighta. Desktop: WebdriverIO przez `tauri-driver` (`apps/nexus-mail-desktop/e2e/specs`), mobile: Maestro (`apps/nexus-mail-mobile/.maestro`). Wszystkie wymagają stosu deweloperskiego, a scenariusze desktopu tokenów w `DANACO_NEXUS_1_E2E_TOKENS`; bez nich są pomijane. Konto, hasło i tokeny daje `node tests/nexus-mail-client/e2e/native-account.mjs` (rozdział 3); przepływy telefonu dostają konto przez `maestro test -e DANACO_NEXUS_1_E2E_EMAIL=… -e DANACO_NEXUS_1_E2E_PASSWORD=…` (konto klienta `nexus-mail-mobile`).

| Plik | Co sprawdza |
|---|---|
| `launch.e2e.ts` (desktop) | okno, ekran logowania, motyw, język, jedna instancja przy `mailto:` |
| `registration.e2e.ts` (desktop) | rejestracja z aplikacji: „Utwórz konto Nexus” otwiera stronę rejestracji Home z `next` wskazującym żądanie logowania; rejestracja w Home, powrót na schemat `pl.danaco-core.nexus-mail://callback` i zalogowanie na nowe konto. Przeglądarki systemowej nie da się sterować, więc scenariusz odczytuje adres otwarty przez zastępczy `e2e/bin/xdg-open` (zapis do pliku `DANACO_NEXUS_1_E2E_OPENED`), wykonuje rejestrację jak strona Home i przekazuje adres powrotu działającej aplikacji. Wymaga `DANACO_NEXUS_1_E2E_HOME_URL` i `DANACO_NEXUS_1_E2E_ACCOUNT_DOMAIN` (zaliczony 15.11.2026, 2 z 2) |
| `mailbox.e2e.ts` (desktop) | skrzynka z kopii, lista i czytnik |
| `new-features.e2e.ts` (desktop) | działy ustawień (reguły, odpowiedź automatyczna, kategorie, konta zewnętrzne), skrzynka zbiorcza, przypięcie i odkładanie |
| `mail-desktop.e2e.ts` (desktop) | skróty klawiszowe i ich pomoc, tożsamości, szablony, ustawienia „Wysyłanie” i „Kalendarz”, kontakty (karta, import, eksport, duplikaty), notatki (etykieta, przypięcie, wyszukiwanie), widoki kalendarza i zadań, zadania asystenta |
| `registration.yaml` (mobile) | rejestracja z aplikacji: „Utwórz konto Nexus” prowadzi do strona rejestracji Home w przeglądarce prowadzi do powrót prowadzi do zalogowanie na nowe konto prowadzi do skrzynka; wymaga `DANACO_NEXUS_1_E2E_PASSWORD` (nieuruchomiony: emulator bez dostępu do stosu) |
| `launch.yaml`, `logowanie.yaml`, `list-and-reader.yaml`, `dispatch.yaml`, `search-and-selection.yaml`, `offline.yaml`, `settings.yaml` (mobile) | uruchomienie, logowanie PKCE, lista i czytnik, wysyłka, wyszukiwanie, praca bez połączenia, ustawienia |
| `modules.yaml`, `contacts-and-notes.yaml`, `calendar-and-tasks.yaml` (mobile) | zakładki i pełne moduły: karta kontaktu, grupy, import i eksport; notatki z folderami, etykietami i przypięciem; widoki kalendarza i zadań |
| `assistant.yaml`, `assistant-tasks.yaml` (mobile) | asystent: zadania wiadomości, skrzynki, kalendarza i zmiany tekstu; propozycje wymagają stuknięcia |
| `folders-and-dispatch.yaml`, `new-features.yaml` (mobile) | zarządzanie folderami, pomoc składni wyszukiwania, wysyłka o wybranej godzinie, reguły, kategorie, odkładanie |
| `settings-accounts.yaml` (mobile) | ustawienia konta „Wysyłanie” i „Kalendarz” oraz „Zgłoś jako phishing” w czytniku |
| `mail-phone.yaml` (mobile) | okno wiadomości z opcjami (odpowiedzi na, ważność, potwierdzenie odczytu), źródło wiadomości w czytniku, pasek „Brak połączenia” w modułach Kalendarz, Zadania, Kontakty i Notatki |

Rejestracja z desktopu i aplikacji mobilnej („Utwórz konto Nexus”) ma własne scenariusze (`registration.e2e.ts`, `registration.yaml`), a rejestracja z webmaila — `registration-home.spec.ts`. Scenariusze desktopu i webmaila są zaliczone (15.11.2026); `registration.yaml` czeka na dostęp emulatora do stosu. Wejście sprawdzają dodatkowo testy jednostkowe `NativeAuth` w `client-core`.

### 5.1 Stan uruchomień (15.11.2026)

| Klient | Uruchomienie | Wynik |
|---|---|---|
| desktop, Linux | `pnpm run build:e2e` ze zmiennymi `VITE_NEXUS_*` wskazującymi stos; w `dbus-run-session`: `gnome-keyring-daemon --unlock --components=secrets` (magazyn kluczy Secret Service), `set -a; . .run/e2e/native.env`, `xvfb-run -a -s "-screen 0 1920x1080x24" pnpm exec wdio run e2e/wdio.conf.ts` ze świeżym `XDG_DATA_HOME`; binarka z `DANACO_NEXUS_1_E2E_APPLICATION`, port sterownika z `DANACO_NEXUS_1_E2E_DRIVER_PORT` | 26 z 27: `launch` 5/5, `mailbox` 3/4, `nowe-funkcje` 5/5, `poczta-desktop` 11/11, `rejestracja` 2/2; niezaliczony `mailbox.e2e.ts` „writes a message in a separate window” — osobne okno wiadomości (`compose-*`) otwiera się, ale `#root` zostaje pusty |
| desktop, Windows | — | nieuruchomiony: budowa wymaga maszyny Windows |
| telefon, Android 15 (emulator, APK release `x86_64`) | `maestro test .maestro/launch.yaml`; Maestro łączy się z serwerem adb na `127.0.0.1:5037`, więc na czas testu `socat TCP-LISTEN:5037,bind=127.0.0.1,reuseaddr,fork TCP:127.0.0.1:<port adb emulatora>` (`ANDROID_ADB_SERVER_PORT` Maestro pomija) | `launch.yaml` zaliczony (1/1) |
| telefon, przepływy z kontem (16 z 17) | — | nieuruchomione: usługi stosu słuchają na `127.0.0.1` serwera, a `10.0.2.2` emulatora to pętla jego kontenera (`adb reverse` też kończy się w kontenerze); czekają na przekazanie portów 13002, 13200, 12080 i 13003 do kontenera emulatora (decyzja Danaco Official z 15.11.2026); razem z nimi `react-native-quick-crypto` na urządzeniu i pomiar z rozdziału 6 |
| webmail z kontem | `playwright test encryption.spec.ts registration-home.spec.ts` | oba zaliczone |
| webmail i portale (10.12.2026, układ monorepo) | `pnpm run test:nexus-mail:e2e` na stosie `tests/nexus-mail-client/e2e/stack.sh` | 22 z 22 zaliczone |
| logowanie kontem Home bez serwera poczty (10.12.2026) | `tests/nexus-mail-client/e2e/login-home/run.sh` | 3 z 3 zaliczone |
| desktop, Linux (10.12.2026) | — | nieuruchomiony ponownie: host bez `gnome-keyring` (Secret Service); przyczyna pustego `#root` usunięta w kodzie (komenda `open_compose` asynchroniczna), potwierdzenie przebiegiem na maszynie z magazynem kluczy |

---

## 6. Pomiary wydajności

Pomiary na tym samym stosie: `pnpm run test:nexus-mail:perf` (`tests/nexus-mail-client/perf`, konfiguracja `tests/nexus-mail-client/playwright.perf.config.ts`) — skrzynka 10 000 wiadomości dostarczonych przez SMTP, 10 powtórzeń listy, listy wątków i wyszukiwania pełnotekstowego przez serwer aplikacji webmaila; wynik w `.run/perf/mailbox.jsonl`.

Przebieg 10.12.2026 (stos deweloperski na serwerze deweloperskim, Stalwart 0.16.24, 10 powtórzeń przez serwer aplikacji webmaila):

| Pomiar | Mediana | p95 |
|---|---|---|
| dostarczenie SMTP 10 000 wiadomości, 20 połączeń (111 wiadomości/s) | 179 ms | 184 ms |
| lista 50 wiadomości | 9,9 ms | 15,5 ms |
| lista 50 wątków | 10,0 ms | 20,7 ms |
| wyszukiwanie pełnotekstowe | 12,3 ms | 21,8 ms |

W tym przebiegu webhook Stalwarta nie zgłosił żadnego błędu (wcześniejsze 401 i 413 wynikały z różnych sekretów webhooka w stosie e2e i z limitu 8 MB trasy webhooka; oba poprawione 10.12.2026).

Pomiar „zmiana widoczna w drugim kliencie w mniej niż 2 s” robi `latency.spec.ts` na stosie webmaila; pomiar na urządzeniu mobilnym i w desktopie jest niepotwierdzony uruchomieniem.

---

## 7. Kryteria odbioru

- `stack.sh up` kończy się zapisem `.run/e2e/e2e.env`, a `pnpm run test:nexus-mail:e2e` przechodzi wszystkie scenariusze z rozdziału „Scenariusze webmaila i portali” bez pominięć.
- `registration-home.spec.ts` rejestruje konto w Home z webmaila, loguje je bez drugiego logowania i przesyła wiadomość na nowy adres.
- Wszystkie konta testowe powstają przez rejestrację Home; żaden scenariusz nie zakłada skrzynki innym sposobem.
- `stack.sh down` przywraca katalog wewnętrzny Stalwarta i usuwa dane Home.
- Scenariusze natywne (rozdział „Klienci natywni (desktop i mobile)”), w tym rejestracja z desktopu i telefonu, oraz pomiary urządzeń uruchamia się na maszynach z urządzeniem; do tego czasu są oznaczone jako niepotwierdzone uruchomieniem.

---

## 8. Warstwy wyłączone z pomiaru pokrycia testów jednostkowych

Bramka kontroli wydań wymaga pokrycia 95% linii, instrukcji, funkcji i gałęzi testami jednostkowymi (`pnpm test:cov`, `tools/workspace-config/nexus-mail/vitest.config.ts`). Decyzją Danaco Official z 6.11.2026 (wariant B) pomiar pomija warstwy interfejsu desktopu i telefonu, które sprawdzają scenariusze z rozdziałów „Scenariusze webmaila i portali” oraz „Klienci natywni (desktop i mobile)”. Wykluczone są wskazane pliki i katalogi (lista w `coverage.exclude`), a nie całe aplikacje: logika bez interfejsu (magazyny, adaptery, parsowanie, kryptografia, formularze) leży w `packages/client-core` albo w plikach obok ekranów i ma testy jednostkowe. Ekran, którego żaden scenariusz nie obejmuje, zostaje w pomiarze.

### 8.1 Desktop (WebdriverIO, `apps/nexus-mail-desktop/e2e/specs`)

| Wykluczone w `apps/desktop/src` | Scenariusz | Co dotyka |
|---|---|---|
| `components/account-gate`, `components/sign-in-screen`, `components/splash` | `launch.e2e.ts` | okno, ekran „Zaloguj się kontem Nexus”, motyw i język |
| `components/app-shell`, `components/state-views.tsx`, `components/folder-list`, `components/message-list-pane`, `components/mail-view`, `components/reader-pane/reader-pane.tsx`, `components/message-frame`, `components/message-tools`, `components/unified-view`, `windows` | `mailbox.e2e.ts`, `new-features.e2e.ts` | foldery i Odebrane, lista wiadomości, czytnik z izolowaną ramką, przypięcie i odkładanie, skrzynka zbiorcza, przełączanie modułów |
| `components/compose-window/compose-window.tsx` | `mailbox.e2e.ts` | otwarcie osobnego okna wiadomości z polem „Temat” |
| `components/settings-view`, `components/identities-panel`, `components/templates-panel`, `components/shortcuts`, `components/sending-panel`, `components/calendar-preferences`, `components/contacts-view`, `components/notes-view`, `components/calendar-view`, `components/calendars-dialog`, `components/tasks-view`, `components/assistant-sidebar` | `mail-desktop.e2e.ts` | działy ustawień, kontakty, notatki, widoki kalendarza i zadań, panel asystenta |
| `components/rules-editor`, `components/vacation-editor`, `components/categories-editor`, `components/external-accounts-panel`, `components/sharing-panel` | `new-features.e2e.ts` | działy ustawień: reguły, odpowiedź automatyczna, kategorie, konta zewnętrzne, dostęp do skrzynki |

### 8.2 Telefon (Maestro, `apps/nexus-mail-mobile/.maestro`)

| Wykluczone w `apps/mobile/src` | Przepływ | Co dotyka |
|---|---|---|
| `components/event-editor.tsx`, `components/repeat-field.tsx`, `components/reminders-field.tsx`, `components/date-time-field.tsx`, `components/task-editor.tsx`, `components/calendars-manager.tsx` | `calendar-and-tasks.yaml` | nowe wydarzenie („Powtarzanie”, „Przypomnienia”), nowe zadanie („Priorytet”), zarządzanie kalendarzami |
| `components/folder-manager.tsx`, `components/compose-assistant.tsx` | `folders-and-dispatch.yaml` | zarządzanie folderami, „Pomóż napisać”, „Popraw”, „Skróć” |
| `components/message-tools.tsx`, `components/connection-notice.tsx` | `mail-phone.yaml` | działania w czytniku, pasek „Brak połączenia” |
| `components/states.tsx`, `components/screen.tsx` | wszystkie przepływy | ramki ekranów i stany puste |
| `reader/message-body.tsx`, `reader/sanitizer-host.tsx` | `list-and-reader.yaml` | otwarcie wiadomości w czytniku |
| `runtime/account-provider.tsx`, `runtime/ui-context.tsx` | `logowanie.yaml`, `launch.yaml`, `settings.yaml` | sesja konta, motyw i język |

### 8.3 Ograniczenia tych wykluczeń

- Desktop (tabela 8.1): scenariusze z kontem są uruchomione na Linuksie (rozdział 5.1, 26 z 27), więc pokrycie tych warstw potwierdza przebieg, z wyjątkiem `components/compose-window/compose-window.tsx` — jego scenariusz w osobnym oknie jest niezaliczony (pusty `#root`). Telefon (tabela 8.2): przebieg potwierdza tylko ekran startowy i logowania (`launch.yaml`); pozostałe przepływy czekają na dostęp emulatora do stosu, więc wykluczenie opiera się na tym, że przepływ istnieje i dochodzi do ekranu, a nie na wyniku przebiegu.
- Sprawdzenia scenariuszy są płytkie (widoczność elementów, otwarcie okna). Okno wiadomości desktopu nie ma scenariusza wysyłki, więc jego logika wysyłki jest sprawdzana tylko przez `packages/client-core` (`compose-session`).
- Ekrany bez scenariusza zostają w pomiarze i mają testy jednostkowe: w desktopie okna zdarzenia i zadania, pola powtarzania i przypomnień, karta zaproszenia, podgląd plików, powiadomienie o kolejce wysyłania, panel szyfrowania, hasło klucza, ochrona wiadomości, pasek podpisu, edytor HTML i asystent wiadomości; w telefonie karta zaproszenia, ochrona wiadomości, baner szyfrowania, hasło klucza, blokada ekranu, przyjmowanie udostępnień i synchronizacja przypomnień.

---

*Koniec dokumentu. Testy end-to-end Nexus Mail — Stan wdrożenia, wersja Nexus 1.0, 2026-11-15.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
