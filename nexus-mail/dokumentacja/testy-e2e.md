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
| **Data** | 2026-11-06 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Testy end-to-end Nexus Mail (Playwright, WebdriverIO, Maestro) |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · osoba prowadząca kontrolę wydań |
| **Przeznaczenie** | Opisuje stos testowy, konta testowe i scenariusze end-to-end oraz sposób ich uruchomienia; na tej podstawie kontrola wydań uruchamia i ocenia testy. |
| **Zakres** | stos na żywych usługach, tworzenie kont, scenariusze webmaila, portalu i asystenta, testy klientów natywnych, pomiary wydajności |
| **Poza zakresem** | testy jednostkowe i komponentów (opis w README pakietów), testy serwera poczty ([serwer/tests](../serwer/tests/README.md)), drugi składnik, zasady haseł i captcha (testy Nexus Home) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [UX Nexus Mail](ux.md) · [Wdrożenie](deployment.md) · [Blokady](blokady.md) · [Scenariusze w repozytorium](../aplikacja/tests/e2e/README.md) |
| **Źródła normatywne** | `aplikacja/tests/e2e` (`stack.sh`, `accounts.ts`, scenariusze), `aplikacja/playwright.config.ts`, `serwer/scripts/e2e-stalwart.mjs`, `aplikacja/apps/desktop/e2e`, `aplikacja/apps/mobile/.maestro`, `aplikacja/vitest.config.ts` (wykluczenia z pomiaru, rozdział o warstwach wyłączonych z pomiaru pokrycia testów jednostkowych) |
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
6. [Pomiary wydajności](#6-pomiary-wydajności)
7. [Kryteria odbioru](#7-kryteria-odbioru)
8. [Warstwy wyłączone z pomiaru pokrycia testów jednostkowych](#8-warstwy-wyłączone-z-pomiaru-pokrycia-testów-jednostkowych)
   - [8.1 Desktop](#81-desktop-webdriverio-aplikacjaappsdesktope2especs)
   - [8.2 Telefon](#82-telefon-maestro-aplikacjaappsmobilemaestro)
   - [8.3 Ograniczenia tych wykluczeń](#83-ograniczenia-tych-wykluczeń)

---

## 1. Zestaw testowy i uruchomienie

Zestaw składa się ze scenariuszy w `aplikacja/tests/e2e`, konfiguracji `aplikacja/playwright.config.ts`, skryptu stosu `aplikacja/tests/e2e/stack.sh` i przełączników Stalwarta `serwer/scripts/e2e-stalwart.mjs`.

Testy end-to-end uruchamia lokalna kontrola wydań (`infrastruktura/deploy/wydania/aplikacja.sh`, ADR-0038); nie ma CI ani GitHub Actions.

```bash
cd serwer && scripts/dev-stack.sh up
cd ../aplikacja && NEXUS_HOME_KOD=<checkout nexus-home> tests/e2e/stack.sh up && pnpm test:e2e
tests/e2e/stack.sh down
```

Raport HTML: `aplikacja/.run/e2e/report`, ślady nieudanych testów: `.run/e2e/results`.

---

## 2. Stos

| Usługa | Adres | Uwagi |
|---|---|---|
| Stalwart, DNS, Mailpit (TLS), clamav-milter | stos serwera (`dev-stack.sh up`) | domena `example.edu` w katalogu OIDC |
| Nexus Home | `127.0.0.1:13200` (strony), `127.0.0.1:13201` (zaplecze) | klienci `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`; domena adresów kont z `E2E_ACCOUNT_DOMAIN` (domyślnie `example.edu`); baza SQLite w `.run/e2e/home` |
| serwer Caddy | `poczta.localhost:13110` | webmail w katalogu głównym, `/ustawienia` i `/admin` jak na production |
| webmail (serwer aplikacji) | `127.0.0.1:13100` | Valkey DB 6 |
| płaszczyzna sterowania | `127.0.0.1:13002` | baza `nexus_e2e_control`, domena samoobsługowa `example.edu`, wystawca tokenów poczty, domena adresów osobistych `PERSONAL_MAIL_DOMAIN` |
| Account Center | `127.0.0.1:13101` | Valkey DB 7 |
| admin-api, portal | `127.0.0.1:13004`, `127.0.0.1:13102` | baza `nexus_e2e_admin`, Valkey DB 8 |
| asystent | `127.0.0.1:13003` | atrapa API asystenta Nexusa (`127.0.0.1:13005`, `aplikacja/tests/e2e/nexus-assistant-double.mjs`) |

`NEXUS_HOME_KOD=<checkout nexus-home z .venv> stack.sh up` wykonuje po kolei:

1. uruchamia Home z ustawieniami domeny kont (`NEXUS_HOME_POCZTA_DOMENA_KONT`), adresu płaszczyzny sterowania (`NEXUS_HOME_MAIL_URL`) i dwóch osobnych sekretów: tokenu trasy skrzynki (`NEXUS_HOME_MAIL_SEKRET_PLIK`, po stronie płaszczyzny `HOME_SERVICE_TOKENS`) i sekretu zdarzeń konta (`NEXUS_HOME_ZDARZENIA_MAIL_SEKRET_PLIK`, po stronie płaszczyzny `HOME_EVENT_SECRETS`);
2. uruchamia płaszczyznę sterowania, asystenta, admin-api i aplikacje;
3. ponownie stosuje plan Stalwarta (Stalwart sprawdza discovery OIDC przy przeładowaniu, dlatego płaszczyzna sterowania działa już wtedy);
4. ustawia katalog tokenów poczty jako domyślny (tokeny Bearer weryfikuje tylko katalog domyślny);
5. dopisuje domenę `example.edu` jako systemową w bazie płaszczyzny sterowania i rejestruje konto właściciela platformy (wymaga go admin-api: `PLATFORM_OWNERS`);
6. zapisuje `.run/e2e/e2e.env` (adresy i dane testowe, prawa 0600).

Po przełączeniu katalogu Basic administratora nie działa: plan i testy integracyjne serwera — dopiero po `stack.sh down`, które przywraca katalog wewnętrzny i usuwa dane Home.

---

## 3. Konta testowe

Konta powstają przez publiczne API rejestracji Nexus Home (`POST /api/konto/rejestracja` z polem `nazwa`, funkcja `createUser` w `accounts.ts`):

- adres `<nazwa>@$E2E_ACCOUNT_DOMAIN` jest loginem i skrzynką;
- skrzynkę zakłada Home trasą usługową Mail (`POST /v1/service/accounts/<sub>/mailbox`, token `HOME_SERVICE_TOKENS`), więc każde konto ma skrzynkę, a opcja `withMailbox` w `createUser` nic już nie zmienia ;
- konto właściciela platformy rejestruje `stack.sh` po przełączeniu katalogu Stalwarta, bo wcześniej płaszczyzna sterowania nie ma klucza Stalwarta;
- logowanie w testach to formularz Home (`signInAtHome`).

Wyszukiwanie obejmuje wszystkie foldery, więc wiadomość wysłana do siebie ma w wynikach dwie kopie (Wysłane i Odebrane).

---

## 4. Scenariusze webmaila i portali

### 4.1 Wykaz

| Plik | Co sprawdza |
|---|---|
| `rejestracja-home.spec.ts` | scenariusz rejestracji z aplikacji (konto zakłada Nexus Home): „Utwórz konto Nexus” w webmailu → rejestracja w Nexus Home (nazwa adresu, nazwa zastrzeżona odrzucona; adres jest kontem i skrzynką, którą Home zakłada trasą usługową Mail) → webmail loguje na nowe konto bez drugiego logowania (ekran „Przygotowujemy Twoją skrzynkę”, jeśli skrzynka jeszcze powstaje) → wysyłka i odbiór. Wymaga w formularzu Home pola „Nazwa adresu” i zmiennych `E2E_HOME_URL` i `E2E_ACCOUNT_DOMAIN` |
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
| `final.spec.ts` | scenariusz końcowy: konto Home (adres jest skrzynką) → nowa sesja przeglądarki i logowanie w Home → reguła Sieve i poczta do siebie (jedna wiadomość odłożona regułą) → Nexus (atrapa API asystenta Nexusa) → zaproszenie od współpracownika przyjęte w kalendarzu (odpowiedź iTIP u organizatora) → właściciel platformy zakłada organizację i domenę w portalu |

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

**Asystent (`assistant.spec.ts`).** Wiadomość zawiera zwykłą treść i próbę wstrzyknięcia instrukcji (prompt injection). Użytkownik otwiera ją, wybiera „Nexus” → „Streść”; serwer aplikacji pobiera token z zakresem `nexus.assistant`, usługa `assistant` (13003) weryfikuje go i przekazuje strumieniem streszczenie z atrapy API asystenta Nexusa (ADR-0073; prawdziwe API działa tylko na production). Scenariusz wymaga niepustej odpowiedzi, braku błędu i braku propozycji wysyłki. Atrapę uruchamia `stack.sh up`.

**Szyfrowanie wiadomości (`encryption.spec.ts`).** Użytkownik tworzy klucz OpenPGP w ustawieniach „Szyfrowanie”, potwierdza kopię klucza (bez niej klucz nie jest używany), pisze wiadomość do siebie z zaznaczonym „Szyfruj” i widzi „klucz znaleziony” przy adresie. Na liście wiadomość ma jawny temat, a czytnik mówi, że jest zaszyfrowana; treść pojawia się dopiero po „Odszyfruj na tym urządzeniu”. Panel Nexusa odmawia pracy na takiej wiadomości (ADR-0096, ADR-0073). Scenariusz jest napisany, ale nie był uruchamiany w etapie realizacji (uruchomienia testów były wyłączone); do uruchomienia przy pierwszym przebiegu kontroli. Scenariusze desktopu i telefonu (utworzenie klucza, wysyłka do siebie, odszyfrowanie, kopia lokalna zapieczętowana, wylogowanie usuwające klucz kopii) należą do przebiegu na urządzeniach ([blokady](blokady.md): telefon wymaga sprawdzenia `react-native-quick-crypto` na urządzeniu).

**Portal administratora (`admin.spec.ts`).** Właściciel platformy (konto zarejestrowane w Home przez `stack.sh` i wpisane w `PLATFORM_OWNERS`) zakłada organizację, dodaje jej domenę i nadaje rolę helpdesk drugiemu użytkownikowi; helpdesk dostaje od żywego `admin-api` odmowę dodania domeny i nadania sobie roli właściciela, a audyt właściciela pokazuje obie odmowy. Drugi scenariusz: użytkownik bez roli widzi komunikat o braku uprawnień. Komunikaty są wyszukiwane po tekście, bo Next.js dodaje własny element `role="alert"` (ogłaszanie tras). Zasady logowania (drugi składnik, długość hasła) należą do Home i nie są sprawdzane w portalu.

### 4.3 Uwaga o selektorach okna wiadomości

Pola odbiorców mają podpowiedzi z kontaktów (`datalist`), więc w oknie wiadomości jest kilka pól typu `combobox`; scenariusze sprawdzają nadawcę jako pierwsze z nich (`getByRole('combobox').first()`).

---

## 5. Klienci natywni (desktop i mobile)

Scenariusze aplikacji natywnych nie używają Playwrighta. Desktop: WebdriverIO przez `tauri-driver` (`aplikacja/apps/desktop/e2e/specs`), mobile: Maestro (`aplikacja/apps/mobile/.maestro`). Wszystkie wymagają stosu deweloperskiego, a scenariusze desktopu tokenów w `NEXUS_E2E_TOKENS`; bez nich są pomijane.

| Plik | Co sprawdza |
|---|---|
| `launch.e2e.ts` (desktop) | okno, ekran logowania, motyw, język, jedna instancja przy `mailto:` |
| `rejestracja.e2e.ts` (desktop) | rejestracja z aplikacji: „Utwórz konto Nexus” otwiera stronę rejestracji Home z `next` wskazującym żądanie logowania; rejestracja w Home, powrót na schemat `pl.danaco-core.nexus-mail://callback` i zalogowanie na nowe konto. Przeglądarki systemowej nie da się sterować, więc scenariusz zapisuje wywołanie wtyczki otwierającej adresy, wykonuje rejestrację jak strona Home i przekazuje adres powrotu działającej aplikacji. Wymaga `NEXUS_E2E_HOME_URL` i `NEXUS_E2E_ACCOUNT_DOMAIN` (napisany, nieuruchomiony) |
| `mailbox.e2e.ts` (desktop) | skrzynka z kopii, lista i czytnik |
| `nowe-funkcje.e2e.ts` (desktop) | działy ustawień (reguły, odpowiedź automatyczna, kategorie, konta zewnętrzne), skrzynka zbiorcza, przypięcie i odkładanie |
| `poczta-desktop.e2e.ts` (desktop) | skróty klawiszowe i ich pomoc, tożsamości, szablony, ustawienia „Wysyłanie” i „Kalendarz”, kontakty (karta, import, eksport, duplikaty), notatki (etykieta, przypięcie, wyszukiwanie), widoki kalendarza i zadań, zadania asystenta |
| `rejestracja.yaml` (mobile) | rejestracja z aplikacji: „Utwórz konto Nexus” → strona rejestracji Home w przeglądarce → powrót → zalogowanie na nowe konto → skrzynka; wymaga `NEXUS_E2E_PASSWORD` (napisany, nieuruchomiony) |
| `launch.yaml`, `logowanie.yaml`, `lista-i-czytnik.yaml`, `wysylka.yaml`, `wyszukiwanie-i-zaznaczanie.yaml`, `offline.yaml`, `ustawienia.yaml` (mobile) | uruchomienie, logowanie PKCE, lista i czytnik, wysyłka, wyszukiwanie, praca bez połączenia, ustawienia |
| `moduly.yaml`, `kontakty-i-notatki.yaml`, `kalendarz-i-zadania.yaml` (mobile) | zakładki i pełne moduły: karta kontaktu, grupy, import i eksport; notatki z folderami, etykietami i przypięciem; widoki kalendarza i zadań |
| `asystent.yaml`, `asystent-zadania.yaml` (mobile) | asystent: zadania wiadomości, skrzynki, kalendarza i zmiany tekstu; propozycje wymagają stuknięcia |
| `foldery-i-wysylka.yaml`, `nowe-funkcje.yaml` (mobile) | zarządzanie folderami, pomoc składni wyszukiwania, wysyłka o wybranej godzinie, reguły, kategorie, odkładanie |
| `ustawienia-konta.yaml` (mobile) | ustawienia konta „Wysyłanie” i „Kalendarz” oraz „Zgłoś jako phishing” w czytniku |
| `poczta-telefon.yaml` (mobile) | okno wiadomości z opcjami (odpowiedzi na, ważność, potwierdzenie odczytu), źródło wiadomości w czytniku, pasek „Brak połączenia” w modułach Kalendarz, Zadania, Kontakty i Notatki |

Rejestracja z desktopu i aplikacji mobilnej („Utwórz konto Nexus”) ma własne scenariusze (`rejestracja.e2e.ts`, `rejestracja.yaml`), a rejestracja z webmaila — `rejestracja-home.spec.ts`. Wszystkie trzy są napisane i nieuruchomione; uruchomi je pierwszy przebieg kontroli. Wejście sprawdzają dodatkowo testy jednostkowe `NativeAuth` w `client-core`.

---

## 6. Pomiary wydajności

Pomiary na tym samym stosie: `pnpm test:perf` (`tests/perf`, konfiguracja `playwright.perf.config.ts`) — skrzynka 10 000 wiadomości dostarczonych przez SMTP, 10 powtórzeń listy, listy wątków i wyszukiwania pełnotekstowego przez serwer aplikacji webmaila; wynik w `.run/perf/mailbox.jsonl`.

Pomiar „zmiana widoczna w drugim kliencie w mniej niż 2 s” robi `latency.spec.ts` na stosie webmaila; pomiar na urządzeniu mobilnym i w desktopie jest niepotwierdzony uruchomieniem.

---

## 7. Kryteria odbioru

- `stack.sh up` kończy się zapisem `.run/e2e/e2e.env`, a `pnpm test:e2e` przechodzi wszystkie scenariusze z rozdziału „Scenariusze webmaila i portali” bez pominięć.
- `rejestracja-home.spec.ts` rejestruje konto w Home z webmaila, loguje je bez drugiego logowania i przesyła wiadomość na nowy adres.
- Wszystkie konta testowe powstają przez rejestrację Home; żaden scenariusz nie zakłada skrzynki innym sposobem.
- `stack.sh down` przywraca katalog wewnętrzny Stalwarta i usuwa dane Home.
- Scenariusze natywne (rozdział „Klienci natywni (desktop i mobile)”), w tym rejestracja z desktopu i telefonu, oraz pomiary urządzeń uruchamia się na maszynach z urządzeniem; do tego czasu są oznaczone jako niepotwierdzone uruchomieniem.

---

## 8. Warstwy wyłączone z pomiaru pokrycia testów jednostkowych

Bramka kontroli wydań wymaga pokrycia 95% linii, instrukcji, funkcji i gałęzi testami jednostkowymi (`pnpm test:cov`, `aplikacja/vitest.config.ts`). Decyzją Danaco Official z 6.11.2026 pomiar pomija warstwy interfejsu desktopu i telefonu, które sprawdzają scenariusze z rozdziałów „Scenariusze webmaila i portali” oraz „Klienci natywni (desktop i mobile)”. Wykluczone są wskazane pliki i katalogi (lista w `coverage.exclude`), a nie całe aplikacje: logika bez interfejsu (magazyny, adaptery, parsowanie, kryptografia, formularze) leży w `packages/client-core` albo w plikach obok ekranów i ma testy jednostkowe. Ekran, którego żaden scenariusz nie obejmuje, zostaje w pomiarze.

### 8.1 Desktop (WebdriverIO, `aplikacja/apps/desktop/e2e/specs`)

| Wykluczone w `apps/desktop/src` | Scenariusz | Co dotyka |
|---|---|---|
| `components/account-gate`, `components/sign-in-screen`, `components/splash` | `launch.e2e.ts` | okno, ekran „Zaloguj się kontem Nexus”, motyw i język |
| `components/app-shell`, `components/state-views.tsx`, `components/folder-list`, `components/message-list-pane`, `components/mail-view`, `components/reader-pane/reader-pane.tsx`, `components/message-frame`, `components/message-tools`, `components/unified-view`, `windows` | `mailbox.e2e.ts`, `nowe-funkcje.e2e.ts` | foldery i Odebrane, lista wiadomości, czytnik z izolowaną ramką, przypięcie i odkładanie, skrzynka zbiorcza, przełączanie modułów |
| `components/compose-window/compose-window.tsx` | `mailbox.e2e.ts` | otwarcie osobnego okna wiadomości z polem „Temat” |
| `components/settings-view`, `components/identities-panel`, `components/templates-panel`, `components/shortcuts`, `components/sending-panel`, `components/calendar-preferences`, `components/contacts-view`, `components/notes-view`, `components/calendar-view`, `components/calendars-dialog`, `components/tasks-view`, `components/assistant-sidebar` | `poczta-desktop.e2e.ts` | działy ustawień, kontakty, notatki, widoki kalendarza i zadań, panel asystenta |
| `components/rules-editor`, `components/vacation-editor`, `components/categories-editor`, `components/external-accounts-panel`, `components/sharing-panel` | `nowe-funkcje.e2e.ts` | działy ustawień: reguły, odpowiedź automatyczna, kategorie, konta zewnętrzne, dostęp do skrzynki |

### 8.2 Telefon (Maestro, `aplikacja/apps/mobile/.maestro`)

| Wykluczone w `apps/mobile/src` | Przepływ | Co dotyka |
|---|---|---|
| `components/event-editor.tsx`, `components/repeat-field.tsx`, `components/reminders-field.tsx`, `components/date-time-field.tsx`, `components/task-editor.tsx`, `components/calendars-manager.tsx` | `kalendarz-i-zadania.yaml` | nowe wydarzenie („Powtarzanie”, „Przypomnienia”), nowe zadanie („Priorytet”), zarządzanie kalendarzami |
| `components/folder-manager.tsx`, `components/compose-assistant.tsx` | `foldery-i-wysylka.yaml` | zarządzanie folderami, „Pomóż napisać”, „Popraw”, „Skróć” |
| `components/message-tools.tsx`, `components/connection-notice.tsx` | `poczta-telefon.yaml` | działania w czytniku, pasek „Brak połączenia” |
| `components/states.tsx`, `components/screen.tsx` | wszystkie przepływy | ramki ekranów i stany puste |
| `reader/message-body.tsx`, `reader/sanitizer-host.tsx` | `lista-i-czytnik.yaml` | otwarcie wiadomości w czytniku |
| `runtime/account-provider.tsx`, `runtime/ui-context.tsx` | `logowanie.yaml`, `launch.yaml`, `ustawienia.yaml` | sesja konta, motyw i język |

### 8.3 Ograniczenia tych wykluczeń

- Scenariusze natywne są w rozdziale „Klienci natywni (desktop i mobile)” oznaczone jako niepotwierdzone uruchomieniem (część jest napisana i nieuruchomiona, a scenariusze desktopu bez `NEXUS_E2E_TOKENS` są pomijane). Wykluczenie opiera się na tym, że scenariusz istnieje i dochodzi do ekranu, a nie na wyniku przebiegu na urządzeniu; do pierwszego przebiegu pokrycie tych warstw nie jest potwierdzone.
- Sprawdzenia scenariuszy są płytkie (widoczność elementów, otwarcie okna). Okno wiadomości desktopu nie ma scenariusza wysyłki, więc jego logika wysyłki jest sprawdzana tylko przez `packages/client-core` (`compose-session`).
- Ekrany bez scenariusza zostają w pomiarze i mają testy jednostkowe: w desktopie okna zdarzenia i zadania, pola powtarzania i przypomnień, karta zaproszenia, podgląd plików, powiadomienie o kolejce wysyłania, panel szyfrowania, hasło klucza, ochrona wiadomości, pasek podpisu, edytor HTML i asystent wiadomości; w telefonie karta zaproszenia, ochrona wiadomości, baner szyfrowania, hasło klucza, blokada ekranu, przyjmowanie udostępnień i synchronizacja przypomnień.

---

*Koniec dokumentu. Testy end-to-end Nexus Mail — Stan wdrożenia, wersja Nexus 1.0, 2026-11-06.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
