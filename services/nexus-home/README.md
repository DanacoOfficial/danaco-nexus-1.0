<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# backend

## Cel

Usługa kont, logowania OIDC, planów i płatności Nexus Home (Python, FastAPI, SQLAlchemy) wraz z testami.

## Kto korzysta

Usługa `danaco-nexus-home`, zespół Nexus Home, kontrola wydań.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `nexus_home/` | kod usługi: API, dostawca OIDC, konta, płatności, poczta systemowa, polecenie `nexus-home-cli` | zespół (git) | tak |
| `tests/` | testy pytest usługi | zespół (git) | tak |
| `pyproject.toml` | manifest pakietu: zależności, narzędzia i ustawienia testów | zespół (git) | tak |
| `uv.lock` | zamrożone wersje zależności (generuje uv) | uv | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
