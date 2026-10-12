# Umowa kont Nexus Home

## Cel
Opis (OpenAPI 3.1) tego, czego aplikacje Nexus, Nexus One i Nexus Mail używają od Nexus Home: logowanie OIDC (odkrywanie, authorize z PKCE, token, userinfo, revoke, end-session, JWKS), roszczenia tokenów, punkty „kto to jest i czy ma dostęp", rozliczenie pracy w aplikacji (plan i limity, kredyty; kont próbnych i gościa nie ma), wyszukiwanie konta po adresie dla zaufanych usług, wysyłanie back-channel logout do aplikacji oraz trasy panelu konta Home (sesje, dziennik bezpieczeństwa, logowanie zewnętrzne Google i Microsoft, SAML organizacji), które wołają strony Home, a nie aplikacje. Pole `x-stan` przy operacjach i schematach oddziela to, co działa w Home (`zaimplementowane`), od propozycji (`zaproponowane`: odbiór odpowiedzi SAML `/saml/{organizacja}/acs`, który odpowiada 503 do czasu zatwierdzenia biblioteki podpisu XML). Witryna Nexusa (`nexus-web`) ma adresy powrotu od adresu aplikacji etapu (`NEXUS_HOME_ADRESY_APLIKACJI`), klienci Nexus Mail — z konfiguracji etapu Home (`NEXUS_HOME_OIDC_ADRESY_KLIENTOW`); zakres `nexus.mail` daje token dla odbiorcy `nexus-mail`.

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

`NEXUS_HOME_KOD` to katalog repozytorium nexus-home (`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus-home` albo jego worktree). Bramka: `BRAMKA_PYTHON=$PWD/.venv/bin/python bramka umowy/konta`.

Co sprawdzają testy:
- `test_specyfikacja.py` — poprawność OpenAPI 3.1, `x-stan` przy każdej operacji, zgodność wyliczeń (aplikacje, klienci, zakresy) ze stałymi w kodzie Home;
- `test_zgodnosc.py` — pełne logowanie na prawdziwym zapleczu (authorize, token, odświeżenie, userinfo, dostęp tokenem i kluczem aplikacji, grupa konta w oświadczeniach i dostępie, wylogowanie, zmiana hasła, blokada) i walidacja każdej odpowiedzi (status, nagłówki, treść) względem specyfikacji; test przypominający o zmianie `x-stan`, gdy Home zacznie ogłaszać back-channel logout;
- `test_rozliczenie.py` — logowanie klientem `nexus-web` (adres powrotu i strona po wylogowaniu na hoście Nexusa, wymiana z kluczem aplikacji), rozliczenie konta, sprawdzenie przed zleceniem, obciążenie jednorazowe po kluczu, konta próbne i błędy tych punktów;
- `test_schemathesis.py` — Schemathesis na działającym procesie Home: wygenerowane żądania, odpowiedzi zgodne z umową, brak błędów 500.

Narzędzia kontroli samej specyfikacji (programy serwera):
```bash
spectral lint openapi.yaml --fail-severity=warn
oasdiff validate openapi.yaml
openapi-generator validate -i openapi.yaml
oasdiff breaking <stara> openapi.yaml --fail-on ERR   # przed zmianą wydaną aplikacjom
```

## Konfiguracja Home dla aplikacji
- `NEXUS_HOME_KLUCZE_APLIKACJI` — skróty kluczy serwerów aplikacji (`nexus-home-cli klucz-aplikacji <aplikacja>`); klucz otwiera `/api/dostep/konta/…`, rozliczenie, kredyty i (tylko `nexus`) konta próbne.
- `NEXUS_HOME_ADRESY_APLIKACJI` — adresy aplikacji na własnych hostach, np. `{"nexus": "https://nexus.danaco-nexus.pl"}`; bez wpisu klient `nexus-web` nie zaloguje (authorize odpowiada 400).

## Zmiany wydane aplikacjom
`oasdiff breaking` względem poprzedniej wersji zgłasza dodanie `nexus-web` do wyliczenia klientów w treści tokenów (`response-property-enum-value-added`). Token z `client_id`/`aud` równym `nexus-web` dostaje wyłącznie klient `nexus-web`, więc istniejący klienci Nexus One takiej wartości nie zobaczą.

## Sprzątanie
Środowisko `.venv/` można usunąć i odtworzyć. Zmiana umowy idzie razem ze zmianą w Nexus Home i testami; zmianę łamiącą sprawdza `oasdiff breaking`.

## Odpowiedź dostępu po scaleniu `dostep-plan-limity`
Schemat `Dostep` (odpowiedzi `/api/dostep/*`) opisuje stan Home `main`: `plan` zawsze podany dla konta aktywnego i wymagane pole `limity`; oba pola mają `x-stan: zaimplementowane`. Testy zgodności `test_zgodnosc.py` na `main` Home nie wymagają już wskazywania gałęzi.

## Zgodność z gałęzią `realizacja-nexus-home`
Umowa opisuje kod Home z gałęzi `realizacja-nexus-home` (drugi składnik, `acr`/`amr`, `prompt=login`, `max_age`, `acr_values`,
back-channel logout, trasy sesji, dziennika, logowania zewnętrznego i SAML, wyszukiwanie konta). Do jej scalenia z `main` Home
testy zgodności kierują na drzewo tej gałęzi zmienną `NEXUS_HOME_KOD` (`worktrees/nexus-home/realizacja-nexus-home`); na samym
`main` Home część testów (odkrywanie z polami `backchannel_logout_*`, `acr_values_supported`) wskazałaby różnicę.

## Rejestracja, usunięcie konta i dane ponad plan (decyzje 33–37)
Operacje `zalozKonto` (`POST /api/konto/rejestracja`), `sprawdzDostepnoscAdresu` i webhook `zdarzeniaKonta` (zdarzenia `konto_usuniete` i
`dane_ponad_plan_do_usuniecia`) mają `x-stan: zaimplementowane`: umowa jest wyrównana do kodu Home z gałęzi `realizacja-2-home` (commity `9b922dac`
i `b6522430`). Rejestracja przyjmuje `adres`, `nazwa` albo dawne `email` (`name` i `plan` opcjonalne), a odpowiedź 201 niesie `dalej`, `plan_do_zakupu`
i `platnosc_url` (strona planów, nie sesja Stripe). Zdarzenia przychodzą z nagłówkiem `X-Nexus-Sekret` na adres każdej aplikacji (Nexus
`/api/wewnetrzne/zdarzenia-konta`, Sync i Mail `/wewnetrzne/zdarzenia-konta`; Home uznaje 200, 202 i 204) i są ponawiane do skutku. Test
`test_specyfikacja.py` pilnuje zgodności `x-stan` z obecnością nazw zdarzeń w kodzie Home (zmienna `NEXUS_HOME_KOD` kieruje go na drzewo gałęzi). Poczta nie ma limitów
wysyłania i odbierania, więc `LimityPlanu` nie zawiera limitów poczty.
