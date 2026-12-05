<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/panel-connections/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# panel-connections

## Cel
Sekcja „Konta zewnętrzne” panelu konta Nexus Home: połączenia z kontami Google i Microsoft (lista, połączenie, odłączenie) oraz komunikat o błędzie powrotu od dostawcy (`?sso_blad=`). Dane: `/api/account/sso…` (`nexus_accounts/api/sso.py`). Dostawca bez konfiguracji etapu nie ma przycisku.

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-connections"]` strony `account.html` po wczytaniu konta.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-connections.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-connections.css` | reguły z przedrostkiem `panel-polaczenia-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych; wspólne klasy list i przycisków pochodzą z `css/page.css` i `css/account.css`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
