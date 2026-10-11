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
| Dodatkowe dane do przechowania | nie | nie | tak, a kopii produkcji nie ma (ADR-0034) |
| Suma z wstrzymaniem wysyłki | niezależne | wymaga złożenia ograniczeń | — |

## Decyzja

Legal hold ustawia ograniczenia konta na serwerze (`setRestrictions`): wycofane są uprawnienia `jmapEmailDestroy`, `jmapMailboxDestroy`, `imapDelete`,
`imapExpunge` i `pop3Dele`. Ograniczenia składają się z wstrzymaniem wysyłki (suma uprawnień wycofanych przez oba mechanizmy), więc zdjęcie jednego
nie przywraca uprawnień drugiego. Flaga w bazie zostaje jako źródło prawdy dla portalu i dla `deletionBlocked`, które odrzuca operacje płaszczyzny sterowania.

## Konsekwencje

- Usunięcie skrzynki lub konta z legal hold kończy się 409 także wtedy, gdy zrobi to osoba z uprawnieniami na serwerze.
- Przy tworzeniu skrzynki błąd po stronie serwera cofa wpis w bazie (kompensacja), żeby nie powstała skrzynka bez ograniczeń.
- Działanie wszystkich pięciu uprawnień na Stalwarcie 0.16.24 sprawdzają testy jednostkowe klienta na atrapie; na żywym serwerze nie zostało potwierdzone.
