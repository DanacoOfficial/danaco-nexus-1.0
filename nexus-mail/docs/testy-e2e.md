# Testy end-to-end (Playwright)

Uprząż: `nexus-mail/tests/e2e` (scenariusze), `nexus-mail/playwright.config.ts`, skrypt stosu
`nexus-mail/tests/e2e/stack.sh` i przełączniki Stalwarta `nexus-mail-server/scripts/e2e-stalwart.mjs`.

## Stos

| Usługa | Adres | Uwagi |
|---|---|---|
| Stalwart, DNS, Mailpit (TLS), clamav-milter | stos serwera (`dev-stack.sh up`) | domena `example.edu` w katalogu OIDC |
| Nexus Accounts | `127.0.0.1:13001` | baza `nexus_e2e`, klienci: webmail, Account Center, usługa Account Center |
| webmail (BFF) | `127.0.0.1:13100` | Valkey DB 6 |
| płaszczyzna sterowania | `127.0.0.1:13002` | baza `nexus_e2e_control`, domena samoobsługowa `example.edu` |
| Account Center | `127.0.0.1:13101` | Valkey DB 7 |

`stack.sh up` uruchamia usługi, ponownie stosuje plan Stalwarta (Stalwart sprawdza discovery OIDC przy
przeładowaniu), ustawia katalog Nexus Accounts jako domyślny (tokeny Bearer weryfikuje tylko katalog
domyślny) i zapisuje `.run/e2e/e2e.env`. Po przełączeniu Basic administratora nie działa: plan i testy
integracyjne serwera — dopiero po `stack.sh down`, które przywraca katalog wewnętrzny.

## Scenariusze

| Plik | Co sprawdza |
|---|---|
| `account-center.spec.ts` | bramka F6: rejestracja w Nexus Accounts → skrzynka w Account Center (dostępność na żywo, nazwa zastrzeżona odrzucona) → SSO do webmaila → wysyłka i odbiór |
| `rules.spec.ts` | reguła zapisana w webmailu staje się skryptem Sieve konta; Stalwart odkłada pasującą pocztę do wskazanego folderu przy doręczeniu |
| `webmail.spec.ts` | logowanie OIDC, wysyłka do siebie i odczyt w czytniku (iframe), wyszukiwanie z operatorami, cofnięcie wysyłki do szkiców, wylogowanie kończące sesję dostawcy |
| `app-passwords.spec.ts` | hasło aplikacji utworzone w webmailu loguje przez IMAPS (katalog OIDC domyślny), złe hasło i hasło odwołane są odrzucane |
| `final.spec.ts` | scenariusz końcowy F16 jednej osoby: rejestracja → skrzynka w Account Center → aplikacja uwierzytelniająca (TOTP) i kody zapasowe → ponowne logowanie z drugim składnikiem → reguła Sieve i poczta do siebie (jedna wiadomość odłożona regułą) → Copilot na lokalnym modelu → zaproszenie od współpracownika przyjęte w kalendarzu (odpowiedź iTIP u organizatora) → rola administratora platformy i domena w portalu (znów z TOTP) |

Pomiary wydajności na tym samym stosie: `pnpm test:perf` (`tests/perf`, konfiguracja
`playwright.perf.config.ts`) — skrzynka 10 000 wiadomości dostarczonych przez SMTP, 10 powtórzeń listy,
listy wątków i wyszukiwania pełnotekstowego przez BFF webmaila; wynik w `.run/perf/mailbox.jsonl`.

Użytkownicy powstają przez publiczne API rejestracji; link weryfikacyjny odczytywany jest z Mailpit.
Wyszukiwanie obejmuje wszystkie foldery, więc wiadomość wysłana do siebie ma w wynikach dwie kopie
(Wysłane i Odebrane).

## Uruchomienie

```bash
cd nexus-mail-server && scripts/dev-stack.sh up
cd ../nexus-mail && tests/e2e/stack.sh up && pnpm test:e2e
tests/e2e/stack.sh down
```

Raport HTML: `nexus-mail/.run/e2e/report`, ślady nieudanych testów: `.run/e2e/results`.

### Wysyłka z załącznikiem (`attachments.spec.ts`)

Użytkownik dołącza plik w redaktorze (upload JMAP przez BFF), wysyła wiadomość do siebie i widzi
załącznik w czytniku po jej dostarczeniu przez Stalwarta.

### Wątek odpowiedzi (`threads.spec.ts`)

Użytkownik wysyła wiadomość do siebie, odpowiada na nią z czytnika i po otwarciu odpowiedzi widzi
sekcję „Pozostałe wiadomości w wątku” — Stalwart łączy obie wiadomości w jeden wątek JMAP po
nagłówkach `In-Reply-To`/`References`. Scenariusz wykrył komunikat „Wiadomość wysłana.”
zasłaniający przycisk „Wyślij” redaktora.

### Podpowiedzi z książki adresowej (`contacts.spec.ts`)

Karta kontaktu zapisana w Stalwarcie przez JMAP for Contacts (`ContactCard/set` przez BFF) jest
podpowiadana w polu „Do” redaktora po wpisaniu fragmentu nazwy.

### Kalendarz (`calendar.spec.ts`)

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

### Notatki (`notes.spec.ts`)

Notatka napisana w panelu „Notatki” trafia jako wiadomość tekstowa do folderu `Notes` (tworzonego
przy pierwszym użyciu); edycja zastępuje wiadomość nową w tym samym żądaniu, więc lista ma nadal
jedną pozycję; usunięcie opróżnia listę.

### Zaproszenia (`invitations.spec.ts`)

Organizator zapisuje wydarzenie z gościem (`sendSchedulingMessages`, uczestnicy przez
`calendarAddress`, `organizerCalendarAddress`); gość na tym samym serwerze ma je w kalendarzu i dostaje
`CalendarEventNotification` typu `created`. Forma RFC 8984 (`sendTo`) nie wysyła niczego.

### Skrzynka udostępniona (`shared-mailbox.spec.ts`)

Właściciel wysyła wiadomość do siebie i udostępnia Odebrane drugiemu użytkownikowi
(`Principal/query`, `Mailbox/set` z `shareWith/<principalId>`); drugi użytkownik wybiera
„<adres właściciela> (udostępniona)” w przełączniku kont i widzi tę wiadomość.
Przed przełączeniem scenariusz otwiera panel „Wszystkie skrzynki” i sprawdza, że wiadomość właściciela
jest na liście łączącej konto własne i udostępnione.

### Opóźnienie dostarczenia (`latency.spec.ts`)

Wiadomość wysłana do siebie pojawia się na otwartej liście przez push; test odejmuje 10 s okna
cofnięcia wysyłki i wymaga dostarczenia poniżej 2 s (zmierzone od 29 ms do 0,45 s).

### Asystent (`assistant.spec.ts`)

Wiadomość zawiera zwykłą treść i próbę prompt injection. Użytkownik otwiera ją, wybiera „Copilot” →
„Streść”; BFF pobiera token dla `urn:nexus:assistant`, usługa `assistant` (13003) weryfikuje go i streamuje
streszczenie z Ollamy (`nexus-mail-ollama`, `qwen2.5:0.5b`). Scenariusz wymaga niepustej odpowiedzi, braku
błędu i braku propozycji wysyłki. Wymaga działającego kontenera Ollamy (instrukcja w README `nexus-mail-copilot`).

### Portal administratora (`admin.spec.ts`)

Właściciel platformy (rola `admin` w Accounts, nadana w scenariuszu SQL-em) dodaje domenę organizacji
i nadaje rolę helpdesk drugiemu użytkownikowi; helpdesk dostaje od żywego `admin-api` odmowę dodania
domeny i nadania sobie roli właściciela, a audyt właściciela pokazuje obie odmowy. Drugi scenariusz:
użytkownik bez roli widzi komunikat o braku uprawnień. Scenariusz przygotowuje dane przez
`sudo docker exec nexus-mail-postgres psql` (organizacja i rola platformowa nie mają publicznego API),
więc wymaga kontenera PostgreSQL stosu E2E. Komunikaty są wyszukiwane po tekście: Next.js dodaje własny
element `role="alert"` (ogłaszanie tras).

### Uwaga o selektorach redaktora

Pola odbiorców mają podpowiedzi z kontaktów (`datalist`), więc w redaktorze jest kilka pól typu
`combobox`; scenariusze sprawdzają nadawcę jako pierwsze z nich (`getByRole('combobox').first()`).
