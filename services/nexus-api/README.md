<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Warstwa serwerowa Nexusa (`services/nexus-api/`)

## Cel

Usługa API i proces roboczy Nexusa (Python, FastAPI) z testami.

## Kto korzysta

Usługi `danaco-nexus-api` i `danaco-nexus-worker`, zespół Nexusa, kontrola wydań.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `nexus/` | kod usługi: API, agent, moduły, portal, płatności | zespół (git) | tak |
| `tests/` | testy pytest warstwy serwerowej | zespół (git) | tak |
| `content/release-notes.md` | nowości dla klienta pokazywane w aplikacji (moduł `nexus/api/modules/nowosci.py`) | zespół (git) | tak |
| `content/portal/` | materiały portalu produktowego (`content-blog`, `content-knowledge`, `content-pages`, `content-starter`) wczytywane poleceniem `materialy-portalu` | zespół (git) | tak |
| `pyproject.toml` | manifest pakietu Pythona: zależności, narzędzia i ustawienia testów | zespół (git) | tak |
| `uv.lock` | zamrożone wersje zależności Pythona (generuje uv) | zespół (git) | tak |
| `vulture_exceptions.py` | lista wyjątków dla wykrywacza martwego kodu (vulture) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
