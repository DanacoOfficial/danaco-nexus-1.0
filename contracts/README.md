<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           contracts/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus 1.0 — Umowy między aplikacjami

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 |
| **Rodzaj** | Platforma aplikacji: Nexus, Nexus Home, Nexus One, Nexus Mail i usługi wspólne |
| **Opis** | Platforma łączy asystenta pracy z agentem AI (Nexus), konta, plany i płatności (Nexus Home), przeglądarkę (Nexus One) oraz pocztę (Nexus Mail) w jednym koncie. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Umowy między aplikacjami |
| **Klasa dokumentu** | Nawigacja |
| **Odbiorcy** | deweloper · zespoły aplikacji · koordynator wdrożeń |
| **Przeznaczenie** | Wskazuje umowy API między aplikacjami Nexus 1.0, ich stan, zasady planów i uprawnień oraz sposób uruchamiania testów zgodności |
| **Zakres** | wykaz umów, plany i uprawnienia, wspólne pliki umowy, uruchomienie testów umów |
| **Poza zakresem** | treść poszczególnych umów — dokumenty z pola „Dokumenty powiązane” |
| **Dokument nadrzędny** | [Repozytorium główne Danaco Nexus 1.0](../README.md) |
| **Dokumenty powiązane** | [Umowa kont Nexus Home](accounts/README.md) · [Umowa usuwania i widoku danych Sync](sync/README.md) · [Umowa rodzin i organizacji](family-organization/README.md) · [Umowa Nexus z aplikacjami](nexus-one/README.md) · [Umowa asystenta](assistant/README.md) · [Umowa skrzynek](mailboxes/README.md) · Platforma Nexus 1.0 |
| **Źródła normatywne** | `umowy/*/openapi.yaml` · `umowy/*/testy/` |
| **Zasada nadrzędna** | Aplikacja udostępniająca API sprawdza w kontroli, że zmiana nie łamie umowy; aplikacje korzystające sprawdzają, że działają z wersją z produkcji |

---

## Spis treści

1. [Cel](#1-cel)
2. [Wykaz umów](#2-wykaz-umów)
3. [Plany i uprawnienia](#3-plany-i-uprawnienia)
4. [Wspólne pliki umowy](#4-wspólne-pliki-umowy)
5. [Uruchomienie testów umów](#5-uruchomienie-testów-umów)
6. [Kryteria odbioru](#6-kryteria-odbioru)

---

## 1. Cel

Każda umowa to specyfikacja OpenAPI 3.1 z testami zgodności. Każda operacja ma pole `x-stan` (schematy i pola tylko tam,
gdzie stan różni się od operacji, w umowie `konta/`): `zaimplementowane` (działa w kodzie i jest sprawdzane testami) albo
`zaproponowane`. Testy zgodności czytają źródła obu stron (nie uruchamiają aplikacji), a kod komponentów
(`nexus/`, `nexus-home/`, `nexus-one/`, `nexus-mail/`) znajdują domyślnie w korzeniu monorepo; inne katalogi można
wskazać opcjonalnymi zmiennymi `DANACO_NEXUS_1_CODE`, `DANACO_NEXUS_1_HOME_CODE`, `DANACO_NEXUS_1_ONE_CODE`, `DANACO_NEXUS_1_MAIL_CODE`; sposób uruchomienia
jest w README każdej umowy.

---

## 2. Wykaz umów

Stan z 2026-10-12.

| Katalog | Udostępnia | Korzystają | Co | Stan |
|---|---|---|---|---|
| `konta/` | Nexus Home | Nexus, Nexus One, Nexus Mail | logowanie OIDC (klienci wszystkich aplikacji), dostęp, plan i limity, rozliczenie i kredyty, unieważnienie dostępu, rejestracja z adresem `@nexus.mail.pl` i planem, zdarzenia `konto_usuniete` i `dane_ponad_plan_do_usuniecia` | zaimplementowane po stronie Home (`nexus-home/`), w tym `acr`/`amr` w `id_token`, `prompt=login`, `prompt=create`, `max_age`, `acr_values`, wysyłanie back-channel logout (odbiorcy: Nexus Mail i konto Nexus One; Nexus: `POST /api/auth/home/logout-backend`), trasy panelu konta `sesje`, `dziennik`, `sso`, `/api/access/search`; odbiór SAML `/saml/{organizacja}/acs` to `zaproponowane` (503 do czasu zatwierdzenia biblioteki podpisu XML); `plan` zawsze podany i pole `limity` w odpowiedzi dostępu; poczta bez limitów to zasada dla Nexus Mail |
| `sync/` | Nexus One Sync | Nexus Home | usuwanie danych Sync konta usuniętego w Home, odbiornik zdarzeń konta Home (`POST /internal/account-events`) oraz widok i czyszczenie danych Sync w panelu konta | zaimplementowane po obu stronach; ścieżki plików sekretów sprawdza test |
| `rodzina-firma/` | Nexus | Nexus Home, Nexus One | zasady profilu przeglądarki, katalog zasad organizacji, rodziny i organizacje zarządzane z panelu konta Home | zaimplementowane po obu stronach: Home w `nexus-home/`, Nexus w `nexus/` (`nexus_one/catalog_rules.py`); trasa `GET /api/nexus-one/directory-rules` należy do tej umowy, nie do `nexus-one/` |
| `nexus-one/` | Nexus | Nexus One (przeglądarka) | uprawnienia konta, zasady profilu, dostęp WebDAV urządzenia, kalendarz (odczyt i dodanie wydarzenia), rozmowy i przebiegi asystenta ze strumieniem SSE, pliki chmury, kody odmów 402, zakresy tokenu Home | zaimplementowane po stronie Nexusa; `POST /api/nexus-one/calendar/events` i część `/api/cloud/*` bez klienta w przeglądarce (`x-klient: brak`) |
| `asystent/` | Nexus | Nexus Mail (usługa asystenta) | rozmowa incognito z asystentem Nexusa tokenem Home (`nexus.assistant`), materiał poczty w `kontekst_strony`, odwzorowanie odmów | zaimplementowane w `nexus-mail/` (odwzorowanie źródła rozmowy po stronie Nexusa w `nexus/`); Nexus Mail nie działa na produkcji |
| `skrzynki/` | Nexus Mail (trasy usługowe) i serwer poczty Stalwart (API zarządzania) | Nexus Home, Nexus Mail (Nexus do wycofania) | trasy usługowe zakładania i usuwania skrzynki konta oraz sprawdzenia nazwy, brak limitów poczty, blokada prawna wygrywa z usunięciem konta, adres usuniętej skrzynki zarezerwowany 365 dni, opis stanu obecnego na Stalwarcie | trasy usługowe `zaimplementowane` w `nexus-mail/`; stan obecny `zaimplementowane` do wycofania modułu skrzynek Nexusa |

Nexus Mail korzysta z umów `konta/` (klienci `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`,
`nexus-mail-desktop` (Nexus Mail na komputer), `nexus-mail-mobile`, zakres `nexus.mail`), `asystent/` i `skrzynki/`.

---

## 3. Plany i uprawnienia

Plan konta podaje Nexus Home (umowa `konta/`, sekcja „Kto egzekwuje plan”); egzekwuje go aplikacja. Plan,
rozliczenie, limity i dostęp do aplikacji są przy identyfikatorze konta (`sub`) i aplikacje czytają je z
`/api/access/*`; token logowania (`id_token`, `userinfo`) służy wyłącznie uwierzytelnieniu: `sub`, adres, nazwa
(decyzja planu wykonawczego, wdrażana w pierwszym pakiecie). Konta klientów prowadzi program kont `nexus-accounts`
(konto systemowe `danaco-nexus-auth`), wydzielany z Nexus Home w pierwszym pakiecie; konto klienta pozostaje kontem
Nexus Home.

| Aplikacja | Egzekwowanie |
|---|---|
| Nexus | usługa `agent` (402), kredyty, limity zadań i miejsca |
| Nexus One (przeglądarka) | przez Nexusa (umowa `nexus-one/`) |
| Nexus One Sync | plan i limity czytane z Home przy weryfikacji tokenu (odświeżane w tle), enum planów zgodny z Home; limitów zależnych od planu Sync jeszcze nie egzekwuje |
| Nexus Mail | tylko flaga `dostep`, bez limitów zależnych od planu |

---

## 4. Wspólne pliki umowy

| Plik/katalog | Rola |
|---|---|
| `openapi.yaml` | specyfikacja |
| `.spectral.yaml` | reguły lintu (`spectral lint openapi.yaml --fail-severity=warn`) |
| `pyproject.toml` | zależności testów zgodności |
| `testy/` | testy specyfikacji i zgodności źródeł obu stron |
| `README.md` | cel, korzystający, wykaz, testy, sprzątanie |
| `.venv/` | środowisko testów (nie w repozytorium) |

Zmianę łamiącą sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`. Sekrety wspólne aplikacji leżą w
`$DANACO_NEXUS_1_SECRETS_DIR/...` (ścieżki w opisach umów); wartości nigdy nie trafiają do repozytorium.

---

## 5. Uruchomienie testów umów

Testy czytają kod komponentów z korzenia monorepo (`nexus/`, `nexus-home/`, `nexus-one/`, `nexus-mail/`), więc polecenie
nie wymaga żadnych zmiennych środowiskowych. Zmienne `DANACO_NEXUS_1_CODE`, `DANACO_NEXUS_1_HOME_CODE`, `DANACO_NEXUS_1_ONE_CODE` i `DANACO_NEXUS_1_MAIL_CODE`
są opcjonalnymi nadpisaniami katalogów komponentów (na przykład inne drzewo robocze); pliki testów mają unikalne nazwy
(`test_umowa_<umowa>.py`), więc jeden przebieg obejmuje wszystkie umowy.

Zależności każdej umowy są zadeklarowane w jej `pyproject.toml` (`pyjwt[crypto]` w `konta/`, `jsonschema` w `konta/` i
`rodzina-firma/`, `openapi-spec-validator` w pozostałych) i instalują się do jej własnego `.venv` (polecenia w README
każdej umowy). Jedno uruchomienie wszystkich umów z korzenia repozytorium w środowisku bez tych pakietów kończy się
błędami wczytania testów (`No module named 'jwt'`, `'jsonschema'`, `'openapi_spec_validator'`), więc takie środowisko
dostaje je wspólnie, z sumy deklaracji. `--no-project` nie buduje środowiska z `pyproject.toml` w katalogu bieżącym,
a umowa `konta/` ma osobny przebieg, bo uruchamia zaplecze Nexus Home (pakiet `nexus-home/backend` z zależnościami
argon2-cffi, SQLAlchemy i aiosqlite):

```bash
uv run --no-project --with 'pytest>=9' --with 'pytest-xdist>=3' --with 'pyyaml>=6' --with 'jsonschema>=4.26' \
  --with 'openapi-spec-validator>=0.7' \
  python -m pytest -n 4 -q -p no:cacheprovider --import-mode=importlib \
  contracts/sync contracts/assistant contracts/nexus-one contracts/family-organization contracts/mailboxes
uv run --no-project --with 'pytest>=9' --with 'pytest-xdist>=3' --with 'pyyaml>=6' --with 'jsonschema>=4.26' \
  --with 'openapi-spec-validator>=0.7' --with 'schemathesis>=4.28,<5' --with 'httpx>=0.28,<1' \
  --with 'pyjwt[crypto]>=2.10,<3' --with aiosqlite --with-editable nexus-home/backend \
  python -m pytest -n 4 -q -p no:cacheprovider contracts/accounts
```

Bez pakietu `nexus-home/backend` testy umowy `konta/` są pomijane (skip) z podaniem powodu, a pozostałe umowy działają
bez Home.

---

## 6. Kryteria odbioru

| Warunek sprawdzalny | Sposób sprawdzenia |
|---|---|
| Każda umowa ma wiersz w tabeli rozdz. „Wykaz umów” | porównanie z `ls umowy` |
| Każda operacja ma `x-stan` | testy specyfikacji w `umowy/*/testy` |
| Testy zgodności przechodzą | polecenie `uv run … pytest` z rozdz. „Uruchomienie testów umów” |

---

*Koniec dokumentu. Umowy między aplikacjami — Nawigacja, wersja 1.0, 2026-11-15.*

---
*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
