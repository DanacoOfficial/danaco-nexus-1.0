# Warstwa serwerowa Nexusa (`backend/`)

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
| `pyproject.toml` | manifest pakietu Pythona: zależności, narzędzia i ustawienia testów | zespół (git) | tak |
| `uv.lock` | zamrożone wersje zależności Pythona (generuje uv) | zespół (git) | tak |
| `vulture_wyjatki.py` | lista wyjątków dla wykrywacza martwego kodu (vulture) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
