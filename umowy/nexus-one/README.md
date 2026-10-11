# Umowa Nexus z aplikacjami (Nexus One)

## Cel
Opis (OpenAPI 3.1) tras API Nexusa, które przeglądarka Nexus One wywołuje tokenem dostępu Nexus Home (`Authorization: Bearer`, odbiorca `nexus-api`): uprawnienia konta (`/api/nexus-one/uprawnienia`), zasady profilu, dostęp WebDAV urządzenia do chmury, następne wydarzenia i dodanie wydarzenia (zakres `nexus.calendar`), rozmowy i przebiegi asystenta (`/api/conversations`, `/api/runs`, strumień SSE) oraz pliki konta (`/api/cloud/*`). Specyfikacja zawiera też kolejność sprawdzeń (token, zakres, plan, zasób), kody odmów 402 i tabelę zakresów. Pole `x-stan` oddziela to, co działa w Nexusie, od propozycji, a `x-klient` mówi, czy przeglądarka już wywołuje punkt (`przeglądarka`), czy punkt czeka na klienta (`brak`). Kształty odpowiedzi `/api/cloud/*` poza wpisem, listą, miejscem, koszem, wersjami i linkami są opisane ogólnie (obiekt dowolny).

## Kto korzysta
Nexus (udostępnia), Nexus One (przeglądarka, klient). Rozmowy z asystentem prowadzi też Nexus Mail - jego użycie opisuje umowa `asystent/`. Logowanie i tokeny: umowa `konta/`; zasady organizacji i rodzin składane do `zasady-profilu`: umowa `rodzina-firma/`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Nexusie i przeglądarce | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł obu stron | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z sekcji „Testy” | nie (w `.gitignore`) |

## Testy
Testy czytają źródła Nexusa (`NEXUS_KOD`), Nexus Home (`NEXUS_HOME_KOD`) i Nexus One (`NEXUS_ONE_KOD`), nie uruchamiają ich: zgodność tras i zakresów z routerami, kody odmów, ograniczenia pól, zdarzenia strumienia i obecność wywołań w kodzie przeglądarki.

```bash
cd umowy/nexus-one
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

## Sprzątanie
Środowisko `.venv/` można usunąć i odtworzyć. Zmiana umowy idzie razem ze zmianą w Nexusie i przeglądarce; zmianę łamiącą sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`.
