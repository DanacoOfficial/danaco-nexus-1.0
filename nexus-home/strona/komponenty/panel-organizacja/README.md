<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# panel-organizacja

## Cel
Sekcja „Organizacja” panelu konta Nexus Home: założenie organizacji, zaproszenia kodem, członkowie i role, edytor zasad
przeglądarki Nexus One (pola z katalogu `GET /api/konto/organizacja/katalog-zasad`) oraz widok zasad dla członka. Dane:
`/api/konto/organizacja…` (Home woła Nexusa, `umowy/rodzina-firma`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-organizacja"]` strony `konto.html`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-organizacja.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `kontoId`, `wylogowano()` | ręcznie | tak |
| `panel-organizacja.css` | reguły z przedrostkiem `panel-organizacja-`, kolory i kroje ze zmiennych `css/strona.css` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Wspólne klasy formularzy i przycisków pochodzą z `css/strona.css` i `css/konto.css`.
