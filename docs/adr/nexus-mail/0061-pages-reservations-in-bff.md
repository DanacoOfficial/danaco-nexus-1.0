<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0061-pages-reservations-in-bff.md -->
<!-- Responsibility:   Documents 0061-pages-reservations-in-bff.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0061. Strony rezerwacji terminów obsługiwane przez BFF

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-10-11 |

## Kontekst

Użytkownik chce udostępnić publiczny adres, pod którym osoba bez konta wybiera wolny termin i umawia
spotkanie. Serwer poczty nie ma funkcji stron rezerwacji, a kalendarz właściciela jest dostępny tylko
przez jego sesję JMAP.

## Rozważone warianty

| Kryterium | BFF z sesją właściciela | Stały token usługowy właściciela | Osobna usługa z własną bazą |
|---|---|---|---|
| Dostęp do kalendarza | tylko przez bieżącą sesję | trwały sekret do przechowywania | kopia danych |
| Odwołanie | wylogowanie lub usunięcie strony | unieważnienie tokenu | usunięcie danych |
| Nowa infrastruktura | Valkey, już używany | magazyn sekretów | nowa usługa i baza |

## Decyzja

- Konfiguracja strony jest szyfrowana (`seal`/`open`) i zapisana w Valkey pod adresem strony; rekord
  zawiera identyfikator sesji właściciela.
- Wolne terminy liczy BFF z `Principal/getAvailability` właściciela, z uwzględnieniem godzin przyjmowania,
  przerwy, minimalnego wyprzedzenia i horyzontu.
- Rezerwacja to `CalendarEvent/set` z wysłaniem zaproszeń (`sendSchedulingMessages`) do gościa.
- Publiczne końcówki mają limit żądań na odwiedzającego i pole-pułapkę (honeypot); zajęty adres strony
  zwraca konflikt.

## Konsekwencje

- Strona działa tylko, dopóki trwa sesja właściciela; po jej wygaśnięciu odwiedzający widzi komunikat,
  że strona jest niedostępna, a właściciel po zalogowaniu publikuje ją ponownie.
- `Principal/getAvailability` i `sendSchedulingMessages` w Stalwarcie 0.16.24 nie zostały potwierdzone
  uruchomieniem.
- Publiczny adres wymaga zmiennej `MAIL_PUBLIC_HOST`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
