---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0006. Backend: NestJS, PostgreSQL, Redis (Valkey), bezstanowe kontenery, gotowość multi-region

## Kontekst i problem

Usługi Account (z Sync), Cloud i asystent AI muszą skalować się poziomo, działać w Kubernetes i w przyszłości
w wielu regionach. Trzeba wybrać framework, bazę i sposób przechowywania stanu.

## Decyzja

| Warstwa | Wybór | Uzasadnienie |
|---|---|---|
| Framework | NestJS 11 na Fastify | moduły DI, generowanie OpenAPI 3.1 z dekoratorów, ekosystem TypeScript wspólny z frontendem |
| Dostęp do bazy | Drizzle ORM + SQL migracje (`drizzle-kit`) | typowane zapytania bez ciężkiego runtime; migracje jako jawny SQL do przeglądu |
| Baza | PostgreSQL 18 | transakcje, `jsonb`, partycjonowanie, replikacja logiczna |
| Cache/limity/kolejki | Valkey 9 (zgodny z Redis 7 API) | licencja BSD (Redis 7.4+ ma licencję RSAL/SSPL); `ioredis` bez zmian |
| Walidacja konfiguracji | `zod` przy starcie | aplikacja nie startuje z błędną konfiguracją |
| Logi | `pino` JSON | strukturalne logi, korelacja z `traceId` |
| Telemetria | OpenTelemetry SDK (OTLP) | traces + metrics, eksport do Collector |
| Błędy | RFC 9457 Problem Details (`application/problem+json`) | jeden format dla wszystkich usług |

Stan sesji nie jest trzymany w pamięci procesu: tokeny dostępu są samowystarczalne (JWT), sesje odświeżania
w PostgreSQL, limity i jednorazowe wyzwania (WebAuthn, TOTP replay) w Valkey z TTL.

## Multi-region

- Region jest parametrem konfiguracji (`NEXUS_REGION`), trafia do logów, metryk i identyfikatorów zasobów Cloud.
- Model docelowy: konto ma region macierzysty (`home_region`); zapisy trafiają do bazy regionu macierzystego,
  odczyty mogą korzystać z replik (fizyczna replikacja strumieniowa, `hot_standby`). Tabela `accounts`
  z globalnym indeksem e-mail replikowana logicznie (publikacja `global_directory`) do wszystkich regionów.
- Obiekty Cloud: bucket per region, replikacja między regionami po stronie magazynu S3.
- Przełączenie awaryjne regionu opisane w runbooku (F13).

## Konsekwencje

- Dobre: poziome skalowanie bez sticky sessions; każdy pod jest wymienny.
- Złe: operacje wymagające silnej spójności między regionami (zmiana e-mail) idą przez region macierzysty.

## Porównanie frameworków

| Kryterium | NestJS | Fastify bez frameworka | Go (chi) |
|---|---|---|---|
| OpenAPI z kodu | wbudowane (`@nestjs/swagger`) | wtyczki | generatory zewnętrzne |
| Wspólny język z frontendem | tak | tak | nie |
| Struktura modułowa | wymuszona | ręczna | ręczna |
