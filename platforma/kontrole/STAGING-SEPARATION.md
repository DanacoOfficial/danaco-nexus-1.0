# Oddzielenie stagingu od production (zadanie „procedura — dostęp konta przedsionka do wydań i wspólnych pamięci podręcznych”)

Staging (`test.`/`test-app.danaco-nexus.pl`, port 8950) działa dziś na koncie usług production
`danaco-nexus`: czyta konfigurację i dane production, łączy się z klastrem rolą superużytkownika, używa
Valkey production (baza 2) i klucza Qdranta production. Po oddzieleniu:

| Zasób | Przed | Po |
|---|---|---|
| konto systemowe usług stagingu | `danaco-nexus` | `danaco-nexus-test` (bez grupy `danaco-nexus` — katalogi production 770 dawałyby pełny dostęp) |
| baza | `nexus_przedsionek` rolą `danaco-nexus` (SUPERUSER) przez gniazdo w `produkcja/dane/run` | rola `nexus_test_app` (właściciel bazy, bez SUPERUSER, `pg_hba` tylko `nexus_przedsionek`, mapa pg_ident `przedsionek`) przez `/run/danaco-nexus-sockets/nexus-1.0` (0750, grupa `danaco-nexus-sockets`) |
| Valkey | Valkey produkcji, baza 2 | osobna instancja `danaco-nexus-valkey-staging` na koncie przedsionka, gniazdo `przedsionek/dane/run/valkey.sock` (700), jedna baza, bez zapisu na dysk. Wariant planu — użytkownik ACL z `db=2` we wspólnym Valkey — działa w Valkey 9.1.2 (inna baza i `FLUSHALL` → `NOPERM`), ale wymaga hasła dla domyślnego użytkownika produkcji (dziś dostęp do gniazda = pełny dostęp) i sekretu w `NEXUS_REDIS_URL` produkcji |
| Qdrant | klucz administratora produkcji | token JWT z `rw` wyłącznie do `nexus_przedsionek` i `nexus_przedsionek_demo` (kolekcja produkcji → 403); `jwt_rbac: true` |
| chmura (Nextcloud) | osobna instancja od 1.10.2026 (`deploy/chmura/README.md`): FrankenPHP 127.0.0.1:8945 i cron na koncie usług, baza `nextcloud_test` rolą z hasłem, kod i dane w `przedsionek/dane/nextcloud`, konfiguracja w `przedsionek/konfiguracja/chmura*` | to samo na koncie `danaco-nexus-test` — jednostki biorą `STAGING_UZYTKOWNIK`, pliki przechodzą z `chown` w kroku „Pliki stagingu”, baza łączy się hasłem, więc `pg_hba` bez zmian; `dbhost` w jej `config.php` przestawić na nowy katalog gniazd (`occ.sh config:system:set dbhost --value=/run/danaco-nexus-sockets/nexus-1.0:5433` z parametrami przedsionka) |
| konto silnika (Claude) | kopia tokenu production | według decyzji o koncie silnika stagingu: osobne konto albo świadomie wspólne (zapis decyzji) |

Szablony są gotowe; do przełączenia wartości serwera dają jednostki takie jak dotąd. Przełącza je ta
procedura. Wymaga: klucza API Qdranta (zadanie „klucz API Qdranta — skrypt zakładający klucz, jednostka z plikiem środowiska, kontrola bez fałszywej zieleni”), roli `nexus_app` i `ident_file` w PostgreSQL (zadanie „rola bazy aplikacji produkcji bez superużytkownika (nexus_app) z mapą pg_ident” — restart
klastra można połączyć z krokiem „PostgreSQL”), decyzji o koncie silnika stagingu.

## Procedura (Operator, okno serwisowe stagingu, pod blokadą promocji)

Restart dotyka production tylko w krokach „PostgreSQL” (gdy nie było go w oknie zadania „rola bazy aplikacji produkcji bez superużytkownika (nexus_app) z mapą pg_ident”) i „Qdrant”.

1. **Konto i grupy.**
   ```
   sudo groupadd --system danaco-nexus-sockets
   sudo useradd --system --user-group --home-dir /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data --shell /usr/sbin/nologin danaco-nexus-test
   sudo usermod -aG danaco-nexus-sockets,ekran danaco-nexus-test      # ekran: Xvfb :99 jak w production
   id danaco-nexus-test                                               # bez danaco-nexus i programy-zapis
   sudo install -d -o danaco-nexus-test -g danaco-nexus-test -m 700 /danaco-nexus/danaco-cache/accounts/danaco-nexus-test \
     /danaco-nexus/danaco-cache/accounts/danaco-nexus-test/tmp /danaco-nexus/danaco-cache/accounts/danaco-nexus-test/xdg
   printf 'd /run/danaco-nexus-sockets/nexus-1.0 0750 danaco-nexus danaco-nexus-sockets -\n' | sudo tee /etc/tmpfiles.d/danaco-nexus-1.0-sockets.conf
   sudo systemd-tmpfiles --create /etc/tmpfiles.d/danaco-nexus-1.0-sockets.conf
   ```
2. **Wartości serwera** (commit w repozytorium): `platforma/kontrole/wartosci-ns341156.env` —
   `STAGING_UZYTKOWNIK=danaco-nexus-test`, `STAGING_GRUPA=danaco-nexus-test`,
   `STAGING_GNIAZDA=/run/danaco-nexus-sockets/nexus-1.0`, `GNIAZDA_WSPOLNE=/run/danaco-nexus-sockets/nexus-1.0`,
   `STAGING_VALKEY=danaco-nexus-valkey-staging.service`, `QDRANT_JWT_RBAC=true`.
3. **PostgreSQL:** render `pg_hba.conf` i `pg_ident.conf` (jak w zadaniu „rola bazy aplikacji produkcji bez superużytkownika (nexus_app) z mapą pg_ident”), jednostka `danaco-nexus-postgres`
   (drugi katalog gniazd), `daemon-reload`, `systemctl restart danaco-nexus-postgres`
   (sprawdzenie: `ls -l /run/danaco-nexus-sockets/nexus-1.0/.s.PGSQL.5433`), potem jako `danaco-nexus`:
   `psql -h …/produkcja/dane/run -p 5433 -d nexus_przedsionek -v ON_ERROR_STOP=1 -f deploy/postgres/rola-nexus-test-app.sql`.
4. **Qdrant:** render `qdrant/config.yaml` (`jwt_rbac: true`), `systemctl restart danaco-nexus-qdrant`
   (klucz administratora działa jak dotąd — production bez zmian).
5. **Pliki stagingu:**
   ```
   sudo systemctl stop danaco-nexus-staging danaco-nexus-worker-staging
   sudo chown -R danaco-nexus-test:danaco-nexus-test /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data \
     /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/config /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data/logs
   sudo -u danaco-nexus-test install -d -m 700 /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data/run /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data/valkey
   sudo deploy/zapisz-token-qdrant-stagingu.sh        # zakłada kolekcje stagingu, zapisuje JWT (600)
   ```
6. **Zmienne przedsionka** (`nexus.env` i `przedsionek.env` przedsionka, jako `danaco-nexus-test`):
   `NEXUS_DATABASE_URL=postgresql+asyncpg://nexus_test_app@/nexus_przedsionek?host=/run/danaco-nexus-sockets/nexus-1.0&port=5433`,
   `NEXUS_REDIS_URL=unix:///danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data/run/valkey.sock?db=0`,
   `NEXUS_QDRANT_API_KEY_FILE=/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/config/qdrant-api-key`.
7. **Konto silnika (decyzja o koncie silnika stagingu):** osobne konto — `sudo -u danaco-nexus-test env NEXUS_USLUGA_UZYTKOWNIK=danaco-nexus-test NEXUS_CLAUDE_PROFILE_DIR=/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/data/claude-profil deploy/zapisz-token.sh`;
   wspólne — zostaje kopia tokenu w profilu stagingu, decyzja zapisana w repozytorium (`docs/zgodnosc`).
8. **Jednostki:** render z nowymi wartościami, `install` stagingu, workera stagingu
   i `danaco-nexus-valkey-staging`, `daemon-reload`, `systemctl enable danaco-nexus-valkey-staging`,
   `systemctl start danaco-nexus-staging danaco-nexus-worker-staging`; chmura testowa: `install`
   `danaco-nexus-cloud-staging.service` i `danaco-nexus-cloud-cron-staging.service`,
   `systemctl restart danaco-nexus-cloud-staging`, potem `deploy/chmura/staging.sh --sprawdz`.

Dostęp nowego konta do zasobów wspólnych (sprawdzone 29.09.2026, odczyt): wydania `aplikacja/wersje/*` — 755,
pliki czytelne dla innych (kod i `.venv` stagingu działają); `/danaco-nexus/danaco-cache/*` — katalogi `admin` 755/775, więc
oba konta usług (`danaco-nexus` nie jest w grupie `admin`) mają tylko odczyt — staging dostaje to samo co
produkcja, a własne pamięci podręczne trzyma w `przedsionek/dane/cache` (zadanie „przedsionek bez wskazań plików produkcji — kontrola „ścieżki etapu” i katalog tymczasowy CLI”). Bez grupy `danaco-programs-write`
staging nie zapisze do `/danaco-nexus/danaco-programs` (np. modeli pobieranych na żądanie) — świadomie; zadania próbne
na modelach już pobranych.

## Sprawdzenie (kryteria zadania „procedura — dostęp konta przedsionka do wydań i wspólnych pamięci podręcznych”)

- `systemctl show danaco-nexus-staging -p User` → `User=danaco-nexus-test`.
- `sudo -u danaco-nexus-test cat /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/stripe-key` → Permission denied.
- `sudo -u danaco-nexus-test env LD_LIBRARY_PATH=/danaco-nexus/danaco-services/postgresql/usr/lib/x86_64-linux-gnu /danaco-nexus/danaco-services/postgresql/usr/lib/postgresql/18/bin/psql -h /run/danaco-nexus-sockets/nexus-1.0 -p 5433 -U nexus_test_app -d nexus -c 'SELECT 1'`
  → odmowa (`no pg_hba.conf entry`); ten sam z `-d nexus_przedsionek` → `1`.
- Token stagingu na kolekcji production → 403:
  `sudo -u danaco-nexus-test sh -c 'printf "api-key: %s\n" "$(cat /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/config/qdrant-api-key)" > "$TMPDIR/h"; curl -s -o /dev/null -w "%{http_code}\n" -H @"$TMPDIR/h" http://127.0.0.1:6335/collections/nexus_documents; rm -f "$TMPDIR/h"'`.
- `cmp` tokenów Claude production i stagingu → różne albo zapis decyzji o koncie silnika stagingu.
- `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8950/api/health` → 200; lista kontrolna ręczna
  stagingu (logowanie, zadanie próbne z załącznikiem, baza wiedzy).
- `deploy/nexus-cli.sh --przedsionek doctor` (konto etapu wykrywa się samo): „ścieżki etapu”, „rola bazy” (bez
  ostrzeżenia), „qdrant … z kluczem API → HTTP 200”, „pliki konfiguracji”.

## Cofnięcie

Zatrzymać usługi stagingu; przywrócić wartości serwera (revert commitu z kroku „Wartości serwera”), render i `install`
jednostek, `daemon-reload`, `systemctl disable danaco-nexus-valkey-staging`; `chown -R danaco-nexus:danaco-nexus`
katalogów stagingu; zmienne stagingu z kopii zapasowej (`sekrety.tar.zst`); start usług. Rola
`nexus_test_app`, grupa i konto mogą zostać (nieużywane); `jwt_rbac` może zostać włączony.

## Próba przed production (28–29.09.2026)

Klaster tymczasowy odtworzony z kopii (w `/tmp`, usunięty), dwa katalogi gniazd: rola `nexus_test_app`
(migracja idempotentna, 0 obiektów poza rolą), bez SUPERUSER; przez drugi katalog gniazd odmowa do `nexus`
i `nextcloud`, a `nexus_app` nie wchodzi do `nexus_przedsionek`; `create_schema` z kodu wydania rolą
stagingu działa. Mapa pg_ident w próbie wskazywała konto, którym działała próba (konta
`danaco-nexus-test` jeszcze nie było) — ten sam mechanizm co sprawdzone w zadaniu „rola bazy aplikacji produkcji bez superużytkownika (nexus_app) z mapą pg_ident” (`danaco-nexus → nexus_app`).
Qdrant z `jwt_rbac` na kopii katalogu `storage` (127.0.0.1:16335): token stagingu — kolekcja production
403 (odczyt, wyszukiwanie, usunięcie), kolekcje stagingu 200 (zapis, wyszukiwanie, usuwanie punktów,
indeks pola); **założenie kolekcji tokenem „rw” → 403** — stąd zakładanie kolekcji kluczem administratora
w `zapisz-token-qdrant-stagingu.sh`. Valkey z argumentami jednostki: `PING` → `PONG`, jedna baza, gniazdo
700, bez portu TCP.
