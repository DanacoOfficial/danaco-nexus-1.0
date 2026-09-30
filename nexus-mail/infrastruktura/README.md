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

## Pliki do przygotowania

- `compose/tls/mail.crt`, `mail.key`, `ca.crt` — certyfikat serwera poczty (SMTP/IMAP; HTTPS robi Caddy).
- `compose/dkim/<domena>/rsa.key` i `ed25519.key` — klucze DKIM; rekordy DNS podaje płaszczyzna sterowania.
- `compose/accounts/clients.json` — adresy powrotu klientów OIDC dla własnej domeny.

Sekrety trafiają do usług wyłącznie jako pliki (`*_FILE`, `/run/secrets`); `.env` nie zawiera sekretów.
