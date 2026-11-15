# panel-saml

## Cel
Sekcja „Logowanie SAML” panelu konta Nexus Home, widoczna tylko administratorowi organizacji: dane usługodawcy do wpisania u dostawcy tożsamości (Entity ID, adres ACS, metadane) i zapis konfiguracji dostawcy (identyfikator, adres logowania, certyfikat podpisu, domeny). Odbiór odpowiedzi SAML jest wyłączony do czasu zatwierdzonej biblioteki podpisu XML (`POST /saml/{organizacja}/acs` zwraca 503), więc formularz zawsze zapisuje `wlaczone: false`. Dane: `/api/konto/organizacja/sso-saml` (`nexus_accounts/api/saml.py`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-saml"]` strony `konto.html`; konto bez organizacji albo bez roli administratora dostaje 403 lub 404, a komponent ukrywa sekcję.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-saml.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-saml.css` | reguły z przedrostkiem `panel-saml-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych; wspólne klasy formularzy pochodzą z `css/strona.css` i `css/konto.css`.
