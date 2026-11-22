<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# logowanie-drugi-skladnik

## Cel
Krok drugiego składnika na stronie `zaloguj.html`: po poprawnym haśle konta z włączoną aplikacją uwierzytelniającą
`POST /api/konto/logowanie` zwraca `mfa: true`, a komponent prosi o kod z aplikacji, kod zapasowy albo klucz dostępu
(`POST /api/konto/logowanie/mfa`, `/logowanie/mfa/klucz/opcje`, `/logowanie/klucz`). Sesja powstaje dopiero po tym kroku.

## Kto korzysta
`js/zaloguj.js` montuje komponent w kontenerze `[data-komponent="logowanie-drugi-skladnik"]` i woła `pokaz` po odpowiedzi
zaplecza z `mfa: true`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `logowanie-drugi-skladnik.js` | `zamontuj(korzen, kontekst)`; zwraca `{ pokaz({ wyzwanie, metody }) }`; kontekst: `wroc()` | ręcznie | tak |
| `logowanie-drugi-skladnik.css` | reguły z przedrostkiem `logowanie-drugi-skladnik-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Wspólne klasy formularzy (`formularz`, `pole`, `przycisk`) pochodzą z `css/strona.css`;
przeliczanie danych WebAuthn robi `js/webauthn.js`.
