# Plan fazy F9 — Wielokontowość

Źródło wymagań: `docs/zlecenie.md` (F9).

## Zakres

1. Wiele kont Nexus Mail w jednym kliencie: osobna sesja BFF na konto (ciasteczko z identyfikatorem
   konta), przełącznik kont w nagłówku, wspólna skrzynka odbiorcza jako widok łączący zapytania
   `Email/query` kilku kont (sortowanie po `receivedAt` po stronie klienta).
2. Konta współdzielone w obrębie jednego konta JMAP (`urn:ietf:params:jmap:mail:share`, ogłaszane przez
   Stalwarta): skrzynki delegowane widoczne jako dodatkowe `accounts` sesji — klient JMAP wybiera
   `accountId` per skrzynka zamiast jednego `primaryAccounts`.
3. Konta zewnętrzne (IMAP/SMTP innych dostawców) — ADR-0023: tylko klienci natywni (F11); dawniej rozważany pośrednik po
   stronie serwera albo wyłącznie klienci natywni (desktop/mobile).

## Weryfikacja przed kodem

- Delegacja (sprawdzone 2026-09-30 na stosie E2E): właściciel znajduje delegata przez
  `Principal/query` (`filter.email`), udostępnia skrzynkę `Mailbox/set` z łatką
  `shareWith/<principalId>: { mayReadItems: true }` (capability `mail:share`). Sesja delegata ogłasza
  wtedy drugie konto (`accounts[<id właściciela>]`, `isPersonal: false`, nazwa = adres właściciela),
  a `primaryAccounts` dalej wskazuje konto własne — klient musi iterować po `session.accounts`.
- Replika IndexedDB (`@nexus-mail/sync`): sprawdzone 2026-09-30 — jedna baza na konto
  (`IndexedDbStore.databaseName(accountId)` = `nexus-mail:<accountId>`), więc dwa konta w jednej
  przeglądarce nie dzielą magazynu, a wylogowanie usuwa bazę jednego konta.
