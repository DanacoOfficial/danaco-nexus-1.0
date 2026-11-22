<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# logowanie-kluczem

## Cel
Przycisk „Zaloguj się kluczem dostępu” na stronie `zaloguj.html`: logowanie samym kluczem dostępu (WebAuthn), bez hasła
(`POST /api/konto/logowanie/klucz/opcje` i `/api/konto/logowanie/klucz`). Klucz z weryfikacją użytkownika to dwa składniki,
więc sesja dostaje `amr` z `mfa`.

## Kto korzysta
`js/zaloguj.js` montuje komponent w kontenerze `[data-komponent="logowanie-kluczem"]` i woła `pokaz(true)`, gdy
`GET /api/konto/stan` zwraca `klucze_dostepu: true`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `logowanie-kluczem.js` | `zamontuj(korzen, kontekst)`; zwraca `{ pokaz(dostepne) }`; kontekst: `next` | ręcznie | tak |
| `logowanie-kluczem.css` | reguły z przedrostkiem `logowanie-kluczem-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Przeliczanie danych WebAuthn robi `js/webauthn.js`.
