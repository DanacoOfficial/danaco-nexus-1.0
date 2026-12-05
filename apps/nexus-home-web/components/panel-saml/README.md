<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/panel-saml/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# panel-saml

## Cel
Sekcja „Logowanie SAML” panelu konta Nexus Home, widoczna tylko administratorowi organizacji: dane usługodawcy do wpisania u dostawcy tożsamości (Entity ID, adres ACS, metadane) i zapis konfiguracji dostawcy (identyfikator, adres logowania, certyfikat podpisu, domeny). Odbiór odpowiedzi SAML jest wyłączony do czasu zatwierdzonej biblioteki podpisu XML (`POST /saml/{organizacja}/acs` zwraca 503), więc formularz zawsze zapisuje `wlaczone: false`. Dane: `/api/account/organization/sso-saml` (`nexus_accounts/api/saml.py`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-saml"]` strony `account.html`; konto bez organizacji albo bez roli administratora dostaje 403 lub 404, a komponent ukrywa sekcję.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-saml.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-saml.css` | reguły z przedrostkiem `panel-saml-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych; wspólne klasy formularzy pochodzą z `css/page.css` i `css/account.css`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
