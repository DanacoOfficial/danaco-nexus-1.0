<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0015-notes.md -->
<!-- Responsibility:   Documents 0015-notes.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0015. Notatki: JMAP FileNode w katalogu „Notes”

| | |
|---|---|
| **Status** | zastąpiona przez ADR-0060 |
| **Data** | 2026-09-29 |

## Rozważone warianty

| Kryterium | JMAP FileNode (WebDAV) | Własne API NestJS + PostgreSQL | Folder IMAP „Notes” (Apple) |
|---|---|---|---|
| Push i synchronizacja przyrostowa | JMAP push, `FileNode/changes` | do zbudowania | IMAP IDLE |
| Quota, udostępnianie, kopie zapasowe | te same co poczta | osobne | te same |
| Szyfrowanie E2E | treść jako zaszyfrowany plik | możliwe | nie |
| Zgodność zewnętrzna | WebDAV (Finder, Explorer) | brak | iOS Notatki (tylko zwykły tekst) |

## Decyzja

Notatka = plik `*.note.html` (HTML sanityzowany, metadane: tytuł, tagi, przypięcie w `<meta>`)
w drzewie FileNode pod katalogiem `Notes`; foldery notatek = podkatalogi. Wyszukiwanie po stronie
klienta (indeks lokalny) plus filtr nazwy `FileNode/query`.

## Konsekwencje

Model notatki i serializacja w `packages/domain/notes` z testami round-trip.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
