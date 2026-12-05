<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/panel-sessions/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# panel-sessions

## Cel
Sekcja „Zalogowane przeglądarki” panelu konta Nexus Home: lista sesji w przeglądarkach (urządzenie, adres IP, daty), zakończenie jednej sesji i wszystkich poza bieżącą. Zakończenie sesji kończy też logowania aplikacji wydane z niej. Dane: `/api/account/sessions…` (`nexus_accounts/api/sessions.py`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-sessions"]` strony `account.html` po wczytaniu konta.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-sessions.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-sessions.css` | reguły z przedrostkiem `panel-sesje-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych; wspólne klasy list i komunikatów pochodzą z `css/page.css` i `css/account.css`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
