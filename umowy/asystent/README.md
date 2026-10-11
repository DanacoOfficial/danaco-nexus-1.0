# Umowa asystenta Nexusa dla Nexus Mail

## Cel
Opis (OpenAPI 3.1) drugiego odcinka asystenta w Nexus Mail: usługa asystenta Nexus Mail (`asystent/apps/assistant`, port 13003) woła API Nexusa tokenem Nexus Home osoby (zakres `nexus.assistant`, odbiorca `nexus-api`). Jedno zadanie to: rozmowa incognito (`POST /api/conversations`), polecenie z materiałem poczty w polu `kontekst_strony` (`POST .../messages`), strumień odpowiedzi (`GET /api/runs/{id}/events`) i usunięcie rozmowy. W specyfikacji są też: wymagany token (zakresy `nexus.mail` i `nexus.assistant`), odwzorowanie odmów Nexusa na odpowiedzi usługi Nexus Mail (403 `assistant-sign-in-required`, 402 `plan-required`, 503 `assistant-unavailable`) i skutki planu. Pierwszy odcinek (przeglądarka do usługi, `POST /v1/assistant/{task}`) opisuje `asystent/apps/assistant/openapi.json` w repozytorium Nexus Mail. Decyzja: ADR-0073 Nexus Mail (asystent wyłącznie przez asystenta Nexusa; bez Ollamy, trybu lokalnego i innych bram modeli).

## Kto korzysta
Nexus (udostępnia), Nexus Mail (usługa asystenta, klient). Kod po stronie Nexus Mail leży w gałęzi `integracja` (jeszcze nie w `main`); Nexus Mail nie działa na produkcji, więc zgodność sprawdzają testy na kodzie, nie ruch. Te same punkty dla przeglądarki Nexus One: umowa `nexus-one/`; token i plany: umowa `konta/`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Nexusie i usłudze asystenta | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł trzech stron | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z sekcji „Testy” | nie (w `.gitignore`) |

## Testy
Testy czytają źródła Nexusa (`NEXUS_KOD`), Nexus Home (`NEXUS_HOME_KOD`) i usługi asystenta Nexus Mail (`NEXUS_MAIL_KOD`; domyślnie repozytorium główne; do scalenia gałęzi `integracja` wskazać drzewo `worktrees/nexus-mail/integracja`), nie uruchamiają ich.

```bash
cd umowy/asystent
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

## Sprzątanie
Środowisko `.venv/` można usunąć i odtworzyć. Po scaleniu gałęzi `integracja` do `main` Nexus Mail wystarczy domyślne repozytorium główne; do tego czasu wskazać jej drzewo w `NEXUS_MAIL_KOD`. Zmianę łamiącą sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`.
