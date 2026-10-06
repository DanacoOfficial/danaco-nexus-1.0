---
status: superseded
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0016. Testy integracyjne: Testcontainers (zaplecze natywne wycofane)

## Aktualizacja 2026-09-29 12:30

Na hoście zainstalowano Docker (BLOCKERS B-01 rozwiązane). Natywne zaplecze zastępcze nie jest
implementowane: testy integracyjne używają wyłącznie Testcontainers — lokalnie i w CI identycznie,
z obrazami przypiętymi wersją (`postgres:18-alpine`, `valkey/valkey:9-alpine`, MinIO). Jedna ścieżka
uruchamiania infrastruktury eliminuje ryzyko rozjazdu opisane niżej.

## Kontekst i problem (pierwotny)

Zlecenie wymaga testów integracyjnych na Testcontainers (PostgreSQL, Redis, MinIO). Host wykonawczy nie ma
silnika kontenerów (BLOCKERS B-01), a jego instalacja wymaga decyzji właściciela serwera. Testy muszą działać
na prawdziwych usługach, nie na atrapach.

## Decyzja

Pakiet testowy `test/support/environment.ts` w każdej usłudze udostępnia jeden interfejs
`startInfrastructure({ postgres, redis, s3 })`:
- gdy dostępny jest silnik kontenerów (`DOCKER_HOST` lub gniazdo `/var/run/docker.sock`) — Testcontainers
  (`@testcontainers/postgresql`, `@testcontainers/redis`, `@testcontainers/minio`) z obrazami przypiętymi skrótem,
- w przeciwnym razie — te same wersje usług uruchamiane natywnie (`initdb`/`pg_ctl` na losowym porcie
  w katalogu tymczasowym, `valkey-server --port 0`, binarium S3), sprzątane po testach.
Wybór zaplecza jest logowany w wyniku testów. CI (GitHub Actions, runnery z Dockerem) zawsze używa Testcontainers.

## Konsekwencje

- Dobre: testy integracyjne działają lokalnie na prawdziwych bazach niezależnie od dostępności Dockera.
- Złe: dwie ścieżki uruchamiania infrastruktury — wspólny interfejs i test samego modułu środowiska ograniczają ryzyko rozjazdu.
