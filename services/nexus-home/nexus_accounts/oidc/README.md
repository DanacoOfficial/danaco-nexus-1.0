<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/nexus_accounts/oidc/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# oidc

## Cel

Dostawca OpenID Connect programu kont Nexus Home (pakiet `nexus_accounts`, dawniej `nexus_home/oidc`): logowanie aplikacji platformy kontem Home (kod autoryzacji z PKCE, tokeny ES256, odświeżanie z rotacją, wylogowanie jednokrotne). Opis protokołu i klientów: `dokumentacja/oidc.md`, ADR-0003.

## Kto korzysta

`nexus_accounts/api/oidc.py` (trasy), `nexus_home/api/access.py` i `nexus_home/access.py` (zakresy i oświadczenia), `nexus_accounts/accounts.py` (usunięcie danych OIDC konta), `nexus_accounts/backchannel_logout.py`, polecenie `nexus-home-cli oidc-klucze`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | opis pakietu | zespół (git) | tak |
| `clients.py` | klienci publiczni, zakresy i odbiorcy tokenów | zespół (git) | tak |
| `keys.py` | klucze podpisu ES256 w katalogu konfiguracji etapu (pliki 0600, rotacja) | zespół (git) | tak |
| `reauthentication.py` | podpisany znacznik wymuszonego ponownego logowania w adresie `/oauth/authorize` | zespół (git) | tak |
| `claims.py` | oświadczenia konta w `id_token` i `userinfo`: wyłącznie tożsamość (D3) | zespół (git) | tak |
| `service.py` | kody autoryzacji, urządzenia, rodziny refresh tokenów, sprzątanie | zespół (git) | tak |
| `tokens.py` | tokeny JWT i zależność FastAPI weryfikująca access token | zespół (git) | tak |

## Sprzątanie

Klucze podpisu leżą poza repozytorium (katalog konfiguracji etapu). Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
