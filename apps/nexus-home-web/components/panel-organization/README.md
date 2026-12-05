<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/panel-organization/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# panel-organization

## Cel
Sekcja „Organizacja” panelu konta Nexus Home: założenie organizacji, zaproszenia kodem, członkowie i role, edytor zasad
przeglądarki Nexus One (pola z katalogu `GET /api/account/organization/directory-rules`) oraz widok zasad dla członka. Dane:
`/api/account/organization…` (Home woła Nexusa, `umowy/rodzina-firma`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-organization"]` strony `account.html`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-organization.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `kontoId`, `wylogowano()` | ręcznie | tak |
| `panel-organization.css` | reguły z przedrostkiem `panel-organizacja-`, kolory i kroje ze zmiennych `css/page.css` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Wspólne klasy formularzy i przycisków pochodzą z `css/page.css` i `css/account.css`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
