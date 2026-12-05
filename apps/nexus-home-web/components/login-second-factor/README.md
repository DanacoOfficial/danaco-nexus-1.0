<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/login-second-factor/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# login-second-factor

## Cel
Krok drugiego składnika na stronie `login.html`: po poprawnym haśle konta z włączoną aplikacją uwierzytelniającą
`POST /api/konto/logowanie` zwraca `mfa: true`, a komponent prosi o kod z aplikacji, kod zapasowy albo klucz dostępu
(`POST /api/konto/logowanie/mfa`, `/logowanie/mfa/klucz/opcje`, `/logowanie/klucz`). Sesja powstaje dopiero po tym kroku.

## Kto korzysta
`js/login.js` montuje komponent w kontenerze `[data-komponent="login-second-factor"]` i woła `pokaz` po odpowiedzi
zaplecza z `mfa: true`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `login-second-factor.js` | `zamontuj(korzen, kontekst)`; zwraca `{ pokaz({ wyzwanie, metody }) }`; kontekst: `wroc()` | ręcznie | tak |
| `login-second-factor.css` | reguły z przedrostkiem `logowanie-drugi-skladnik-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Wspólne klasy formularzy (`formularz`, `pole`, `przycisk`) pochodzą z `css/page.css`;
przeliczanie danych WebAuthn robi `js/webauthn.js`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
