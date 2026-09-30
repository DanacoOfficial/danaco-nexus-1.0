# Plan fazy F15 — Infrastruktura, CI/CD, wydajność

Źródło wymagań: `docs/zlecenie.md` (F15): Compose jednym poleceniem, Helm, Terraform, Nginx, wolumeny,
Prometheus/Grafana/alerty, Loki, OpenTelemetry, backup z testem odtwarzania, DR z RPO/RTO; CI/CD (GitHub
Actions per repozytorium, branch protection jako kod, CODEOWNERS, szablony, SemVer, release-please, podpis
i publikacja); wydajność (SMTP/s, doręczenie, skrzynka 10 000, wyszukiwanie, push, RAM desktop, zimny start
mobile; k6, generator SMTP, ≥10 powtórzeń, mediana, p95). Bramka: actionlint, compose zdrowy, test
odtworzenia, raport z pomiarami.

## Stan wyjściowy

- Stos deweloperski: Stalwart 0.16.24 z binarki (`nexus-mail-server/scripts/dev-stack.sh`), PostgreSQL
  i Valkey w kontenerach projektu, usługi Node z `dist` (`tests/e2e/stack.sh`), Ollama w kontenerze.
- Brak Dockerfile i brak treści w `nexus-mail-infra`.
- CI: po jednym workflow w `nexus-mail`, `nexus-mail-server`, `nexus-mail-accounts` (akcje przypięte do SHA).

## Kolejność

1. **Obrazy** — Dockerfile w każdym repozytorium usług: Node 24 (wieloetapowo: `pnpm fetch` → build →
   `pnpm deploy --prod`), użytkownik bez uprawnień, `HEALTHCHECK`, bez sekretów w warstwach; Next.js
   w trybie `output: 'standalone'`. Trivy na obrazach (zero High/Critical).
2. **Compose** (`nexus-mail-infra/compose/`) — jedno polecenie `docker compose up -d`: PostgreSQL, Valkey,
   Stalwart (oficjalny obraz w wersji 0.16.24), clamd, Ollama (profil `assistant`), Accounts, płaszczyzna
   sterowania, asystent, `admin-api`, webmail, Account Center, portal administratora, Caddy jako brzeg (TLS,
   nagłówki, limity). Sekrety z plików `secrets:` generowanych skryptem `make secrets`. `make check`:
   `docker compose config`, actionlint, hadolint, Trivy config.
3. **Obserwowalność** — Prometheus (metryki usług i Stalwarta), Grafana z pulpitami jako kod, reguły
   alertów, Loki + Promtail dla logów JSON, OpenTelemetry w usługach Node.
4. **Kopie i DR** — kopie PostgreSQL (pg_dump + WAL), danych Stalwarta i sekretów; skrypt testu
   odtworzenia na czystym stosie z porównaniem stanu; dokument DR z RPO/RTO.
5. **Helm i Terraform** — chart z tymi samymi obrazami i wartościami, moduł Terraform dla maszyny i DNS.
6. **CI/CD** — workflow per repozytorium (lint, typy, testy z progiem, skany: gitleaks, osv-scanner,
   Semgrep, CodeQL, Trivy obrazów), release-please, podpis obrazów (cosign), CODEOWNERS, szablony,
   ochrona gałęzi jako kod.
7. **Wydajność** — k6 (JMAP, portale), generator SMTP, pomiar doręczenia i push, skrzynka 10 000 wiadomości,
   wyszukiwanie; ≥10 powtórzeń, mediana i p95; raport w `docs/wydajnosc/`.
