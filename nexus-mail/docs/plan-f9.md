# Plan fazy F9 — Wielokontowość

Źródło wymagań: `docs/zlecenie.md` (F9).

## Zakres

1. Wiele kont Nexus Mail w jednym kliencie: osobna sesja BFF na konto (ciasteczko z identyfikatorem
   konta), przełącznik kont w nagłówku, wspólna skrzynka odbiorcza jako widok łączący zapytania
   `Email/query` kilku kont (sortowanie po `receivedAt` po stronie klienta).
2. Konta współdzielone w obrębie jednego konta JMAP (`urn:ietf:params:jmap:mail:share`, ogłaszane przez
   Stalwarta): skrzynki delegowane widoczne jako dodatkowe `accounts` sesji — klient JMAP wybiera
   `accountId` per skrzynka zamiast jednego `primaryAccounts`.
3. Konta zewnętrzne (IMAP/SMTP innych dostawców) — poza JMAP; wymaga decyzji (ADR): pośrednik po
   stronie serwera albo wyłącznie klienci natywni (desktop/mobile).

## Weryfikacja przed kodem

- Na stosie E2E: delegacja skrzynki jednego użytkownika drugiemu przez ACL Stalwarta i sprawdzenie,
  czy sesja JMAP drugiego użytkownika ogłasza dodatkowe konto.
- Replika IndexedDB (`@nexus-mail/sync`): sprawdzone 2026-09-30 — jedna baza na konto
  (`IndexedDbStore.databaseName(accountId)` = `nexus-mail:<accountId>`), więc dwa konta w jednej
  przeglądarce nie dzielą magazynu, a wylogowanie usuwa bazę jednego konta.
