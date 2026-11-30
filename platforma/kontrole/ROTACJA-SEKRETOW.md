<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Rotacja sekretów Danaco Nexus (ns341156)

Wykaz obejmuje każdy plik katalogów sekretów etapów (`/etc/danaco/secrets/danaco-nexus-1.0/nexus/production`
i `/etc/danaco/secrets/danaco-nexus-1.0/nexus/staging`: pliki `*.env` i pojedyncze sekrety), pliki `config/`
production i stagingu bez sekretów (`chmura/`, `postgres/`, `qdrant/`, `valkey/`, `assetlinks.json`) oraz tokeny Code CLI
w profilu (`dane/claude-profil/oauth-token`, `oauth-tokeny/konto-N`). Wartości nie ma tu i nie
wypisuje się ich na ekran — zapisują je skrypty `deploy/zapisz-*.sh` (wczytanie bez echa, prawa 600,
konto `danaco-nexus`; tokeny Code CLI — konto agenta etapu B `danaco-nexus-agent`, właściciel profilu).

## Zasady

- **Bez kopii konfiguracji pod przyrostkami nazw.** Plików `*.przed-*` nie zostawia się w katalogach
  konfiguracji: leżąca obok stara wartość sekretu jest dodatkowym miejscem wycieku (część takich plików
  należy do roota). Serwer nie ma kopii zapasowej — mechanizm kopii usunął właściciel. Kontrola doctor
  „pliki konfiguracji” ostrzega o każdym pliku spoza wykazu niżej.
- Każda wymiana: blokada promocji (`flock /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/poprzednie/.blokada`), zapis
  nowej wartości, restart wskazanych usług w jednym oknie, `deploy/nexus-cli.sh doctor` (i `--przedsionek`).
- Po wymianie: **unieważnić starą wartość u wystawcy** i zapisać w dzienniku operacji datę i nazwę pliku
  (bez wartości). Sekret, który mógł wyciec, wymienia się najpierw, a dochodzenie prowadzi potem
  (nexus/dokumentacja/eksploatacja/INCYDENTY.md).

Klucze Stripe, klucze podpisu OIDC i sekret serwera Sync Nexus One należą do Nexus Home
(konta, płatności i usuwanie danych Sync) — ich wymianę opisuje `nexus-home/kod/deploy/README.md`.

## Production — `/etc/danaco/secrets/danaco-nexus-1.0/nexus/production` (sekrety) i `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config` (pliki bez sekretów)

Pliki z kolumny „Plik” leżą w katalogu sekretów etapu; w `config/` zostają tylko `chmura/` (`Caddyfile`, `php/`,
`sso-sekret.caddy`), `postgres/`, `qdrant/`, `valkey/` i `assetlinks.json`. Skrypty `deploy/zapisz-*.sh`,
`deploy/instalacja.sh` i `deploy/chmura/*.sh` zapisują sekrety w katalogu sekretów (kontrola doctor „pliki
konfiguracji” ostrzega o sekrecie, który został w `config/`).

| Plik | Co to jest | Wystawca / źródło | Wymiana | Restart |
|---|---|---|---|---|
| `home-app-key` | klucz aplikacji Nexusa w Nexus Home (`/api/dostep/*`: konta, plany, kredyty) | Nexus Home: `nexus-home-cli.sh production klucz-aplikacji nexus` — klucz dla Nexusa, skrót do konfiguracji Home | nowy klucz poleceniem Home, zapis pliku (600, konto `danaco-nexus`), przeładowanie Home z nowym skrótem; stary skrót usunięty z konfiguracji Home | Home (przeładowanie); Nexus czyta plik przy każdym wywołaniu |
| `google-api-key` | klucz Google Cloud (mowa: TTS/STT) | Google Cloud Console → Dane logowania: nowy klucz z tymi samymi ograniczeniami API | `deploy/zapisz-klucz-google.sh`, potem usunięcie starego klucza w konsoli | api, worker |
| `semantic-scholar-key` (opcjonalny; dziś brak — wyszukiwanie bez klucza) | klucz API Semantic Scholar | formularz Semantic Scholar | `deploy/zapisz-klucz-semantic-scholar.sh` | worker |
| `cloud-token` | hasło aplikacji Nexusa w Nextcloud (WebDAV) | Nextcloud `occ` (konto usług Nexusa) — nowe hasło aplikacji | `deploy/chmura/konfiguracja.sh` zakłada brakujące; wymiana: nowe hasło aplikacji przez `deploy/chmura/occ.sh`, zapis pliku, usunięcie starego hasła aplikacji | api, worker |
| `cloud-sso-secret` | sekret logowania jednokrotnego (Caddy → FrankenPHP) — kopia dla serwera chmury | `/etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret` (źródło, `caddy:caddy` 0600) | nowa wartość wprost w `/etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret` (`openssl rand -hex 32`), `deploy/instalacja.sh` kopiuje ją tutaj; test `deploy/chmura/sprawdz-sso-sekret.sh` | danaco-caddy (przeładowanie) i danaco-nexus-cloud w jednym oknie |
| `chmura/` (`Caddyfile`, `php/`, `sso-sekret.caddy`) | konfiguracja serwera chmury z szablonów `deploy/chmura/` | `platforma/kontrole/renderuj.py`, `deploy/instalacja.sh` | render z repozytorium (bez sekretów — sekret czytany z pliku) | danaco-nexus-cloud |
| `system-mail.json` | konto `noreply` portalu w Stalwarcie (login, hasło, serwery) | Stalwart (konto systemowe) | nowe hasło konta w Stalwarcie, zapis pliku 600 w formacie z docs/portal/README.md (też kopia w konfiguracji stagingu) | api, worker, staging, worker-staging |
| `test-mail.env`, `test-production-mail.env`, `test-balance-mail.env` | skrzynki testowe w Stalwarcie do sprawdzeń po wdrożeniu (`NEXUS_TEST_LOGIN=`, `NEXUS_TEST_HASLO=`, plik 600): `test-poczta@nexus.mail.pl` (moduł Poczta, karta 61), `test-produkcja@danaco-nexus.pl` (poczta konta testu dymnego, karta 03) i `test-saldo@danaco-nexus.pl` (poczta konta z małym saldem — bez skrzynki wiadomości portalu zostają w kolejce) | konta w Stalwarcie założone przez administratora (`stalwart-cli create Account/User`), poza planem `deploy/poczta/konfiguracja.ndjson` | nowe hasło konta w Stalwarcie (`stalwart-cli update`) i zapis w pliku (600) | — |
| `test-balance.env` | konto Nexus Home `test-saldo@danaco-nexus.pl` z saldem kilku kredytów — odmowa z braku kredytów (HTTP 402) w sprawdzeniach kart 56 i 58 (`NEXUS_TEST_LOGIN=`, `NEXUS_TEST_HASLO=`, plik 600) | rejestracja w Nexus Home, potem korekta salda w księdze kredytów Home | nowe hasło konta w Nexus Home i zapis w pliku (600) | — |
| `vapid` | klucz VAPID powiadomień push (PEM) | aplikacja (tworzy przy pierwszym starcie API) | usunięcie pliku i restart API tworzy nowy — **unieważnia subskrypcje push** (urządzenia zapisują się ponownie) | api |
| `qdrant-api-key`, `qdrant.env` | klucz API Qdranta: dla aplikacji / dla jednostki Qdranta | `deploy/zapisz-klucz-qdrant.sh` | `deploy/zapisz-klucz-qdrant.sh --nowy` (też kopia w konfiguracji stagingu) | qdrant, api, worker, staging, worker-staging — w jednym oknie |
| `postgres/` (`pg_hba.conf`), `valkey/` (`valkey.conf`), `qdrant/` (`config.yaml`) | pliki usług pomocniczych z szablonów `deploy/{postgres,valkey,qdrant}/` | `platforma/kontrole/renderuj.py` | render z repozytorium (bez sekretów) | usługa, której dotyczą |
| `nexus.env`, `produkcja.env` | zmienne środowiska (sekrety tylko jako ścieżki plików `*_FILE`/`*_PLIK`) | administrator według `.env.example`, `deploy/wydania/production.env.example` | edycja pliku | api, worker |
| `assetlinks.json` | publiczne odciski SHA-256 certyfikatu podpisu aplikacji Android dla `/.well-known/assetlinks.json` (`NEXUS_ASSETLINKS_PLIK`; nie jest sekretem) | odciski klucza podpisu Androida (klucz przechowywany poza serwerem) | tylko po zmianie klucza podpisu, którego się nie rotuje (jak `android-keystore/` niżej): nowe odciski w pliku, 644 | api |
| `android-keystore/` (dziś brak) | klucz podpisu APK | — | **nie rotować**: nowy klucz = brak aktualizacji aplikacji na telefonach; chronić kopią poza serwerem i hasłem w menedżerze haseł właściciela | — |
| `nexus.env.przed-cennikiem-2026-09-28`, `nexus.env.przed-opus-5-5` (root), `produkcja.env.przed-d3` | ręczne kopie sprzed zmian z 28.09.2026 — starsze wersje, bez zmiennych nieobecnych w plikach czynnych | — | **usunąć** (decyzja Danaco Official) | — |

## Staging — `/etc/danaco/secrets/danaco-nexus-1.0/nexus/staging` (sekrety) i `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/config` (pliki bez sekretów)

Jak w production: pliki z kolumny „Plik” leżą w katalogu sekretów stagingu, w `config/` zostają `chmura/`
i `assetlinks.json`.

| Plik | Co to jest | Wymiana | Restart |
|---|---|---|---|
| `home-app-key` | klucz aplikacji Nexusa stagingu w Nexus Home stagingu | `nexus-home-cli.sh staging klucz-aplikacji nexus`, zapis pliku (600), przeładowanie Home stagingu z nowym skrótem | Home stagingu |
| `google-api-key` | osobny klucz Google stagingu | `sudo -u danaco-nexus env NEXUS_VOICE_GOOGLE_KEY_FILE=<ten plik> deploy/zapisz-klucz-google.sh`, usunięcie starego w konsoli | staging, worker-staging |
| `qdrant-api-key` | do oddzielenia stagingu kopia klucza Qdranta production; po oddzieleniu stagingu token JWT z dostępem tylko do kolekcji stagingu (`platforma/kontrole/STAGING-SEPARATION.md`) | do oddzielenia stagingu razem z production (`deploy/zapisz-klucz-qdrant.sh --nowy`); po oddzieleniu stagingu — po każdej wymianie klucza production `sudo deploy/zapisz-token-qdrant-stagingu.sh` (skrypt klucza nie nadpisuje tokenu i o tym przypomina) | staging, worker-staging |
| `cloud-token` | hasło aplikacji Nexusa przedsionka w chmurze testowej (osobny Nextcloud, `deploy/chmura/README.md`) | `deploy/chmura/staging.sh` zakłada brakujące; wymiana jak w produkcji, `occ.sh` z parametrami przedsionka (`NEXUS_CHMURA_*` z `przedsionek.env`) | przedsionek, worker-przedsionek |
| `cloud-sso-secret` | sekret logowania jednokrotnego chmury testowej — kopia `/etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret-staging` (`caddy:caddy` 0600) | nowa wartość w `/etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret-staging`, potem `deploy/chmura/staging.sh` (kopiuje ją tutaj); test `deploy/chmura/sprawdz-sso-sekret.sh --adres http://127.0.0.1:8945 --z-sekretem <ten plik>` | danaco-caddy (przeładowanie) i danaco-nexus-cloud-staging w jednym oknie |
| `chmura/` (`Caddyfile`, `php/`, `sso-sekret.caddy`) | konfiguracja chmury testowej z szablonów `deploy/chmura/` (wartości stagingu) | `deploy/chmura/staging.sh` | danaco-nexus-cloud-staging |
| `system-mail.json` | kopia konta `noreply` portalu z production (format z docs/portal/README.md, plik 600) — staging nie wskazuje plików production (kontrola „ścieżki etapu”) | razem z production: po zmianie hasła konta w Stalwarcie zapis obu plików | staging, worker-staging |
| `assetlinks.json` | kopia pliku production (publiczne odciski certyfikatu podpisu Android; nie sekret) | razem z production, tylko po zmianie klucza podpisu | staging |
| `nexus.env`, `przedsionek.env` | zmienne środowiska; poza gniazdami bazy i Valkey bez ścieżek produkcji (kontrola „ścieżki etapu”) | edycja pliku | przedsionek, worker-przedsionek |
| `nexus.env.przed-cennikiem-2026-09-28`, `nexus.env.przed-opus-5-5` (root), `przedsionek.env.przed-d3`, `przedsionek.env.przed-z13` | ręczne kopie sprzed zmian z 28.09.2026 — starsze wersje | **usunąć** (decyzja Danaco Official) | — |

## Poza katalogami konfiguracji

| Sekret | Plik | Wymiana | Restart |
|---|---|---|---|
| Token silnika (subskrypcja Claude) — produkcja | `produkcja/dane/claude-profil/oauth-token`, `oauth-tokeny/konto-N` | właściciel konta: `claude setup-token`; `sudo -u danaco-nexus-agent deploy/zapisz-token.sh [--konto konto-N]`; unieważnienie starego w ustawieniach konta Claude | worker (API nie korzysta) |
| Token silnika — przedsionek | `przedsionek/dane/claude-profil/…` (tu kopia tokenu produkcji — decyzja o koncie silnika stagingu, zadanie „oddzielenie stagingu od production”) | jak wyżej z profilem przedsionka (`NEXUS_CLAUDE_PROFILE_DIR` przedsionka) | worker-przedsionek |
| Konta modułu Poczta | `produkcja/dane/poczta.json` (+ `poczta-zapas/` — kopia z 20.09.2026 do przeglądu) | `deploy/zapisz-poczte.sh` | api, worker |
| Hasło roli `nextcloud` w PostgreSQL | `produkcja/dane/nextcloud/db-haslo` i `config.php` (`dbpassword`) | `ALTER ROLE nextcloud PASSWORD …` (konto usług), ta sama wartość w `db-haslo` i `occ config:system:set dbpassword` | danaco-nexus-cloud |
| Hasło roli `nextcloud_test` (chmura testowa przedsionka) | `przedsionek/dane/nextcloud/db-haslo` i jej `config.php` | jak `nextcloud`, z `occ.sh` przedsionka | danaco-nexus-cloud-staging |
| Hasło początkowe administratora Nextcloud | `produkcja/dane/nextcloud/admin-haslo-poczatkowe` | właściciel zmienia hasło w Nextcloud; plik usunąć | — |
| Basic auth stagingu (Caddy) | `/etc/danaco/secrets/danaco-nexus-1.0/caddy/staging-password` (wpis `użytkownik skrót-bcrypt`) | `caddy hash-password`, zapis, `caddy validate --config /etc/caddy/Caddyfile`, przeładowanie | danaco-caddy |
| Sekret SSO chmury (źródło) | `/etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret` | patrz `cloud-sso-secret` wyżej | danaco-caddy, danaco-nexus-cloud |
| Klucze DKIM poczty | `/etc/danaco/secrets/danaco-mail/dkim/<domena>/<selektor>.key` | raz w roku: nowe selektory i rekordy DNS (deploy/poczta/README.md) | danaco-mail-server |
| Klucz podpisu Androida | poza serwerem (kopia właściciela) | nie rotować (jak wyżej) | — |
