<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# panel-polaczenia

## Cel
Sekcja „Konta zewnętrzne” panelu konta Nexus Home: połączenia z kontami Google i Microsoft (lista, połączenie, odłączenie) oraz komunikat o błędzie powrotu od dostawcy (`?sso_blad=`). Dane: `/api/konto/sso…` (`nexus_accounts/api/sso.py`). Dostawca bez konfiguracji etapu nie ma przycisku.

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-polaczenia"]` strony `konto.html` po wczytaniu konta.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-polaczenia.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-polaczenia.css` | reguły z przedrostkiem `panel-polaczenia-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych; wspólne klasy list i przycisków pochodzą z `css/strona.css` i `css/konto.css`.
