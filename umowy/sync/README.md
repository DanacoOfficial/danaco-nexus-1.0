# Umowa usuwania i widoku danych Sync Nexus One

## Cel
Opis (OpenAPI 3.1) tras wewnętrznych serwera Sync Nexus One, które woła Nexus Home przez pętlę zwrotną ze współdzielonym sekretem: usunięcie danych konta usuniętego w Home (`/wewnetrzne/konta/{sub}/usun`, RODO) oraz widok i czyszczenie danych Sync w panelu konta (`GET` i `DELETE /wewnetrzne/konta/{sub}/sync`). Pola `x-stan`, `x-potwierdzenia` i `x-limit-czasu-s` przy operacjach są wiążące dla klienta. Pliki sekretów obu stron i adresy etapów są w opisie specyfikacji.

## Kto korzysta
Nexus Home (klient), serwer Sync Nexus One (udostępnia). Brama publiczna odpowiada 404 na `/nexus-one2/sync/wewnetrzne/*`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Home i Sync | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł obu stron | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z sekcji „Testy” | nie (w `.gitignore`) |

## Testy
Testy czytają źródła Nexus Home (`NEXUS_HOME_KOD`) i serwera Sync (`NEXUS_ONE_KOD`), nie uruchamiają ich.

```bash
cd umowy/sync
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

## Sprzątanie
Środowisko `.venv/` można usunąć i odtworzyć. Zmianę łamiącą sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`.
