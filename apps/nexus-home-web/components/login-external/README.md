<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/login-external/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# login-external

## Cel
Przyciski „Zaloguj się przez Google/Microsoft” na stronie logowania i „Załóż konto przez …” na stronie zakładania konta oraz komunikat błędu powrotu od dostawcy (`?sso_blad=`). Dostawców podaje `GET /api/account/sso`; bez skonfigurowanego dostawcy komponent się nie pokazuje. Przy rejestracji wymaga zaznaczonej akceptacji regulaminu. Konto z włączonym drugim składnikiem wraca na `/login#mfa=…`, gdzie `js/login.js` pokazuje krok z kodem.

## Kto korzysta
`js/login.js` i `js/create-account.js` w kontenerze `[data-komponent="login-external"]`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `login-external.js` | `zamontuj(korzen, kontekst)`; kontekst: `cel`, `next`, `zgoda()` | ręcznie | tak |
| `login-external.css` | reguły z przedrostkiem `logowanie-zewnetrzne-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
