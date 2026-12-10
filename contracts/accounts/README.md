<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           contracts/accounts/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus 1.0 — Umowa kont Nexus Home

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 |
| **Rodzaj** | Platforma aplikacji: Nexus, Nexus Home, Nexus One, Nexus Mail i usługi wspólne |
| **Opis** | Platforma łączy asystenta pracy z agentem AI (Nexus), konta, plany i płatności (Nexus Home), przeglądarkę (Nexus One) oraz pocztę (Nexus Mail) w jednym koncie. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Umowa kont Nexus Home |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · zespoły aplikacji |
| **Przeznaczenie** | Opisuje umowę (OpenAPI 3.1), której Nexus Home udostępnia aplikacjom logowanie, dostęp, plan i limity, rozliczenie, rejestrację i zdarzenia konta, oraz sposób sprawdzania zgodności |
| **Zakres** | logowanie OIDC, roszczenia tokenów, dostęp, rozliczenie, wyszukiwanie konta, back-channel logout, panel konta Home, rejestracja, zdarzenia konta; testy zgodności |
| **Poza zakresem** | usuwanie danych Sync — [Umowa usuwania i widoku danych Sync](../sync/README.md); skrzynki — [Umowa skrzynek](../mailboxes/README.md) |
| **Dokument nadrzędny** | [Umowy między aplikacjami](../README.md) |
| **Dokumenty powiązane** | [Umowa usuwania i widoku danych Sync](../sync/README.md) · [Umowa skrzynek](../mailboxes/README.md) · [Umowa Nexus z aplikacjami](../nexus-one/README.md) · [Umowa asystenta](../assistant/README.md) · [Umowa rodzin i organizacji](../family-organization/README.md) · [Testy end-to-end platformy](../../tests/e2e/platform/README.md) |
| **Źródła normatywne** | `contracts/accounts/openapi.yaml` · `contracts/accounts/testy/` · kod Nexus Home (`DANACO_NEXUS_1_HOME_CODE`) |
| **Zasada nadrzędna** | Specyfikacja i zaplecze Home zmieniają się razem; niezgodność wykrywają testy zgodności |

---

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Testy](#4-testy)
5. [Konfiguracja Home dla aplikacji](#5-konfiguracja-home-dla-aplikacji)
6. [Zmiany wydane aplikacjom](#6-zmiany-wydane-aplikacjom)
7. [Zakres umowy względem kodu Home](#7-zakres-umowy-względem-kodu-home)
8. [Rejestracja, usunięcie konta i dane ponad plan](#8-rejestracja-usunięcie-konta-i-dane-ponad-plan)
9. [Sprzątanie](#9-sprzątanie)
10. [Kryteria odbioru](#10-kryteria-odbioru)

---

## 1. Cel

Opis (OpenAPI 3.1) tego, czego aplikacje Nexus, Nexus One i Nexus Mail używają od Nexus Home:

| Obszar | Zawartość |
|---|---|
| logowanie OIDC | odkrywanie, authorize z PKCE, token, userinfo, revoke, end-session, JWKS |
| roszczenia tokenów | pola tokenów dostępu i tożsamości; `id_token` i `userinfo` niosą wyłącznie tożsamość (`sub`, adres, nazwa), bez planu |
| dostęp | punkty „kto to jest i czy ma dostęp” |
| rozliczenie | praca w aplikacji: plan i limity, kredyty; kont próbnych i gościa nie ma |
| wyszukiwanie | konto po adresie, dla zaufanych usług |
| wylogowanie | wysyłanie back-channel logout do aplikacji |
| panel konta Home | sesje, dziennik bezpieczeństwa, logowanie zewnętrzne Google i Microsoft, SAML organizacji — trasy, które wołają strony Home, a nie aplikacje |
| rejestracja i zdarzenia konta | rejestracja z adresem `@nexus.mail.pl`, sprawdzenie dostępności adresu, zdarzenia `konto_usuniete` i `dane_ponad_plan_do_usuniecia` (rozdz. „Rejestracja, usunięcie konta i dane ponad plan”) |

Pole `x-stan` przy operacjach i schematach oddziela to, co działa w Home (`zaimplementowane`), od propozycji
(`zaproponowane`): odbiór odpowiedzi SAML `/saml/{organizacja}/acs` odpowiada 503 do czasu zatwierdzenia biblioteki
podpisu XML. Witryna Nexusa (`nexus-web`) ma adresy powrotu od adresu aplikacji etapu (`DANACO_NEXUS_1_HOME_ADDRESSES_APP`),
klienci Nexus Mail — z konfiguracji etapu Home (`DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS`); zakres `nexus.mail` daje token dla
odbiorcy `nexus-mail`.
Klienci Nexus Mail to `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`, `nexus-mail-desktop`
(Nexus Mail na komputer) i `nexus-mail-mobile`. Parametr `prompt=create` operacji `authorize` służy do rejestracji konta
Home z aplikacji: bez sesji kieruje na formularz rejestracji z powrotem do tego samego `authorize`, z sesją jest ignorowany;
Home ogłasza go w `prompt_values_supported` (`none`, `login`, `create`).

---

## 2. Kto korzysta

| Odbiorca | Do czego |
|---|---|
| Zespoły aplikacji | przejście na logowanie kontem Home |
| Zaplecze Nexus Home | pozostaje zgodne z tym opisem |

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Home | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności zaplecza Home z nią | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z rozdz. „Testy” | nie (w `.gitignore`) |
| `README.md` | ten opis | ręcznie | tak |

---

## 4. Testy

Testy uruchamiają zaplecze Nexus Home z katalogu `nexus-home/` tego monorepo (zależność: pakiet `nexus-home/backend` z
argon2, SQLAlchemy i aiosqlite; bez niego testy konta są pomijane z podaniem powodu) na tymczasowej bazie SQLite w
`$TMPDIR` i porównują odpowiedzi ze specyfikacją.

```bash
cd contracts/accounts
uv venv .venv
uv pip install --python .venv/bin/python -e ../../nexus-home/backend aiosqlite -r pyproject.toml
.venv/bin/pytest
```

`DANACO_NEXUS_1_HOME_CODE` jest opcjonalnym nadpisaniem katalogu `nexus-home` (domyślnie `nexus-home/` w korzeniu monorepo; tak czyta
kod `test_specification.py`). Kontrola: `QUALITY_CHECK_PYTHON=$PWD/.venv/bin/python danaco-quality-check contracts/accounts`.

| Plik testu | Co sprawdza |
|---|---|
| `test_specification.py` | poprawność OpenAPI 3.1, `x-stan` przy każdej operacji, zgodność wyliczeń (aplikacje, klienci, zakresy) ze stałymi w kodzie Home, zdarzenia konta, rejestracja, brak limitów poczty w `LimityPlanu`, zgodność `x-stan` z obecnością nazw zdarzeń w kodzie Home |
| `test_compliance.py` | pełne logowanie na prawdziwym zapleczu (authorize, token, odświeżenie, userinfo, dostęp tokenem i kluczem aplikacji, brak pól planu `nexus_*` w `id_token` i `userinfo`, wylogowanie, zmiana hasła, blokada) i walidacja każdej odpowiedzi (status, nagłówki, treść) względem specyfikacji; test przypominający o zmianie `x-stan`, gdy Home zacznie ogłaszać back-channel logout |
| `test_settlement.py` | logowanie klientem `nexus-web` (adres powrotu i strona po wylogowaniu na hoście Nexusa, wymiana z kluczem aplikacji), rozliczenie konta, sprawdzenie przed zleceniem, obciążenie jednorazowe po kluczu, konta próbne i błędy tych punktów |
| `test_schemathesis.py` | Schemathesis na działającym procesie Home: wygenerowane żądania, odpowiedzi zgodne z umową, brak błędów 500 |

Narzędzia kontroli samej specyfikacji (programy serwera):

```bash
spectral lint openapi.yaml --fail-severity=warn
oasdiff validate openapi.yaml
openapi-generator validate -i openapi.yaml
oasdiff breaking <stara> openapi.yaml --fail-on ERR   # przed zmianą wydaną aplikacjom
```

---

## 5. Konfiguracja Home dla aplikacji

| Zmienna | Znaczenie |
|---|---|
| `DANACO_NEXUS_1_HOME_KEYS_APP` | skróty kluczy serwerów aplikacji (`nexus-home-cli klucz-aplikacji <aplikacja>`); klucz otwiera `/api/access/accounts/…`, rozliczenie, kredyty i (tylko `nexus`) konta próbne |
| `DANACO_NEXUS_1_HOME_ADDRESSES_APP` | adresy aplikacji na własnych hostach, w postaci `{"nexus": "https://nexus.danaco-nexus.pl"}`; bez wpisu klient `nexus-web` nie zaloguje (authorize odpowiada 400) |

---

## 6. Zmiany wydane aplikacjom

Zmiana niezgodna wstecz z 15.11.2026 (decyzja Danaco Official; klientów jeszcze nie ma): schemat `PolaKonta`
(`id_token`, `userinfo`) traci oświadczenia `nexus_plan`, `nexus_active`, `nexus_uslugi`, `nexus_krotnosc_agenta`,
`nexus_apps` i `nexus_grupa`; wymagane jest tylko `sub`. Aplikacja czyta plan, usługi, limity i dostęp z
`/api/access/me` albo `/api/access/accounts/{id}` (schemat `Dostep` bez zmian). `oasdiff breaking` zgłasza usunięcie
właściwości odpowiedzi; Nexus (`nexus/backend/nexus/home/login.py`, `sessions.py`) pyta o decyzję `/api/access`
przy logowaniu i przy odświeżeniu sesji, a Nexus Mail i Nexus One Sync oświadczeń planu z tokenu nie czytają.

Polecenie `oasdiff breaking` względem poprzedniej wersji zgłasza dodanie `nexus-web` do wyliczenia klientów w treści
tokenów (`response-property-enum-value-added`). Token z `client_id` i `aud` równym `nexus-web` dostaje wyłącznie klient
`nexus-web`, więc istniejący klienci Nexus One takiej wartości nie zobaczą.

---

## 7. Zakres umowy względem kodu Home

| Obszar | Stan |
|---|---|
| odpowiedź dostępu | schemat `Dostep` (odpowiedzi `/api/access/*`) opisuje stan kodu Home w `nexus-home/`: `plan` zawsze podany dla konta aktywnego i wymagane pole `limity`; oba pola mają `x-stan: zaimplementowane` |
| kod Home w `nexus-home/` | umowa opisuje kod Home: drugi składnik, `acr`/`amr`, `prompt=login`, `prompt=create` (rejestracja konta Home z aplikacji, bez sesji kieruje na `/create-account`), `max_age`, `acr_values`, back-channel logout, trasy sesji, dziennika, logowania zewnętrznego i SAML, wyszukiwanie konta |
| wskazanie kodu Home | testy zgodności czytają kod z `nexus-home/` w korzeniu monorepo; inny katalog wskazuje opcjonalna zmienna `DANACO_NEXUS_1_HOME_CODE` |
| program kont | logowanie, sesje, drugi składnik, OIDC, SSO, SAML, rejestracja, eksport i zdarzenia konta realizuje pakiet `nexus-home/backend/nexus_accounts` (program kont, ADR-0021 Nexus Home); dostęp, plan, limity i rozliczenie (`/api/access/*`) zostają w `nexus_home`. Adresy i wystawca w umowie nie zmieniają się: po wdrożeniu programu kont Caddy kieruje trasy kont do usługi `danaco-nexus-accounts` (127.0.0.1:8922, staging 8923) |

---

## 8. Rejestracja, usunięcie konta i dane ponad plan

Operacje `zalozKonto` (`POST /api/account/registration`), `sprawdzDostepnoscAdresu` i webhook `zdarzeniaKonta` (zdarzenia
`konto_usuniete` i `dane_ponad_plan_do_usuniecia`) mają `x-stan: zaimplementowane`: umowa jest wyrównana do kodu Home w
`nexus-home/`.

| Aspekt | Treść |
|---|---|
| Rejestracja | przyjmuje `adres`, `nazwa` albo dawne `email` (`name` i `plan` opcjonalne); odpowiedź 201 niesie `dalej`, `plan_do_zakupu` i `platnosc_url` (strona planów, nie sesja Stripe) |
| Odbiorcy zdarzeń | z nagłówkiem `X-Nexus-Sekret` (osobny sekret na aplikację) na adres każdej aplikacji: Nexus `/api/internal/account-events`, Sync i Mail `/internal/account-events`; Home uznaje 200, 202 i 204 |
| Ponawianie | po 1, 10 i 60 minutach, potem co godzinę do skutku; odmowa trwała (400, 404, 410, 422) kończy ponawianie |
| Blokada prawna | Nexus Mail odpowiada 409 `legal-hold`, gdy po usunięciu reszty konta zostaje skrzynka pod blokadą prawną; to odpowiedź ponawialna (reszta konta jest już usunięta) |
| Poczta | bez limitów wysyłania i odbierania, więc `LimityPlanu` nie zawiera limitów poczty |
| Test | `test_specification.py` pilnuje zgodności `x-stan` z obecnością nazw zdarzeń w kodzie Home (opcjonalna zmienna `DANACO_NEXUS_1_HOME_CODE` kieruje go na inny katalog Home) |

---

## 9. Sprzątanie

Środowisko `.venv/` można usunąć i odtworzyć. Zmiana umowy idzie razem ze zmianą w Nexus Home i testami; zmianę łamiącą
sprawdza `oasdiff breaking`.

---

## 10. Kryteria odbioru

| Warunek sprawdzalny | Sposób sprawdzenia |
|---|---|
| Specyfikacja jest poprawnym OpenAPI 3.1 | `test_specification.py`, `spectral lint openapi.yaml --fail-severity=warn` |
| Zaplecze Home odpowiada zgodnie ze specyfikacją | `test_compliance.py`, `test_schemathesis.py` |
| Zmiana nie łamie aplikacji | `oasdiff breaking <stara> openapi.yaml --fail-on ERR` |

---

*Koniec dokumentu. Umowa kont Nexus Home — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
