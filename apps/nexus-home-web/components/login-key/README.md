<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/login-key/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# login-key

## Cel
Przycisk „Zaloguj się kluczem dostępu” na stronie `login.html`: logowanie samym kluczem dostępu (WebAuthn), bez hasła
(`POST /api/konto/logowanie/klucz/opcje` i `/api/konto/logowanie/klucz`). Klucz z weryfikacją użytkownika to dwa składniki,
więc sesja dostaje `amr` z `mfa`.

## Kto korzysta
`js/login.js` montuje komponent w kontenerze `[data-komponent="login-key"]` i woła `pokaz(true)`, gdy
`GET /api/konto/stan` zwraca `klucze_dostepu: true`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `login-key.js` | `zamontuj(korzen, kontekst)`; zwraca `{ pokaz(dostepne) }`; kontekst: `next` | ręcznie | tak |
| `login-key.css` | reguły z przedrostkiem `logowanie-kluczem-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Przeliczanie danych WebAuthn robi `js/webauthn.js`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
