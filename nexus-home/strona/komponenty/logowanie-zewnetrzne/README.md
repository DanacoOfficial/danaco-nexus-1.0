<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# logowanie-zewnetrzne

## Cel
Przyciski „Zaloguj się przez Google/Microsoft” na stronie logowania i „Załóż konto przez …” na stronie zakładania konta oraz komunikat błędu powrotu od dostawcy (`?sso_blad=`). Dostawców podaje `GET /api/konto/sso`; bez skonfigurowanego dostawcy komponent się nie pokazuje. Przy rejestracji wymaga zaznaczonej akceptacji regulaminu. Konto z włączonym drugim składnikiem wraca na `/zaloguj#mfa=…`, gdzie `js/zaloguj.js` pokazuje krok z kodem.

## Kto korzysta
`js/zaloguj.js` i `js/zaloz-konto.js` w kontenerze `[data-komponent="logowanie-zewnetrzne"]`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `logowanie-zewnetrzne.js` | `zamontuj(korzen, kontekst)`; kontekst: `cel`, `next`, `zgoda()` | ręcznie | tak |
| `logowanie-zewnetrzne.css` | reguły z przedrostkiem `logowanie-zewnetrzne-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych.
