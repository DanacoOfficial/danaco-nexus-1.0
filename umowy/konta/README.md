# Umowa kont Nexus Home

## Cel
Opis (OpenAPI 3.1) tego, czego aplikacje Nexus, Nexus One i Nexus Mail używają od Nexus Home: logowanie OIDC (odkrywanie, authorize z PKCE, token, userinfo, revoke, end-session, JWKS), roszczenia tokenów, punkty „kto to jest i czy ma dostęp" oraz sposób powiadamiania o unieważnieniu dostępu. Pole `x-stan` przy operacjach i schematach oddziela to, co działa w Home (`zaimplementowane`), od propozycji na etap 4 (`zaproponowane`: back-channel logout, klient Nexusa). Klienci Nexus Mail mają adresy powrotu z konfiguracji etapu Home (`NEXUS_HOME_OIDC_ADRESY_KLIENTOW`), a zakres `nexus.mail` daje token dla odbiorcy `nexus-mail`.

## Kto korzysta
Zespoły aplikacji przy przejściu na logowanie kontem Home (etap 4) oraz zaplecze Nexus Home, które musi pozostać zgodne z tym opisem.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Home | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności zaplecza Home z nią | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z sekcji „Testy" | nie (w `.gitignore`) |

## Testy
Testy uruchamiają zaplecze Nexus Home z gałęzi/katalogu Home (`NEXUS_HOME_KOD`) na tymczasowej bazie SQLite w `$TMPDIR` i porównują odpowiedzi ze specyfikacją.

```bash
cd umowy/konta
uv venv .venv
uv pip install --python .venv/bin/python -e "$NEXUS_HOME_KOD/backend" aiosqlite -r pyproject.toml
.venv/bin/pytest
```

`NEXUS_HOME_KOD` to katalog repozytorium nexus-home (`/danaco-projects/danaco-nexus-1.0/nexus-home/kod` albo jego worktree). Bramka: `BRAMKA_PYTHON=$PWD/.venv/bin/python bramka umowy/konta`.

Co sprawdzają testy:
- `test_specyfikacja.py` — poprawność OpenAPI 3.1, `x-stan` przy każdej operacji, zgodność wyliczeń (aplikacje, klienci, zakresy) ze stałymi w kodzie Home;
- `test_zgodnosc.py` — pełne logowanie na prawdziwym zapleczu (authorize, token, odświeżenie, userinfo, dostęp tokenem i kluczem aplikacji, grupa konta w oświadczeniach i dostępie, wylogowanie, zmiana hasła, blokada) i walidacja każdej odpowiedzi (status, nagłówki, treść) względem specyfikacji; test przypominający o zmianie `x-stan`, gdy Home zacznie ogłaszać back-channel logout;
- `test_schemathesis.py` — Schemathesis na działającym procesie Home: wygenerowane żądania, odpowiedzi zgodne z umową, brak błędów 500.

Narzędzia kontroli samej specyfikacji (programy serwera):
```bash
spectral lint openapi.yaml --fail-severity=warn
oasdiff validate openapi.yaml
openapi-generator validate -i openapi.yaml
oasdiff breaking <stara> openapi.yaml --fail-on ERR   # przed zmianą wydaną aplikacjom
```

## Sprzątanie
Środowisko `.venv/` można usunąć i odtworzyć. Zmiana umowy idzie razem ze zmianą w Nexus Home i testami; zmianę łamiącą sprawdza `oasdiff breaking`.
