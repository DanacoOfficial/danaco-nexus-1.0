# Plan fazy F8 — Kalendarz, Zadania, Kontakty, Notatki

Źródło wymagań: `docs/zlecenie.md` (F8). Protokół zgodnie z ADR dotyczącym JMAP: klienci mówią
JMAP do Stalwarta 0.16 (przez BFF webmaila), a CalDAV/CardDAV zostają dla klientów zewnętrznych.

## Kolejność

1. `packages/jmap-client`: typy i operacje JMAP for Contacts (RFC 9610, `AddressBook`,
   `ContactCard` w JSContact RFC 9553) oraz JMAP for Calendars (`Calendar`, `CalendarEvent`
   w JSCalendar RFC 8984) — te same wzorce co `MailApi` (jedno żądanie, odwołania do wyników).
2. `packages/domain`: rozwijanie powtórzeń (RRULE → wystąpienia w przedziale), strefy czasowe,
   zaproszenia iTIP (RFC 5546) z wiadomości `text/calendar`.
3. Webmail: widok kalendarza (dzień, tydzień, miesiąc, agenda), kontakty z podpowiedziami adresów
   w redaktorze, zadania (`CalendarEvent` z `@type: Task`), notatki (skrzynka IMAP `Notes`).
4. E2E na żywym Stalwarcie: utworzenie wydarzenia, zaproszenie drugiego użytkownika, odpowiedź
   z czytnika; kontakt dodany z nagłówka wiadomości i podpowiadany w redaktorze.

## Weryfikacja przed kodem (wykonana 2026-09-30)

Sesja JMAP Stalwarta 0.16.24 na stosie E2E ogłasza m.in. `urn:ietf:params:jmap:calendars`,
`calendars:parse`, `contacts`, `contacts:parse`, `principals`, `principals:availability`,
`filenode`, `quota`, `websocket`, `webpush-vapid`. Kalendarz, kontakty i wolny/zajęty są więc
dostępne przez JMAP bez CalDAV/CardDAV w BFF; `calendars:parse` pozwala czytać zaproszenia iTIP
z załączników `text/calendar` po stronie serwera.

## Zadania (sprawdzone 2026-09-30)

Sesja nie ogłasza osobnego `urn:ietf:params:jmap:tasks`, ale `CalendarEvent/set` na żywym
Stalwarcie przyjmuje obiekt `@type: Task` z `due` i `progress` (utworzony bez błędu). Odczyt
`CalendarEvent/get` zwraca obiekt z `@type: Task`, `due`, `timeZone` i `progress` bez zmian, więc
zadania są przechowywane w kalendarzu jako JSCalendar `Task`. Uwaga: odwołanie do wyniku
`/created/*/id` z `CalendarEvent/set` w tej samej paczce Stalwart odrzuca (`invalidResultReference`)
— identyfikatory utworzonych obiektów trzeba odczytać z odpowiedzi i wysłać drugie żądanie.

## Zaproszenia (w toku — dostarczenie niepotwierdzone)

Wydarzenie z uczestnikami zapisuje się z `sendSchedulingMessages: true`; organizator ma role
`owner` i `attendee`, goście `attendee` z `expectReply`. Sprawdzane na stosie E2E: czy Stalwart
wysyła iMIP (`text/calendar; method=REQUEST`) i czy trafia ono do skrzynki gościa.

Wynik sondy (2026-09-30): `CalendarEvent/set` z uczestnikami i `sendSchedulingMessages: true` jest
przyjmowane bez błędu, ale w ciągu ~2 minut zaproszenie nie pojawiło się w skrzynce gościa
(ten sam serwer, domena `example.edu`). Do sprawdzenia: kolejka wysyłki Stalwarta i dziennik
Mailpit (czy iMIP wyszedł na zewnątrz zamiast do lokalnej skrzynki), ustawienia planowania
(`x:Scheduling`/iTIP) w planie konfiguracji serwera.
Sprawdzone dalej: w Mailpit nie ma żadnej wiadomości „Spotkanie”, więc Stalwart nie wygenerował
iMIP (wiadomość nie opuściła serwera ani nie trafiła do lokalnej skrzynki). Plan konfiguracji
serwera nie ustawia niczego dla planowania kalendarza; jedyne odniesienie to uprawnienie
`calendarSchedulingSend` odbierane zawieszonym skrzynkom. Następny krok: ustalić w dokumentacji
Stalwarta 0.16, czy wysyłka iTIP wymaga włączenia (ustawienie serwera lub uprawnienie roli dla
kont z katalogu OIDC), i dodać je do planu konfiguracji.

Dokumentacja Stalwarta (https://stalw.art/docs/collaboration/scheduling/,
https://stalw.art/docs/ref/object/calendar-scheduling/): planowanie jest domyślnie włączone
(obiekt `CalendarScheduling`, uprawnienie per konto). iMIP (e-mail z `.ics`) jest tylko
wariantem awaryjnym dla odbiorców nieosiągalnych przez CalDAV — gość na tym samym serwerze
dostaje zaproszenie wewnętrznie, nie jako wiadomość w skrzynce. Samo dodanie do kalendarza gościa
wymaga domyślnie DMARC nadawcy i nadawcy w książce adresowej gościa (`autoAddInvitations` = false).
Wniosek: sonda szukała zaproszenia w złym miejscu. Kolejny test: kalendarz / skrzynka planowania
gościa (`CalendarEvent/query` u gościa, ewentualnie `ParticipantIdentity`), z organizatorem
dodanym do kontaktów gościa. Zgłoszenie „Unable to use iMIP with JMAP”
(https://github.com/stalwartlabs/stalwart/discussions/2700) — sprawdzić przy wariancie zewnętrznym.

Druga sonda (organizator w kontaktach gościa, odczyt `CalendarEvent/get` u gościa przez ~30 s):
kalendarz gościa pusty. Warunek DMARC dla automatycznego dodania nie jest spełniony dla wewnętrznej
wysyłki na stosie deweloperskim, więc zaproszenie nie trafia do kalendarza. Do sprawdzenia:
skrzynka planowania gościa przez JMAP (`CalendarEventNotification/get` w Stalwarcie) albo
`autoAddInvitations: true` w obiekcie `CalendarScheduling` planu konfiguracji — decyzja o
bezpieczeństwie (auto-dodawanie bez weryfikacji nadawcy) wymaga ADR.

Stalwart prowadzi „Scheduling Inbox” (retencja 30 dni, `expungeSchedulingInboxAfter`) i obiekty
`CalendarEventNotification` z szkicu JMAP for Calendars (draft-ietf-jmap-calendars-22,
https://datatracker.ietf.org/doc/draft-ietf-jmap-calendars/22/). Następna sonda:
`CalendarEventNotification/get` u gościa po wysłaniu zaproszenia — jeśli zaproszenie tam jest,
webmail pokaże je w panelu „Kalendarz” z przyciskami akceptacji (odpowiedź przez
`CalendarEvent/set` z `participationStatus` gościa i `sendSchedulingMessages: true`).

Trzecia sonda: `CalendarEventNotification/get` u gościa istnieje (bez błędu metody), ale jest
pusty; kalendarz gościa też pusty — także gdy gość był zalogowany przed wysłaniem zaproszenia
(sonda druga). Stalwart nie przetwarza więc planowania dla uczestników wydarzenia utworzonego
przez JMAP na tym stosie. Zadanie otwarte (BLOCKERS.md): diagnoza po stronie serwera — dziennik
Stalwarta (`calendar.itip`/`scheduling`) przy `CalendarEvent/set`, wersja 0.16.24 i znane
zgłoszenie #2700.
