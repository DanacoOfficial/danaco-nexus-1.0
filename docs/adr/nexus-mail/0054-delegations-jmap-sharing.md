<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0054-delegations-jmap-sharing.md -->
<!-- Responsibility:   Documents 0054-delegations-jmap-sharing.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0054. Delegacje skrzynki przez JMAP Sharing i wysyłanie w imieniu właściciela

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-10-11 |

## Kontekst

Użytkownik chce wskazać osobę, która czyta jego pocztę albo także wysyła w jego imieniu (sekretarka,
zastępstwo), oraz wysyłać sam „jako” inna tożsamość lub skrzynka, do której ma prawo. ADR-0030 opisuje
skrzynki współdzielone organizacji; tu chodzi o delegację zarządzaną przez właściciela skrzynki.

## Rozważone warianty

| Kryterium | JMAP Sharing (`shareWith` na folderach, `Principal`) | Hasło współdzielone | Przekazywanie przez regułę Sieve |
|---|---|---|---|
| Odwołanie dostępu | usunięcie wpisu `shareWith` | zmiana hasła wszystkim | usunięcie reguły |
| Poziomy dostępu | prawa ACL (odczyt, flagi, wysyłka) | brak | tylko kopia |
| Ślad, kto działa | konto delegata, właściciel w nagłówku `From`/`Sender` | brak | brak |
| Zgodność ze Stalwartem 0.16 | zadeklarowana (`urn:ietf:params:jmap:mail:share`) | tak | tak |

## Decyzja

- Delegat „tylko odczyt” dostaje na wszystkich folderach prawa `mayReadItems`, `maySetSeen`,
  `maySetKeywords`; „odczyt i wysyłanie” dodatkowo `mayAddItems`, `mayRemoveItems`, `maySubmit`.
- Delegata wyszukuje się po adresie przez `Principal/query`; lista delegatów powstaje z odczytu
  `shareWith` folderów. Zmiana poziomu lub odebranie dostępu to jedno `Mailbox/set` na wszystkich
  folderach.
- „Wyślij jako” w oknie pisania korzysta z tożsamości (`Identity`) dostępnych dla konta, w tym tych
  nadanych przez delegację; wybór tożsamości zmienia podpis i adres w `From`.
- Strona Ustawień pokazuje delegatów, ich poziom i pozwala odebrać dostęp. Dla skrzynek udostępnionych
  (konto inne niż osobiste) sekcja pokazuje informację, że delegacja jest tam niedostępna; błędy
  serwera są wyświetlane w sekcji, a okno pisania działa bez zmian.

## Konsekwencje

- Obsługa `Principal/query`, `shareWith` i wysyłki z cudzej tożsamości w Stalwarcie 0.16.24 nie została
  potwierdzona uruchomieniem; do sprawdzenia w teście integracyjnym na serwerze stagingu.
- Delegacje działają w obrębie jednego serwera poczty; skrzynki innych dostawców nie są objęte.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
