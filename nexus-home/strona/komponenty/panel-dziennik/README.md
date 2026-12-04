<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# panel-dziennik

## Cel
Sekcja „Dziennik bezpieczeństwa” panelu konta Nexus Home: ostatnie 100 zdarzeń konta (logowania, zmiany hasła i adresu, sesje, drugi składnik, blokady) z czasem, urządzeniem i adresem IP. Dane: `GET /api/konto/dziennik` (`nexus_accounts/api/sessions.py`); wpisy żyją 180 dni.

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-dziennik"]` strony `konto.html` po wczytaniu konta.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-dziennik.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-dziennik.css` | reguły z przedrostkiem `panel-dziennik-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych; wspólne klasy list pochodzą z `css/strona.css` i `css/konto.css`.
