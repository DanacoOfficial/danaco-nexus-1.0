<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0076-credential-pages-reservations.md -->
<!-- Responsibility:   Documents 0076-credential-pages-reservations.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0076: Poświadczenie stron rezerwacji niezależne od sesji właściciela

- Status: przyjęta
- Data: 2026-10-11
- Zmienia: ADR-0061 (żywotność strony rezerwacji)
- Dotyczy: `serwer/apps/control-plane/src/booking/`, `serwer/apps/control-plane/src/service-auth.ts`, `serwer/apps/control-plane/src/mail-tokens/mail-tokens.service.ts`, migracja `0013_booking_grants`

## Kontekst

ADR-0061 wiąże stronę rezerwacji z sesją właściciela: po jej wygaśnięciu publiczna strona przestaje odpowiadać, bo webmail nie ma tokenu do
odczytu wolnych terminów. Zlecenie (faza kalendarza, zadań, kontaktów i notatek) wymaga stron rezerwacji działających, gdy właściciel nie jest zalogowany. Webmail nie może trzymać
trwałego sekretu osoby (ADR-0031: token poczty żyje 5 minut).

## Rozważone warianty

| Kryterium | Sesja właściciela (ADR-0061) | Trwały token osoby w Valkey | Zgoda osoby i token usługowy webmaila |
|---|---|---|---|
| Strona działa po wygaśnięciu sesji | nie | tak | tak |
| Trwały sekret osoby poza serwerem poczty | nie | tak | nie |
| Odwołanie | wylogowanie lub usunięcie strony | unieważnienie tokenu | wycofanie zgody, usunięcie strony albo konta |
| Zakres tokenu usługowego | nie dotyczy | jedna osoba | tylko ta trasa, wyłącznie dla osób ze zgodą |

## Decyzja

1. Osoba ze skrzynką zapisuje zgodę: `PUT /v1/me/booking-grant` (token Home); wycofuje ją `DELETE /v1/me/booking-grant`. Zgoda to jeden wiersz
   w tabeli `booking_grants` (migracja `0013`).
2. Webmail pyta o token poczty strony własnym tokenem usługowym (`BOOKING_SERVICE_TOKENS`, plik sekretu `booking_service_token`):
   `POST /v1/booking-grants/{subject}/mail-token`. Token usługowy otwiera wyłącznie tę trasę i nie otwiera tras administracyjnych.
3. Płaszczyzna sterowania pyta Home o konto (`/api/access/accounts/{sub}`): konto zablokowane nie dostaje tokenu (403), konto nieznane traci zgodę,
   a zadanie `sync-accounts` usuwa zgodę razem z kontem. Token nie niesie `sid`, więc wylogowanie właściciela nie kończy strony.
4. ADR-0061 zmienia się wyłącznie tym zapisem: konfiguracja strony nadal żyje w Valkey, ale rekord nie zawiera sesji właściciela; wolne terminy
   liczy webmail tokenem z punktu 2.

## Konsekwencje

- Przejęty token usługowy webmaila pozwala wydać token poczty każdej osobie ze zgodą; stąd osobny sekret i brak dostępu do innych tras.
- Zgoda dotyczy skrzynki logowania osoby (pierwszej skrzynki konta).
- Strona kliencka (`aplikacja/apps/web`) należy do zakresu klientów; zmienna `BOOKING_SERVICE_TOKEN(_FILE)` webmaila ma tę samą wartość.
- `Principal/getAvailability` i `sendSchedulingMessages` nadal nie zostały potwierdzone na żywym Stalwarcie (`docs/architecture/nexus/blokady.md`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
