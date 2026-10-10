# nexus-mail-infra

Wdrożenie Nexus Mail: Docker Compose na jednym hoście (`compose/`); Helm, Terraform, monitoring
i kopie zapasowe — kolejne etapy F15 (`dokumentacja/plan-f15.md` w repozytorium koordynacji).

## Polecenia

| Cel | Polecenie |
|---|---|
| Sekrety (losowe, `compose/secrets`, 0600; istniejące zostają) | `make secrets` |
| Obrazy z sąsiednich repozytoriów (bez BuildKit) | `make images` (`REGISTRY`, `TAG`) |
| Walidacja modelu Compose (produkcja, profil `assistant`, nakładka dev) | `make check` |
| Uruchomienie produkcyjne | `cp compose/.env.example compose/.env`, uzupełnić, `docker compose -f compose/compose.yaml up -d` |
| Uruchomienie deweloperskie (porty 127.0.0.1 z tabeli CLAUDE.md, bez Caddy) | `docker compose -f compose/compose.yaml -f compose/compose.dev.yaml up -d` |

## Kolejność startu

1. `postgres` (bazy `control`, `admin` z `postgres/init.sql`), `valkey`, `clamd` (z milterem na 7357).
2. `control-plane` — wystawca tokenów serwera poczty (`/mail-tokens`, ADR-0031) musi odpowiadać, zanim Stalwart
   zbuduje katalog OIDC; klucz API Stalwarta czyta z wolumenu przy pierwszym użyciu (`STALWART_API_KEY_PATH`).
3. `stalwart-init` — jednorazowo: Stalwart w trybie recovery na wolumenie danych, nałożenie planu
   (`stalwart-plan --container`), nowy klucz API płaszczyzny sterowania w wolumenie `stalwart-credentials`.
4. `stalwart`, `admin-api`, aplikacje Next.js, `caddy`.

Konta są wyłącznie w Nexus Home (`HOME_URL`): aplikacje logują klientami OIDC Home (`nexus-mail-web`,
`nexus-mail-account-center`, `nexus-mail-admin`, `nexus-mail-mobile`), których adresy powrotu i wylogowania
(`https://mail.<domena>/auth/callback`, `https://mail.<domena>/` itd.) wpisuje się w konfiguracji etapu Home
(`NEXUS_HOME_OIDC_ADRESY_KLIENTOW`).

## Zadania okresowe

`scripts/maintenance.sh` wywołuje zadania płaszczyzny sterowania tokenem usługowym
(`control_plane_service_token`): `end-probations` i `sync-accounts` (skrzynki kont usuniętych z Nexus Home)
co godzinę oraz raz na dobę `apply-retention` (retencja poczty organizacji), `purge-trace` (ślad wiadomości
starszy niż `TRACE_RETENTION_DAYS`, ADR-0019) i `advance-dkim` (kolejny krok rotacji kluczy DKIM domen). W Compose robi to usługa `maintenance` (`maintenance.sh loop`, godzina
retencji UTC w `RETENTION_HOUR`, domyślnie 3), w Helm — CronJoby `maintenance-<zadanie>` z harmonogramem
`maintenance.jobs` (kopia skryptu w `helm/nexus-mail/files`, zgodność pilnuje `make check`).

## Pliki do przygotowania

- `compose/tls/mail.crt`, `mail.key`, `ca.crt` — certyfikat serwera poczty (SMTP/IMAP; HTTPS robi Caddy).
- `compose/dkim/<domena>/rsa.key` i `ed25519.key` — klucze DKIM; rekordy DNS podaje płaszczyzna sterowania.
- `compose/secrets/home_app_key` — klucz aplikacji Nexus Mail w Nexus Home (`nexus-home-cli klucz-aplikacji
  nexus-mail`; Home trzyma tylko jego skrót w `NEXUS_HOME_KLUCZE_APLIKACJI`). `make secrets` go nie tworzy.
- `compose/secrets/mail_token_signing_key` — klucz ES256 tokenów serwera poczty; tworzy go `make secrets`.

Sekrety trafiają do usług wyłącznie jako pliki (`*_FILE`, `/run/secrets`); `.env` nie zawiera sekretów.

## Nakładki Compose

| Plik | Cel |
|---|---|
| `compose.dev.yaml` | porty na 127.0.0.1 (tabela CLAUDE.md), bez Caddy |
| `compose.test.yaml` | bez portów i bez Caddy — test dymny obok innych usług hosta |
| `compose.assistant.yaml` | asystent i Ollama; ustawia `ASSISTANT_URL` webmaila |
| `compose.observability.yaml` | Prometheus, blackbox, alerty, Loki, Alloy, Grafana |
| `compose.host-mail.yaml` | host z własnym serwerem poczty i bramą (danaco-nexus, ADR-0032): bez Stalwarta, milteru i Caddy, usługi na 127.0.0.1 |

## Test „compose zdrowy” i odtworzenia

`scripts/smoke.sh` — izolowany projekt `nexus-mail-smoke`: sekrety, klucze deweloperskie, `up --wait`,
znacznik w każdej bazie, kopia, `down --volumes`, odtworzenie, porównanie znaczników.

## Kubernetes (Helm)

`helm/nexus-mail` — te same obrazy i zmienne: Deploymenty usług Node z sondami zdrowia, StatefulSet
Stalwarta z `stalwart-init` jako init container (klucz API publikowany do Secretu płaszczyzny sterowania),
Ingress dla trzech hostów (JMAP/DAV prosto do Stalwarta, wymiana tokenu poczty do płaszczyzny sterowania), Service `LoadBalancer` dla portów poczty.
PostgreSQL i Valkey — zewnętrzne (usługi zarządzane lub operatory). `helm lint helm/nexus-mail`.

## Terraform

`terraform/` — maszyna Hetzner Cloud (stałe IPv4/IPv6 z rDNS `mail.<domena>`, zapora tylko z portami
poczty i WWW, SSH z sieci administracyjnych, Docker z cloud-init) i rekordy Cloudflare: hosty WWW, MX,
SPF, DKIM (RSA i Ed25519), DMARC, MTA-STS, TLS-RPT, SRV. Wyjście `compose_env` to wartości `.env`.
