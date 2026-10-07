# Backend Nexus Home

## Cel

Usługa kont, logowania OIDC, planów i płatności Nexus Home (Python) z testami.

## Kto korzysta

Usługa `danaco-nexus-home`, zespół Nexus Home, bramka wydań.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `nexus_home/` | kod usługi Nexus Home | zespół (git) | tak |
| `tests/` | testy pytest usługi | zespół (git) | tak |
| `pyproject.toml` | manifest pakietu Pythona: zależności, narzędzia i ustawienia testów | zespół (git) | tak |
| `uv.lock` | zamrożone wersje zależności Pythona (generuje uv) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
