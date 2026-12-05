<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-client-core/src/collab/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kontrolery kalendarza, kontaktów i notatek

## Cel

Stan i działania modułów kalendarza, kontaktów i notatek, wspólne dla desktopu i aplikacji mobilnej. Kontroler czyta i zapisuje kopię lokalną (`CollectionReplica` z `@nexus-mail/sync`), wysyła zmiany po połączeniu i udostępnia stan przez `Observable`.

## Kto korzysta

Aplikacje desktop i mobile (przez haki `react/use-observable`); programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `index.ts` | eksporty katalogu | zespół (git) | tak |
| `observable.ts` | `Observable`: stan z subskrypcją | zespół (git) | tak |
| `calendar-controller.ts` | `CalendarController`: kalendarze, wydarzenia, zadania, zakres serii, kalendarze z adresu | zespół (git) | tak |
| `contacts-controller.ts` | `ContactsController`: książki adresowe, karty, grupy, podpowiedzi odbiorców | zespół (git) | tak |
| `notes-controller.ts` | `NotesController`: notatki, foldery, etykiety, przypięcie, powiązania | zespół (git) | tak |
| `create.ts` | `createCollaboration`, `offlineCollaboration`: złożenie trzech kontrolerów na wspólnej kopii | zespół (git) | tak |
| `test-support/` | `replicas.ts`: kopie zastępcze dla testów | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
