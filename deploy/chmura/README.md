# Chmura (Nextcloud na FrankenPHP)

Dwie instancje Nextcloud 34 na tym samym FrankenPHP (`/danaco-nexus/danaco-services/frankenphp`) i w tym samym klastrze
PostgreSQL (5433), poza tym rozdzielone: kod, dane, konfiguracja, baza, sekrety i jednostki.

| | Chmura produkcji | Chmura testowa przedsionka |
|---|---|---|
| adres publiczny | `https://cloud.danaco-nexus.pl/` | `https://test.danaco-nexus.pl/chmura/` (bez osobnego rekordu DNS) |
| FrankenPHP | `127.0.0.1:8940` | `127.0.0.1:8945` (`PRZEDSIONEK_CHMURA_PORT`) |
| kod Nextcloud | `produkcja/dane/nextcloud/nextcloud` | `przedsionek/dane/nextcloud/nextcloud` |
| pliki kont | `produkcja/uzytkownicy/chmura` | `przedsionek/dane/nextcloud/dane` |
| konfiguracja usługi (bez sekretów) | `produkcja/config/chmura/` | `przedsionek/config/chmura/` |
| hasło aplikacji Nexusa | `<sekrety produkcji>/chmura-token` | `<sekrety przedsionka>/chmura-token` |
| sekret SSO (kopia usługi / Caddy) | `<sekrety produkcji>/chmura-sso-sekret` / `/etc/danaco/secrets/danaco-nexus-1.0/caddy/chmura-sso-sekret` | `<sekrety przedsionka>/chmura-sso-sekret` / `/etc/danaco/secrets/danaco-nexus-1.0/caddy/chmura-sso-sekret-przedsionek` |
| rola i baza PostgreSQL | `nextcloud` | `nextcloud_test` |
| Valkey | baza 1 (blokady, pamięć rozproszona) | brak — APCu i blokady w bazie |
| jednostki | `danaco-nexus-chmura.service`, `danaco-nexus-chmura-cron.timer` (5 min) | `danaco-nexus-chmura-przedsionek.service`, `danaco-nexus-chmura-cron-przedsionek.timer` (15 min) |
| zakłada | `deploy/instalacja.sh` | `deploy/chmura/przedsionek.sh` |

Ścieżki względne liczą się od `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/<production|staging>/nexus`
(`produkcja/` = `production/nexus/`, `przedsionek/` = `staging/nexus/`; `dane` = `data`, `konfiguracja` = `config`).
`<sekrety produkcji>` i `<sekrety przedsionka>` to katalogi sekretów etapów,
`/etc/danaco/secrets/danaco-nexus-1.0/nexus/production` i `.../staging` (te same, w których leżą pliki `*.env`):
hasło aplikacji (`chmura-token`) i kopia sekretu SSO (`chmura-sso-sekret`) nie leżą w `config/`, bo `config/` zawiera
wyłącznie pliki bez sekretów (`chmura/`, `postgres/`, `qdrant/`, `valkey/`). `Caddyfile.szablon` importuje sekret SSO
z katalogu sekretów etapu (symbol `{{CHMURA_SEKRETY}}`, podawany przez `instalacja.sh` i `przedsionek.sh`), a
`sso-sekret.caddy` (konfiguracja bez sekretu) zostaje w `config/chmura/`. Obie instancje działają na koncie usług przedsionka
i produkcji (`PRZEDSIONEK_UZYTKOWNIK`, dziś `danaco-nexus`); po oddzieleniu przedsionka
(`repozytorium/platforma/kontrole/ODDZIELENIE-PRZEDSIONKA.md`) chmura testowa przechodzi na jego konto razem z resztą.

## Cel

Instalacja i obsługa chmury osobistej Nexusa (Nextcloud na FrankenPHP): dwie instancje, produkcji i przedsionka, szablony konfiguracji, skrypty zakładania kont i sprawdzania logowania jednokrotnego.

## Kto korzysta

Administrator serwera i zespół Nexusa; skrypty wołają instalacja produkcji i przedsionek.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `Caddyfile.szablon` | serwer FrankenPHP; symbole `{{CHMURA_DANE}}` (katalog danych etapu z `nextcloud/`, obok `../config`), `{{CHMURA_SEKRETY}}` (katalog sekretów etapu, skąd import SSO czyta `chmura-sso-sekret`) i `{{CHMURA_PORT}}` | zespół (git) | tak |
| `php.szablon/nextcloud.ini.szablon` | ustawienia PHP; pliki tymczasowe w `{{CHMURA_DANE}}/tmp` | zespół (git) | tak |
| `sso-sekret.caddy` | `X-Nexus-User` dociera do PHP tylko z sekretem Caddy hosta | zespół (git) | tak |
| `konfiguracja.sh` | baza, instalacja i konfiguracja systemowa Nextcloud, `user_saml`, hasło aplikacji dla Nexusa; idempotentny | zespół (git) | tak |
| `occ.sh` | `occ` z uprawnieniami usługi; Nexus zakłada nim konta klientów (`nexus-<id>`) | zespół (git) | tak |
| `przedsionek.sh` | zakłada i utrzymuje chmurę testową przedsionka | zespół (git) | tak |
| `sprawdz-sso-sekret.sh` | test: bez poprawnego sekretu `X-Nexus-User` nikogo nie loguje | zespół (git) | tak |

Wartości produkcji (`CHMURA_DANE`, `CHMURA_PORT=8940`) leżą w `repozytorium/platforma/kontrole/wartosci-ns341156.env` i dają pliki
identyczne co do bajtu z dotychczasowymi. `przedsionek.sh` renderuje te same szablony z podmienionymi
`CHMURA_DANE=$PRZEDSIONEK_DANE` i `CHMURA_PORT=$PRZEDSIONEK_CHMURA_PORT` (drugi plik `-w` renderera).

### Parametry `konfiguracja.sh`

Bez parametrów obowiązuje układ produkcji. Instalacja przekazuje `NEXUS_CHMURA_KONTO`, `_KATALOG`, `_DANE`,
`_GNIAZDA`, `_TMP`, `_PHP_INI`, `_TOKEN_FILE`; druga instancja dodatkowo:

| Parametr | Produkcja | Przedsionek |
|---|---|---|
| `NEXUS_CHMURA_DOMENA` | `cloud.danaco-nexus.pl` | `test.danaco-nexus.pl` |
| `NEXUS_CHMURA_SCIEZKA` (`overwritewebroot`) | pusta | `/chmura` |
| `NEXUS_CHMURA_BAZA` (rola i baza) | `nextcloud` | `nextcloud_test` |
| `NEXUS_CHMURA_VALKEY` (gniazdo; pusta = bez Valkey) | `<gniazda>/valkey.sock` | pusta |
| `NEXUS_CHMURA_PROXY` (`overwritecondaddr`, `trusted_proxies`) | `127.0.0.1` | `127.0.0.2` |

Rola i baza pochodzą wyłącznie z parametru: skrypt uruchomiony dla drugiej instancji nie zmieni hasła roli
`nextcloud`, z którą łączy się chmura produkcji.

## Chmura przedsionka pod ścieżką

Adres `https://test.danaco-nexus.pl/chmura/` nie wymaga zmian DNS ani certyfikatu. Caddy hosta (blok `test.`
w `repozytorium/platforma/caddy/danaco-nexus-home.caddy`) zdejmuje prefiks `/chmura` i łączy się z FrankenPHP **z adresu
127.0.0.2** (`transport http { local_address 127.0.0.2 }`). Nextcloud dokleja `/chmura` do adresów
(`overwritewebroot`) tylko połączeniom z tego adresu (`overwritecondaddr ^127\.0\.0\.2$`). Nexus przedsionka
łączy się wprost z `127.0.0.1:8945` i dostaje odnośniki WebDAV bez prefiksu — inaczej
`cloud_service._relative()` nie dopasowałby `href` do ścieżki konta i listy plików byłyby puste.

```mermaid
flowchart LR
  P[Przeglądarka / Nexus One] -->|https://test.danaco-nexus.pl/chmura/…| C[Caddy hosta]
  C -->|forward_auth /api/auth/sso| N[Nexus przedsionka :8950]
  C -->|z 127.0.0.2, bez /chmura| F[FrankenPHP :8945]
  N -->|z 127.0.0.1, WebDAV i occ.sh| F
  F --> B[(nextcloud_test, klaster 5433)]
```

Hasło przedsionka (Basic Auth) obowiązuje ekrany przeglądarki pod `/chmura/`; Caddy usuwa je z żądania,
zanim trafi do Nextcloud (inaczej Nextcloud liczyłby je jako nieudane logowanie), a logowanie jednokrotne
z sesji przedsionka działa jak w bloku `cloud.`. Bez hasła przedsionka zostają ścieżki z własnym
uwierzytelnianiem Nextcloud: `/chmura/remote.php/*` (WebDAV z hasłem aplikacji z
`/api/nexus-one/chmura/dostep`), `/chmura/public.php/*`, `/chmura/ocs/*`, `/chmura/status.php`
i `/chmura/login/v2/*`.

## Zmienne Nexusa przedsionka

`przedsionek.sh` ustawia w `<sekrety przedsionka>/przedsionek.env` (pozostałych wierszy nie zmienia ani nie
wypisuje) i restartuje przedsionek z workerem:

| Zmienna | Wartość |
|---|---|
| `NEXUS_CHMURA_URL` | `http://127.0.0.1:8945` |
| `NEXUS_CHMURA_PUBLIC_URL` | `https://test.danaco-nexus.pl/chmura` |
| `NEXUS_CHMURA_TOKEN_FILE` | `/etc/danaco/secrets/danaco-nexus-1.0/nexus/staging/chmura-token` |
| `NEXUS_CHMURA_OCC` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/app/deploy/chmura/occ.sh` |
| `NEXUS_CHMURA_KONTO`, `_KATALOG`, `_PHP_INI`, `_TMP` | konto, `przedsionek/dane/nextcloud`, `przedsionek/konfiguracja/chmura/php`, `przedsionek/dane/tmp` |

`NEXUS_CHMURA_OCC` i cztery parametry `occ.sh` są obowiązkowe: bez nich Nexus przedsionka zakładałby konta
`nexus-<id>` przez `occ.sh` produkcji, czyli w chmurze produkcji. `deploy/wydania/przedsionek-zaloz.sh`
traktuje ich brak przy ustawionym `NEXUS_CHMURA_URL` jako błąd.

## Obsługa

```bash
deploy/chmura/przedsionek.sh --sprawdz     # stan (kod 1, gdy czegoś brakuje); nic nie zmienia
deploy/chmura/przedsionek.sh               # zakłada brakujące, ustawia konfigurację; idempotentny
NEXUS_CHMURA_KATALOG=/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data/nextcloud \
NEXUS_CHMURA_PHP_INI=/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/config/chmura/php \
NEXUS_CHMURA_TMP=/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data/tmp deploy/chmura/occ.sh status
```

Wymaganie wstępne: wpis `local nextcloud_test nextcloud_test scram-sha-256` w `pg_hba.conf` klastra
(szablon `deploy/postgres/pg_hba.conf.szablon`), przeładowanie konfiguracji (`SELECT pg_reload_conf()`)
i brak błędów w `pg_hba_file_rules`.

Sprawdzenie:

- `curl -s http://127.0.0.1:8945/status.php` → `"installed":true`; `config:system:get instanceid` różny od
  produkcji;
- `GET /api/cloud/lista` w przedsionku kontem testowym (`/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/przedsionek-konto-testowe.env`)
  → 200, a konto `nexus-<id>` istnieje tylko w chmurze testowej (`occ.sh user:list` obu instancji);
- `PROPFIND` wprost na `:8945` daje `href` bez `/chmura`, przez Caddy hosta — z `/chmura`;
- `deploy/chmura/sprawdz-sso-sekret.sh --adres http://127.0.0.1:8945 --sciezka /index.php/apps/user_saml/saml/login
  --konto nexus-<id> --z-sekretem /etc/danaco/secrets/danaco-nexus-1.0/nexus/staging/chmura-sso-sekret`
  (jako konto usług) → `DOBRZE`;
- rola `nextcloud_test` wchodzi tylko do bazy `nextcloud_test` (`no pg_hba.conf entry` dla `nextcloud`, `nexus`).

Usunięcie chmury testowej: `systemctl disable --now danaco-nexus-chmura-przedsionek.service
danaco-nexus-chmura-cron-przedsionek.timer`, puste `NEXUS_CHMURA_URL` w `przedsionek.env` i restart przedsionka,
`DROP DATABASE nextcloud_test; DROP ROLE nextcloud_test;`, usunięcie `przedsionek/dane/nextcloud`,
`przedsionek/config/chmura/`, `<sekrety przedsionka>/chmura-token`, `<sekrety przedsionka>/chmura-sso-sekret` i
`/etc/danaco/secrets/danaco-nexus-1.0/caddy/chmura-sso-sekret-przedsionek`; blok `/chmura`
w Caddy hosta zostaje nieszkodliwy (502) do kolejnej zmiany pliku witryny.

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.
