<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0041-export-mailboxes.md -->
<!-- Responsibility:   Documents 0041-export-mailboxes.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0041: Eksport skrzynki w formacie mboxrd

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/mailboxes/export.service.ts`, `GET /v1/me/mailboxes/{id}/export`

## Kontekst

Użytkownik ma prawo wyjść z poczty z własnymi danymi (przenoszenie), a production nie ma kopii zapasowych (ADR-0034), więc eksport jest jedyną drogą
do własnej kopii wiadomości.

## Rozważone warianty

| Kryterium | mbox (mboxrd) | Maildir w archiwum | JSON z metadanymi |
|---|---|---|---|
| Import w popularnych klientach | tak (Thunderbird, Apple Mail, narzędzia CLI) | częściowo | nie |
| Jeden strumień bez archiwum pośredniego | tak | nie | tak |
| Zachowanie folderów i flag | w nagłówkach `X-Nexus-*` | w strukturze katalogów | w polach |
| Zachowanie wiadomości bez ich zmiany | tak (RFC 4155, cytowanie wierszy `From `) | tak | nie |

## Decyzja

`GET /v1/me/mailboxes/{id}/export` zwraca strumień mboxrd: wiadomości pobierane z Stalwarta stronami (`Email/query`, pobranie blobu), każda poprzedzona
separatorem `From ` i nagłówkami `X-Nexus-Folder` oraz `X-Nexus-Keywords`. Eksport może wykonać tylko właściciel skrzynki; jednocześnie trwa jeden eksport
skrzynki (409 `export-in-progress`); każdy eksport trafia do audytu (`mailbox.export`). Wiadomość większa niż `EXPORT_MAX_MESSAGE_BYTES` nie jest pobierana w całości.

## Konsekwencje

- Eksport dużej skrzynki trwa długo i obciąża Stalwarta; nie ma kolejki zadań ani wznowienia.
- Kalendarz, kontakty i notatki nie są częścią tego eksportu (osobne formaty: iCalendar, vCard).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
