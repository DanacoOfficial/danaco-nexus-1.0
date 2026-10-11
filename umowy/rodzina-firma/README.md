# Umowa rodzin, organizacji i zasad profilu Nexus One

## Cel
Opis (OpenAPI 3.1) trzech rzeczy: zasad profilu, które przeglądarka Nexus One bierze z Nexusa (`zasady-profilu`, `katalog-zasad`),
oraz punktów wewnętrznych `/api/wewnetrzne/konta/{sub}/…`, którymi panel konta Nexus Home zarządza rodzinami i organizacjami
w Nexusie. Dane synchronizacji (widok i czyszczenie) opisuje umowa `sync/`.

**Decyzja o drodze panelu:** panel konta jest stroną statyczną na sesji Home, więc woła wyłącznie Home (`/api/konto/rodzina…`,
`/api/konto/organizacja…`, `/api/konto/sync`), a zaplecze Home woła Nexusa (rodziny, organizacje) i serwer Sync (dane
synchronizacji) przez pętlę zwrotną z sekretami współdzielonymi. Przeglądarka klienta nie rozmawia z Nexusem ani z Sync w sprawie
rodziny i organizacji (ADR-0056 Nexus One).

## Kto korzysta
Nexus (udostępnia), Nexus Home (klient), Nexus One (przeglądarka i generator szablonów zasad dla administratorów IT).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Nexusie i Home | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł obu stron | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z sekcji „Testy” | nie (w `.gitignore`) |

## Testy
Testy czytają źródła Nexusa i Nexus Home (nie uruchamiają ich): zgodność tras, nagłówka sekretu, kształtu katalogu zasad i nazw
zasad składanych dla dziecka.

```bash
cd umowy/rodzina-firma
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
NEXUS_KOD=<repozytorium nexus> NEXUS_HOME_KOD=<repozytorium nexus-home> .venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

## Sprzątanie
Środowisko `.venv/` można usunąć i odtworzyć. Zmiana umowy idzie razem ze zmianą w Nexusie i Home; zmianę łamiącą sprawdza
`oasdiff breaking <stara> openapi.yaml --fail-on ERR`.
