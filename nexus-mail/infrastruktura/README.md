# nexus-mail-infra

Wdrożenie Nexus Mail: Docker Compose na jednym hoście (`compose/`); Helm, Terraform, monitoring
i kopie zapasowe — kolejne etapy F15 (`docs/plan-f15.md` w repozytorium koordynacji).

## Polecenia

| Cel | Polecenie |
|---|---|
| Sekrety (losowe, `compose/secrets`, 0600; istniejące zostają) | `make secrets` |
| Obrazy z sąsiednich repozytoriów (bez BuildKit) | `make images` (`REGISTRY`, `TAG`) |
| Walidacja modelu Compose (produkcja, profil `assistant`, nakładka dev) | `make check` |
| Uruchomienie produkcyjne | `cp compose/.env.example compose/.env`, uzupełnić, `docker compose -f compose/compose.yaml up -d` |
| Uruchomienie deweloperskie (porty 127.0.0.1 z tabeli CLAUDE.md, bez Caddy) | `docker compose -f compose/compose.yaml -f compose/compose.dev.yaml up -d` |

## Kolejność startu

1. `postgres` (bazy `accounts`, `control`, `admin` z `postgres/init.sql`), `valkey`, `clamd` (z milterem na 7357).
2. `stalwart-init` — jednorazowo: Stalwart w trybie recovery na wolumenie danych, nałożenie planu
   (`stalwart-plan --container`), nowy klucz API płaszczyzny sterowania w wolumenie `stalwart-credentials`.
3. `stalwart`, potem `accounts`, `control-plane` (klucz API z wolumenu), `admin-api`, aplikacje Next.js, `caddy`.

## Zadania okresowe

`scripts/maintenance.sh` wywołuje zadania płaszczyzny sterowania tokenem usługowym
(`control_plane_service_token`): `end-probations` co godzinę i `apply-retention` (retencja poczty
organizacji) raz na dobę. W Compose robi to usługa `maintenance` (`maintenance.sh loop`, godzina
retencji UTC w `RETENTION_HOUR`, domyślnie 3), w Helm — CronJoby `maintenance-<zadanie>` z harmonogramem
`maintenance.jobs` (kopia skryptu w `helm/nexus-mail/files`, zgodność pilnuje `make check`).

## Pliki do przygotowania

- `compose/tls/mail.crt`, `mail.key`, `ca.crt` — certyfikat serwera poczty (SMTP/IMAP; HTTPS robi Caddy).
- `compose/dkim/<domena>/rsa.key` i `ed25519.key` — klucze DKIM; rekordy DNS podaje płaszczyzna sterowania.
- `compose/accounts/clients.json` — adresy powrotu klientów OIDC dla własnej domeny.

Sekrety trafiają do usług wyłącznie jako pliki (`*_FILE`, `/run/secrets`); `.env` nie zawiera sekretów.

## Nakładki Compose

| Plik | Cel |
|---|---|
| `compose.dev.yaml` | porty na 127.0.0.1 (tabela CLAUDE.md), bez Caddy; katalog OIDC tylko z `DEV_ACCOUNTS_ISSUER` |
| `compose.test.yaml` | bez portów i bez Caddy — test dymny obok innych usług hosta |
| `compose.assistant.yaml` | asystent i Ollama; ustawia `ASSISTANT_URL` webmaila |
| `compose.observability.yaml` | Prometheus, blackbox, alerty, Loki, Alloy, Grafana |

## Test „compose zdrowy” i odtworzenia

`scripts/smoke.sh` — izolowany projekt `nexus-mail-smoke`: sekrety, klucze deweloperskie, `up --wait`,
znacznik w każdej bazie, kopia, `down --volumes`, odtworzenie, porównanie znaczników.

## Kubernetes (Helm)

`helm/nexus-mail` — te same obrazy i zmienne: Deploymenty usług Node z sondami zdrowia, StatefulSet
Stalwarta z `stalwart-init` jako init container (klucz API publikowany do Secretu płaszczyzny sterowania),
Ingress dla czterech hostów (JMAP/DAV prosto do Stalwarta), Service `LoadBalancer` dla portów poczty.
PostgreSQL i Valkey — zewnętrzne (usługi zarządzane lub operatory). `helm lint helm/nexus-mail`.

## Terraform

`terraform/` — maszyna Hetzner Cloud (stałe IPv4/IPv6 z rDNS `mail.<domena>`, zapora tylko z portami
poczty i WWW, SSH z sieci administracyjnych, Docker z cloud-init) i rekordy Cloudflare: hosty WWW, MX,
SPF, DKIM (RSA i Ed25519), DMARC, MTA-STS, TLS-RPT, SRV. Wyjście `compose_env` to wartości `.env`.
