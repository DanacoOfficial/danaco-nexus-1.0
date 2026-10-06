# Rotacja sekretów Danaco Nexus (ns341156)

Wykaz obejmuje każdy plik katalogów `konfiguracja/` produkcji i przedsionka oraz tokeny silnika
w profilu (`dane/claude-profil/oauth-token`, `oauth-tokeny/konto-N`). Wartości nie ma tu i nie
wypisuje się ich na ekran — zapisują je skrypty `deploy/zapisz-*.sh` (wczytanie bez echa, prawa 600,
konto `danaco-nexus`).

## Zasady

- **Bez kopii konfiguracji pod przyrostkami nazw.** Plików `*.przed-*` nie zostawia się w katalogach
  konfiguracji: leżąca obok stara wartość sekretu jest dodatkowym miejscem wycieku (część takich plików
  należy do roota). Serwer nie ma kopii zapasowej — mechanizm kopii usunął właściciel. Kontrola doctor
  „pliki konfiguracji” ostrzega o każdym pliku spoza wykazu niżej.
- Każda wymiana: blokada promocji (`flock /danaco-projects/danaco-nexus-1.0/nexus/produkcja/poprzednie/.blokada`), zapis
  nowej wartości, restart wskazanych usług w jednym oknie, `deploy/nexus-cli.sh doctor` (i `--przedsionek`).
- Po wymianie: **unieważnić starą wartość u wystawcy** i zapisać w dzienniku operacji datę i nazwę pliku
  (bez wartości). Sekret, który mógł wyciec, wymienia się najpierw, a dochodzenie prowadzi potem
  (docs/eksploatacja/INCYDENTY.md po Z40).

## Produkcja — `/danaco-projects/danaco-nexus-1.0/nexus/produkcja/konfiguracja`

| Plik | Co to jest | Wystawca / źródło | Wymiana | Restart |
|---|---|---|---|---|
| `stripe-klucz` | tajny klucz Stripe (live) | Stripe → Developers → API keys → *Roll key* (stary ważny do wybranego terminu) | `sudo deploy/zapisz-stripe.sh`; po sprawdzeniu zakupu — wygaszenie starego w Stripe | api, worker |
| `stripe-webhook` | sekret podpisu webhooka Stripe | Stripe → Webhooks → punkt `/api/platnosci/webhook` → *Roll secret* (stary ważny do 24 h) | `sudo deploy/zapisz-stripe.sh` w oknie ważności obu | api |
| `google-api-key` | klucz Google Cloud (mowa: TTS/STT) | Google Cloud Console → Dane logowania: nowy klucz z tymi samymi ograniczeniami API | `deploy/zapisz-klucz-google.sh`, potem usunięcie starego klucza w konsoli | api, worker |
| `semantic-scholar-key` (opcjonalny; dziś brak — wyszukiwanie bez klucza) | klucz API Semantic Scholar | formularz Semantic Scholar | `deploy/zapisz-klucz-semantic-scholar.sh` | worker |
| `chmura-token` | hasło aplikacji Nexusa w Nextcloud (WebDAV) | Nextcloud `occ` (konto usług Nexusa) — nowe hasło aplikacji | `deploy/chmura/konfiguracja.sh` zakłada brakujące; wymiana: nowe hasło aplikacji przez `deploy/chmura/occ.sh`, zapis pliku, usunięcie starego hasła aplikacji | api, worker |
| `chmura-sso-sekret` | sekret logowania jednokrotnego (Caddy → FrankenPHP) — kopia dla serwera chmury | `/etc/danaco/caddy/chmura-sso-sekret` (źródło, `root:caddy` 0640) | nowa wartość wprost w `/etc/danaco/caddy/chmura-sso-sekret` (`openssl rand -hex 32`), `deploy/instalacja.sh` kopiuje ją tutaj; test `deploy/chmura/sprawdz-sso-sekret.sh` | danaco-caddy (przeładowanie) i danaco-nexus-chmura w jednym oknie |
| `chmura/` (`Caddyfile`, `php/`, `sso-sekret.caddy`) | konfiguracja serwera chmury z szablonów `deploy/chmura/` | `platforma/kontrole/renderuj.py`, `deploy/instalacja.sh` | render z repozytorium (bez sekretów — sekret czytany z pliku) | danaco-nexus-chmura |
| `poczta-systemowa.json` | konto `noreply` portalu w Stalwarcie (login, hasło, serwery) | Stalwart (konto systemowe) | nowe hasło konta w Stalwarcie, zapis pliku 600 w formacie z docs/portal/README.md (też kopia w konfiguracji przedsionka) | api, worker, przedsionek, worker-przedsionek |
| `dym-konto.env` | konto testowe testu dymnego wydania (`NEXUS_DYM_LOGIN=`, `NEXUS_DYM_HASLO=`, plik 600) — logowanie i `GET /api/auth/me` po promocji | konto w aplikacji etapu założone dla testu dymnego (`deploy/wydania/dym.sh`) | nowe hasło konta w aplikacji i zapis w pliku (600); test `deploy/wydania/dym.sh produkcja` | — |
| `test-poczta.env`, `test-produkcja-poczta.env`, `test-saldo-poczta.env` | skrzynki testowe w Stalwarcie do sprawdzeń po wdrożeniu (`NEXUS_TEST_LOGIN=`, `NEXUS_TEST_HASLO=`, plik 600): `test-poczta@nexus.mail.pl` (moduł Poczta, karta 61), `test-produkcja@danaco-nexus.pl` (poczta konta testu dymnego, karta 03) i `test-saldo@danaco-nexus.pl` (poczta konta z małym saldem — bez skrzynki wiadomości portalu zostają w kolejce) | konta w Stalwarcie założone przez administratora (`stalwart-cli create Account/User`), poza planem `deploy/poczta/konfiguracja.ndjson` | nowe hasło konta w Stalwarcie (`stalwart-cli update`) i zapis w pliku (600) | — |
| `test-saldo.env` | konto portalu `test-saldo@danaco-nexus.pl` z saldem kilku kredytów — odmowa z braku kredytów (HTTP 402) w sprawdzeniach kart 56 i 58 (`NEXUS_TEST_LOGIN=`, `NEXUS_TEST_HASLO=`, plik 600) | `deploy/nexus-cli.sh konto-testowe`, potem korekta salda w księdze kredytów | nowe hasło konta w aplikacji i zapis w pliku (600) | — |
| `vapid` | klucz VAPID powiadomień push (PEM) | aplikacja (tworzy przy pierwszym starcie API) | usunięcie pliku i restart API tworzy nowy — **unieważnia subskrypcje push** (urządzenia zapisują się ponownie) | api |
| `qdrant-api-key`, `qdrant.env` | klucz API Qdranta: dla aplikacji / dla jednostki Qdranta (Z05) | `deploy/zapisz-klucz-qdrant.sh` | `deploy/zapisz-klucz-qdrant.sh --nowy` (też kopia w konfiguracji przedsionka) | qdrant, api, worker, przedsionek, worker-przedsionek — w jednym oknie |
| `nexus-one-sync-sekret` | sekret `X-Nexus-One-Sekret` współdzielony z serwerem Sync Nexus One (+ kopia `/etc/danaco/nexus-one/sync-sekret`, `root:nexus-one-sync` 0640) | `deploy/nexus-one/sekret-sync.sh` | `deploy/nexus-cli.sh sync-sekret rotuj` (to samo co skrypt; zapisuje plik i kopię, bez kopii kończy się błędem; `kopiuj` tylko odtwarza kopię) | jednostka Sync Nexus One (czyta kopię przy starcie); Nexus czyta plik przy każdym wywołaniu |
| `oidc-klucze/` | klucze podpisu ES256 dostawcy OIDC Nexus One (`<kid>.pem`, 0600, katalog 0700) | aplikacja: `deploy/nexus-cli.sh oidc-klucze pokaz` zakłada pierwszy klucz | `deploy/nexus-cli.sh oidc-klucze rotuj` (nowy klucz aktywny, poprzedni w JWKS przez dobę), po dobie `oidc-klucze sprzataj`; wymiana nie wylogowuje urządzeń (refresh tokeny nie są podpisane kluczem) | — (API i proces roboczy wykrywają zmianę katalogu po jego czasie modyfikacji) |
| `postgres/` (`pg_hba.conf`), `valkey/` (`valkey.conf`), `qdrant/` (`config.yaml`) | pliki usług pomocniczych z szablonów `deploy/{postgres,valkey,qdrant}/` | `platforma/kontrole/renderuj.py` | render z repozytorium (bez sekretów) | usługa, której dotyczą |
| `nexus.env`, `produkcja.env` | zmienne środowiska (sekrety tylko jako ścieżki plików `*_FILE`/`*_PLIK`) | administrator według `.env.example`, `deploy/wydania/produkcja.env.example` | edycja pliku | api, worker |
| `android-keystore/` (po decyzji D24, dziś brak) | klucz podpisu APK | — | **nie rotować**: nowy klucz = brak aktualizacji aplikacji na telefonach; chronić kopią poza serwerem (D24) i hasłem w menedżerze haseł właściciela | — |
| `nexus.env.przed-cennikiem-2026-09-28`, `nexus.env.przed-opus-5-5` (root), `produkcja.env.przed-d3` | ręczne kopie sprzed zmian z 28.09.2026 — starsze wersje, bez zmiennych nieobecnych w plikach czynnych | — | **usunąć** (decyzja D45) | — |
| `stripe-webhook.przed-2026-09-28` | poprzedni sekret podpisu webhooka (sprzed zmiany 15:34) | Stripe | **usunąć bez archiwizacji** po potwierdzeniu w panelu Stripe, że poprzedni sekret jest unieważniony (D45) | — |

## Przedsionek — `/danaco-projects/danaco-nexus-1.0/nexus/przedsionek/konfiguracja`

| Plik | Co to jest | Wymiana | Restart |
|---|---|---|---|
| `google-api-key` | osobny klucz Google przedsionka | `sudo -u danaco-nexus env NEXUS_VOICE_GOOGLE_KEY_FILE=<ten plik> deploy/zapisz-klucz-google.sh`, usunięcie starego w konsoli | przedsionek, worker-przedsionek |
| `haslo-administratora` | hasło administratora aplikacji w przedsionku | `deploy/nexus-cli.sh --przedsionek set-password` i zapis nowej wartości do pliku (600) | — |
| `qdrant-api-key` | do Z30 kopia klucza Qdranta produkcji; po Z30 token JWT z dostępem tylko do kolekcji przedsionka (`platforma/kontrole/ODDZIELENIE-PRZEDSIONKA.md`) | do Z30 razem z produkcją (`deploy/zapisz-klucz-qdrant.sh --nowy`); po Z30 — po każdej wymianie klucza produkcji `sudo deploy/zapisz-token-qdrant-przedsionka.sh` (skrypt klucza nie nadpisuje tokenu i o tym przypomina) | przedsionek, worker-przedsionek |
| `nexus-one-sync-sekret` | sekret dla serwera Sync przedsionka (+ kopia `/etc/danaco/nexus-one/sync-sekret-test`, `root:nexus-one-sync` 0640) | `deploy/nexus-cli.sh --przedsionek sync-sekret rotuj` (przez `deploy/nexus-one/sekret-sync.sh --przedsionek`; `kopiuj` tylko odtwarza kopię) | jednostka Sync przedsionka |
| `chmura-token` | hasło aplikacji Nexusa przedsionka w chmurze testowej (osobny Nextcloud, `deploy/chmura/README.md`) | `deploy/chmura/przedsionek.sh` zakłada brakujące; wymiana jak w produkcji, `occ.sh` z parametrami przedsionka (`NEXUS_CHMURA_*` z `przedsionek.env`) | przedsionek, worker-przedsionek |
| `chmura-sso-sekret` | sekret logowania jednokrotnego chmury testowej — kopia `/etc/danaco/caddy/chmura-sso-sekret-przedsionek` (`root:caddy` 0640) | nowa wartość w `/etc/danaco/caddy/chmura-sso-sekret-przedsionek`, potem `deploy/chmura/przedsionek.sh` (kopiuje ją tutaj); test `deploy/chmura/sprawdz-sso-sekret.sh --adres http://127.0.0.1:8945 --z-sekretem <ten plik>` | danaco-caddy (przeładowanie) i danaco-nexus-chmura-przedsionek w jednym oknie |
| `chmura/` (`Caddyfile`, `php/`, `sso-sekret.caddy`) | konfiguracja chmury testowej z szablonów `deploy/chmura/` (wartości przedsionka) | `deploy/chmura/przedsionek.sh` | danaco-nexus-chmura-przedsionek |
| `oidc-klucze/` | klucze podpisu ES256 dostawcy OIDC przedsionka | `deploy/nexus-cli.sh --przedsionek oidc-klucze rotuj`, po dobie `--przedsionek oidc-klucze sprzataj` | — |
| `dym-konto.env` | konto testowe testu dymnego przedsionka (`NEXUS_DYM_LOGIN=`, `NEXUS_DYM_HASLO=`, plik 600) | nowe hasło konta w aplikacji przedsionka i zapis w pliku (600); test `deploy/wydania/dym.sh przedsionek` | — |
| `poczta-systemowa.json` | kopia konta `noreply` portalu z produkcji (format z docs/portal/README.md, plik 600) — przedsionek nie wskazuje plików produkcji (kontrola „ścieżki etapu”) | razem z produkcją: po zmianie hasła konta w Stalwarcie zapis obu plików | przedsionek, worker-przedsionek |
| `nexus.env`, `przedsionek.env` | zmienne środowiska; poza gniazdami bazy i Valkey bez ścieżek produkcji (kontrola „ścieżki etapu”) | edycja pliku | przedsionek, worker-przedsionek |
| `nexus.env.przed-cennikiem-2026-09-28`, `nexus.env.przed-opus-5-5` (root), `przedsionek.env.przed-d3`, `przedsionek.env.przed-z13` | ręczne kopie sprzed zmian z 28.09.2026 — starsze wersje | **usunąć** (decyzja D45) | — |

## Poza katalogami konfiguracji

| Sekret | Plik | Wymiana | Restart |
|---|---|---|---|
| Token silnika (subskrypcja Claude) — produkcja | `produkcja/dane/claude-profil/oauth-token`, `oauth-tokeny/konto-N` | właściciel konta: `claude setup-token`; `sudo -u danaco-nexus deploy/zapisz-token.sh [--konto konto-N]`; unieważnienie starego w ustawieniach konta Claude | worker (API nie korzysta) |
| Token silnika — przedsionek | `przedsionek/dane/claude-profil/…` (tu kopia tokenu produkcji — D16, Z30) | jak wyżej z profilem przedsionka (`NEXUS_CLAUDE_PROFILE_DIR` przedsionka) | worker-przedsionek |
| Konta modułu Poczta | `produkcja/dane/poczta.json` (+ `poczta-zapas/` — kopia z 20.09.2026 do przeglądu) | `deploy/zapisz-poczte.sh` | api, worker |
| Hasło roli `nextcloud` w PostgreSQL | `produkcja/dane/nextcloud/db-haslo` i `config.php` (`dbpassword`) | `ALTER ROLE nextcloud PASSWORD …` (konto usług), ta sama wartość w `db-haslo` i `occ config:system:set dbpassword` | danaco-nexus-chmura |
| Hasło roli `nextcloud_test` (chmura testowa przedsionka) | `przedsionek/dane/nextcloud/db-haslo` i jej `config.php` | jak `nextcloud`, z `occ.sh` przedsionka | danaco-nexus-chmura-przedsionek |
| Hasło początkowe administratora Nextcloud | `produkcja/dane/nextcloud/admin-haslo-poczatkowe` | właściciel zmienia hasło w Nextcloud; plik usunąć | — |
| Basic auth przedsionka (Caddy) | `/etc/danaco/caddy/przedsionek-haslo` (wpis `użytkownik skrót-bcrypt`) | `caddy hash-password`, zapis, `caddy validate --config /etc/caddy/Caddyfile`, przeładowanie | danaco-caddy |
| Sekret SSO chmury (źródło) | `/etc/danaco/caddy/chmura-sso-sekret` | patrz `chmura-sso-sekret` wyżej | danaco-caddy, danaco-nexus-chmura |
| Klucze DKIM poczty | `/danaco/poczta/konfiguracja/dkim/<domena>/<selektor>.key` | raz w roku: nowe selektory i rekordy DNS (deploy/poczta/README.md) | danaco-poczta |
| Klucz podpisu Androida | `/danaco/uzytkownik/admin/klucze/android/` | nie rotować (jak wyżej) | — |
