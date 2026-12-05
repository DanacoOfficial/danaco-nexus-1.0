<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/panel-access-keys/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# panel-access-keys

## Cel
Sekcja „Klucze dostępu” panelu konta Nexus Home: lista kluczy WebAuthn (nazwa, rodzaj, daty), dodanie klucza (hasło i
potwierdzenie na urządzeniu) oraz usunięcie klucza (hasło). Dane: `/api/konto/klucze-dostepu…`
(`nexus_accounts/api/two_factor.py`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-access-keys"]` strony `account.html` po wczytaniu konta.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-access-keys.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-access-keys.css` | reguły z przedrostkiem `panel-klucze-dostepu-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Przeliczanie danych WebAuthn robi `js/webauthn.js`; wspólne klasy formularzy i list pochodzą
z `css/page.css` i `css/account.css`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
