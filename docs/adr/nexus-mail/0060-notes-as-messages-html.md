<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0060-notes-as-messages-html.md -->
<!-- Responsibility:   Documents 0060-notes-as-messages-html.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0060. Notatki jako wiadomości HTML w folderze Notes

| | |
|---|---|
| **Status** | przyjęta; zastępuje ADR-0015 |
| **Data** | 2026-10-11 |

## Kontekst

ADR-0015 przewidywał notatki jako węzły JMAP FileNode. Obsługa `FileNode` w Stalwarcie 0.16.24 nie
została potwierdzona uruchomieniem, a webmail już przechowuje dane użytkownika w skrzynce (ADR-0051)
i ma replikę offline poczty (ADR-0052).

## Rozważone warianty

| Kryterium | Wiadomość HTML w folderze Notes | FileNode | Własne API i baza |
|---|---|---|---|
| Zależność od możliwości serwera | tylko JMAP Mail, już używany | `FileNode`, niepotwierdzony | nowa usługa |
| Zgodność z innymi klientami | folder Notes widoczny w IMAP | brak | brak |
| Synchronizacja przyrostowa | `Email/changes` | `FileNode/changes` | do zbudowania |
| Wyszukiwanie | wyszukiwanie pełnotekstowe poczty | do sprawdzenia | do zbudowania |

## Decyzja

- Notatka to wiadomość `text/html` w folderze o roli Notes. Tytuł jest tematem, metadane (identyfikator
  notatki, powiązania) leżą w znacznikach `<meta nexus-note-*>` treści.
- Przypięcie to słowo kluczowe `$pinned`, etykieta to `$tag-<slug>`.
- Identyfikatorem notatki jest stabilny `uid`; zapis tworzy nową wiadomość i usuwa starą, więc
  `emailId` zmienia się przy każdym zapisie, a replika kluczuje po `uid`.
- Przeniesienie do innego folderu i przypięcie zmieniają tylko wiadomość, bez nowego zapisu treści.

## Konsekwencje

- Zachowanie folderu Notes i słów kluczowych w Stalwarcie 0.16.24 nie zostało potwierdzone uruchomieniem.
- Edycja z dwóch urządzeń naraz może zostawić dwie wiadomości o tym samym `uid`; replika pokazuje jedną
  notatkę, a duplikat znika przy następnym zapisie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
