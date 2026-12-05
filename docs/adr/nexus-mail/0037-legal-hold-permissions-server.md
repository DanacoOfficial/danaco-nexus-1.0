<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0037-legal-hold-permissions-server.md -->
<!-- Responsibility:   Documents 0037-legal-hold-permissions-server.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0037: Legal hold egzekwowany uprawnieniami serwera poczty

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/packages/stalwart-client` (`LEGAL_HOLD_PERMISSIONS`, `setRestrictions`), `serwer/apps/control-plane/src/mailboxes`
- Uzupełnia: ADR-0019, ADR-0028

## Kontekst

Legal hold był flagą w bazie płaszczyzny sterowania, którą respektowały tylko jej własne operacje (retencja, kwarantanna, usunięcie przez portal).
Klient pocztowy z uprawnieniami skrzynki mógł nadal usuwać wiadomości przez JMAP i IMAP.

## Rozważone warianty

| Kryterium | Flaga w bazie | Wycofanie uprawnień konta na serwerze | Archiwizacja kopii wiadomości |
|---|---|---|---|
| Chroni przed usunięciem przez klienta | nie | tak | tak |
| Zależy od zgodności dwóch systemów | tak | nie (serwer sam odmawia) | tak |
| Dodatkowe dane do przechowania | nie | nie | tak, a kopii production nie ma (ADR-0034) |
| Suma z wstrzymaniem wysyłki | niezależne | wymaga złożenia ograniczeń | — |

## Decyzja

Legal hold ustawia ograniczenia konta na serwerze (`setRestrictions`): wycofane są uprawnienia `jmapEmailDestroy`, `jmapMailboxDestroy`, `imapDelete`,
`imapExpunge` i `pop3Dele`. Ograniczenia składają się z wstrzymaniem wysyłki (suma uprawnień wycofanych przez oba mechanizmy), więc zdjęcie jednego
nie przywraca uprawnień drugiego. Flaga w bazie zostaje jako źródło prawdy dla portalu i dla `deletionBlocked`, które odrzuca operacje płaszczyzny sterowania.

### Uzupełnienie: automatyczne czyszczenie Kosza

Uprawnienia konta nie powstrzymują samego serwera od opróżniania Kosza i Spamu po `expungeTrashAfter` (domyślnie 30 dni). W Stalwarcie 0.16.24 to pole
globalnego obiektu `DataRetention`, a nie ustawienie konta, więc nie da się go wyłączyć dla jednej skrzynki. Dlatego dopóki jakakolwiek skrzynka ma legal hold,
płaszczyzna sterowania ustawia `expungeTrashAfter` na `null` (wyłączone), a po zdjęciu ostatniego legal hold przywraca `TRASH_EXPUNGE_DAYS` dni (domyślnie 30).
Skutek uboczny: w tym czasie Kosz i Spam wszystkich skrzynek platformy nie opróżniają się same. Pole `archiveDeletedItemsFor` (kopia usuniętych elementów)
jest funkcją wersji Enterprise i nie jest używane. Ustawienie jest powtarzane przy każdej zmianie legal hold, więc nieudane wywołanie naprawia ponowne zapisanie flagi.

## Konsekwencje

- Usunięcie skrzynki lub konta z legal hold kończy się 409 także wtedy, gdy zrobi to osoba z uprawnieniami na serwerze.
- Przy tworzeniu skrzynki błąd po stronie serwera cofa wpis w bazie (kompensacja), żeby nie powstała skrzynka bez ograniczeń.
- Działanie wszystkich pięciu uprawnień na Stalwarcie 0.16.24 sprawdzają testy jednostkowe klienta na atrapie; na żywym serwerze nie zostało potwierdzone.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
