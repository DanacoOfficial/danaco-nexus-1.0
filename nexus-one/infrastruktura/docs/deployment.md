# Wdrożenie usług Nexus

> **Stan od 2026-10-01 (ADR-0041, ADR-0043, ADR-0046):** konto, asystent i pliki to usługi Danaco
> Nexus. Wdrażane są tylko usługi przeglądarki — fasada konta Chromium (Gaia) z wymianą tokenu
> Nexusa, serwer Sync i serwer aktualizacji (lista zagrożeń, repozytoria apt/dnf) — na
> `danaco-nexus` przez systemd + `docker compose`, po jednym stosie na etap (przedsionek,
> produkcja), za Caddy Nexusa. Opis i polecenia: `../deploy/stos/README.md`. Poniższe drogi
> (`cloud-api`, `assistant-api`, Kubernetes) opisują pierwotny, samodzielny zestaw usług.

Trzy drogi, od najprostszej: pojedynczy host z `compose`, host z edge `nginx`, klaster Kubernetes
(Terraform + Helm). Operacje bieżące: `runbook.md`.

## Wymagania
- Obrazy `account-api` (także `sync-api`), `cloud-api`, `assistant-api`, `update-server` z
  workflowów wydań (`ghcr.io/nexus-one/<nazwa>:<wersja>`, wersja z release-please) albo zbudowane
  lokalnie z `Dockerfile` każdego repozytorium (kontekst = obszar roboczy).
- PostgreSQL 18 z bazami `account`, `cloud`, `assistant` (`compose/postgres-init.sql`), Valkey,
  magazyn S3 (MinIO lub zgodny), ClamAV (`clamd` na 3310), serwer SMTP, opcjonalnie Ollama i klucze
  dostawców AI (BLOCKERS B-02).
- Sekrety w magazynie sekretów; wzór zmiennych: `compose/gen-dev-env.sh` (wartości deweloperskie).
  Każda usługa waliduje środowisko schematem przy starcie i nie wstaje przy brakach.
- `CORS_ORIGINS` (lista po przecinku): Cloud API — `chrome://nexus-cloud.top-chrome`, API
  asystenta — `chrome://nexus-assistant.top-chrome,chrome://nexus-newtab` (panele i strona
  nowej karty wołają API z originu WebUI); bez tego panele pokazują „Cannot reach Nexus services”.

## 1. Pojedynczy host (compose)
```bash
scripts/host-prereqs.sh
compose/gen-dev-env.sh
docker compose -f compose/compose.yaml up -d
docker compose -f compose/compose.yaml exec ollama ollama pull qwen2.5:0.5b
```
Migracje uruchamiają się jako usługi jednorazowe przed API. Portale budowane `pnpm build` w
`nexus-account`, `nexus-cloud`, `nexus-copilot` serwuje usługa `portal` na `127.0.0.1:8443`.
Sprawdzenie: `pnpm -C e2e install && pnpm -C e2e test` (rejestracja, Cloud, asystent).

## 2. Edge nginx (produkcja na hoście)
`nginx/nexus.conf`: TLS 1.3, HSTS, osobny serwer na host `account`, `sync`, `cloud`, `assistant`,
`update` i portale `my.nexus-one.app` (nagłówki z `compose/portal-headers.conf` montowanego jako
`/etc/nginx/portal-headers.conf`; paczki portali w `/srv/{account,cloud,assistant}`).
Certyfikaty w `/etc/nginx/tls/<host>/{fullchain,privkey}.pem`. Walidacja przed wdrożeniem:
`scripts/check-nginx.sh` (`nginx -t` z tymczasowymi certyfikatami).

## 3. Kubernetes
```bash
cd terraform
terraform init
terraform apply -var kubeconfig_path=~/.kube/nexus -var release_version=1.2.0
```
Terraform tworzy przestrzeń nazw z Pod Security `restricted` i instaluje chart `helm/nexus`
(`atomic`, więc nieudane wydanie wraca do poprzedniego). Chart: Deployment + Service + Ingress +
HPA (CPU) + PodDisruptionBudget na usługę, NetworkPolicy „deny all” z wyjątkami (`networkPolicy`
w `values.yaml`: przestrzeń nazw ingress controllera, porty zależności), Job migracji przed API, sekrety z `secretRef` (External Secrets / sealed secrets,
tworzone poza Terraform). Zależności (PostgreSQL, Valkey, S3, ClamAV) są zewnętrzne — usługi
zarządzane dostawcy chmury albo osobne charty.

Ograniczenie: chart nie zawiera jeszcze serwowania portali; w klastrze portale wdraża się jako
statyczne pliki za ingressem z konfiguracją jak w serwerze `my.nexus-one.app` w `nginx/nexus.conf`.

## Monitoring
`monitoring/otel-collector.yaml` (ślady i metryki OTLP z usług), `monitoring/alerts.yaml`
(reguły Prometheus: `NexusServiceDown`, `NexusHighErrorRate`, `NexusSlowRequests`,
`NexusAuthFailuresSpike`). Logi JSON (pino) na stdout.

## Aktualizacja wersji
1. Wydanie release-please tworzy tag i obrazy.
2. `terraform apply -var release_version=<nowa>` (albo zmiana tagów w compose).
3. Wycofanie: poprzedni `release_version`; migracje schematu nie są cofane automatycznie, więc
   przed wydaniem z migracją niszczącą potrzebna jest kopia bazy (`runbook.md`, „Kopie zapasowe”).
