<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Haki Reacta

## Cel

Haki Reacta nad logiką `client-core`, w osobnym wejściu `@nexus-mail/client-core/react`. React jest zależnością opcjonalną pakietu, więc reszta pakietu działa bez niego.

## Kto korzysta

Aplikacje desktop i mobile; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `index.ts` | eksporty wejścia `./react` | zespół (git) | tak |
| `use-load.ts` | `useLoad`: ładowanie z trzema stanami (ładowanie, gotowe, błąd) i ponowieniem | zespół (git) | tak |
| `use-message-list.ts` | `useMessageList`: lista wiadomości z doczytywaniem i natychmiastowym pokazaniem zmian | zespół (git) | tak |
| `use-observable.ts` | `useObservable`: subskrypcja `Observable` | zespół (git) | tak |
| `*.test.tsx` | testy haków | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.
