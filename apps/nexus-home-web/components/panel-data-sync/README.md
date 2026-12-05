<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/panel-data-sync/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# panel-data-sync

## Cel
Sekcja „Synchronizacja Nexus One” panelu konta Nexus Home (SY-04, AC-06): ile elementów każdego rodzaju przechowuje serwer
Sync, które przeglądarki się synchronizują i wyczyszczenie danych po podaniu hasła. Dane: `GET|DELETE /api/account/sync`
(Home woła wewnętrzne punkty serwera Sync, `umowy/sync`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-data-sync"]` strony `account.html`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-data-sync.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-data-sync.css` | reguły z przedrostkiem `panel-dane-sync-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
