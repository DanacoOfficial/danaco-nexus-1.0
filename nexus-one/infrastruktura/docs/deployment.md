# Wdrożenie usług Nexus One

> **Stan od 2026-10-01 (ADR-0041, ADR-0043, ADR-0046):** konto, asystent i pliki to usługi Danaco
> Nexus. Wdrażane są tylko usługi przeglądarki — fasada konta Chromium (Gaia) z wymianą tokenu
> Nexusa, serwer Sync i serwer aktualizacji (lista zagrożeń, repozytoria apt/dnf) — na
> `danaco-nexus` przez systemd + `docker compose`, po jednym stosie na etap (przedsionek,
> produkcja), za Caddy Nexusa. Opis i polecenia: `../deploy/stos/README.md`. Dawne warianty
> (`compose/`, `nginx/`, `helm/`, `terraform/`, usługi `cloud-api` i `assistant-api`) usunięto
> 11.10.2026; historia zostaje w git. Decyzja właściciela z 12.10.2026 (ADR-0040 pkt 2): Nexus One nie ma
> Helm ani Terraform; wdrożenie to Docker Compose i skrypty wydań.

## Wymagania
- Obrazy `account-api` (także `sync-api`) i `update-server` budowane przez wydania Nexus 1.0
  (`repozytorium/wydania/zbuduj.sh nexus-one`).
- PostgreSQL i Valkey ze stosu etapu (`../deploy/stos/compose.yaml`).
- Sekrety w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`; każda usługa waliduje środowisko
  schematem przy starcie i nie wstaje przy brakach.
- Wymagania hosta wymagające roota: `scripts/host-prereqs.sh` (tylko na polecenie właściciela).

## Monitoring
`monitoring/otel-collector.yaml` (ślady i metryki OTLP z usług), `monitoring/alerts.yaml`
(reguły Prometheus: `NexusServiceDown`, `NexusHighErrorRate`, `NexusSlowRequests`,
`NexusAuthFailuresSpike`). Reguły nie są wdrożone do żadnego etapu: wdrożenie, sondy adresów i alarmy
prowadzi platforma (`danaco-sondy`, `danaco-powiadom`, adresat alarmów to decyzja otwarta); stos ma kontrolę zdrowia
kontenerów w `postgres`, `valkey` i serwerze aktualizacji. SLO 99,9% z PRD §4 nie jest mierzone. Logi JSON (pino) na stdout.

## Aktualizacja wersji
1. `repozytorium/wydania/zbuduj.sh nexus-one`, potem `wypchnij.sh nexus-one przedsionek` i po teście dymnym `produkcja`.
2. Wycofanie: `cofnij.sh nexus-one [N]`; migracje schematu nie są cofane automatycznie, więc
   wydanie z migracją niszczącą wymaga osobnej decyzji właściciela, bo kopii zapasowych nie ma (`runbook.md`, „Brak kopii zapasowych”).
