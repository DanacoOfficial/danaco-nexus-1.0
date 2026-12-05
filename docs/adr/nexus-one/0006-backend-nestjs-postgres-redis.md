<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0006-backend-nestjs-postgres-redis.md -->
<!-- Responsibility:   Documents 0006-backend-nestjs-postgres-redis.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Warstwa serwerowa: NestJS, PostgreSQL, Valkey

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Warstwa serwerowa: NestJS, PostgreSQL, Valkey |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w części (2026-09-29); wdrożenie na Kubernetes i wiele regionów zastąpione przez [Decyzje właściciela z 30.09.2026](0040-owner-decisions.md) i [Usługi na stagingu Danaco Nexus](0046-nexus-one2-staging-services.md) |
| **Odbiorcy** | deweloper · administrator usług |
| **Przeznaczenie** | Ustala technologie warstwy serwerowej Nexus One (konto Gaia i Sync) oraz zasadę bezstanowych procesów. |
| **Zakres** | framework, dostęp do bazy, baza, pamięć podręczna, walidacja konfiguracji, logi, telemetria, format błędów |
| **Poza zakresem** | wdrożenie — [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md); model danych — [Model danych usług](../../architecture/nexus-one/architecture/data-model.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Decyzje właściciela z 30.09.2026](0040-owner-decisions.md) · [Usługi na stagingu Danaco Nexus](0046-nexus-one2-staging-services.md) · [Wspólny zestaw usług](0022-shared-service-kit.md) · [Model danych usług](../../architecture/nexus-one/architecture/data-model.md) |
| **Źródła normatywne** | `sync/apps/api/package.json` · `sync/apps/api/src/config.ts` · `sync/packages/service-kit/` · `infrastruktura/deploy/stos/compose.yaml` |
| **Zasada nadrzędna** | Procesy serwerowe są bezstanowe; stan trzymają PostgreSQL i Valkey. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Decyzja](#2-decyzja)
3. [Wdrożenie wielu regionów](#3-wdrożenie-wielu-regionów)
4. [Porównanie frameworków](#4-porównanie-frameworków)
5. [Konsekwencje](#5-konsekwencje)

---

## 1. Kontekst i problem

Usługi konta Gaia i Sync muszą skalować się poziomo i zostawiać stan poza procesem. Trzeba wybrać framework,
bazę i sposób przechowywania stanu.

---

## 2. Decyzja

| Warstwa | Wybór | Uzasadnienie |
|---|---|---|
| Framework | NestJS na Fastify | moduły z wstrzykiwaniem zależności, OpenAPI 3.1 generowane z dekoratorów, wspólny język z warstwą kliencką |
| Dostęp do bazy | Drizzle ORM i migracje SQL (`drizzle-kit`) | zapytania typowane bez ciężkiego środowiska uruchomieniowego, migracje jako jawny SQL do przeglądu |
| Baza | PostgreSQL 18 | transakcje, `jsonb`, replikacja logiczna |
| Pamięć podręczna, limity, jednorazowe wartości | Valkey (zgodny z interfejsem Redis, licencja BSD) | Redis od wersji 7.4 ma licencję RSAL/SSPL; klient `ioredis` bez zmian |
| Walidacja konfiguracji | `zod` przy starcie | proces nie startuje z błędną konfiguracją |
| Logi | `pino` w formacie JSON | strukturalne logi skorelowane z `traceId` |
| Telemetria | OpenTelemetry (OTLP) | ślady i metryki eksportowane do kolektora |
| Błędy | RFC 9457 (`application/problem+json`) | jeden format we wszystkich usługach |

Tokeny dostępu są samowystarczalne (JWT), a sesje i wyzwania jednorazowe żyją w PostgreSQL i Valkey z czasem
wygaśnięcia, więc pamięć procesu nie przechowuje stanu sesji.

---

## 3. Wdrożenie wielu regionów

Region jest parametrem konfiguracji (`DANACO_NEXUS_1_REGION`) trafiającym do logów, metryk i kolumny `home_region` konta.
Pierwotny model wielu regionów (replikacja baz, przełączenie awaryjne regionu) i wdrożenie na Kubernetes
zastąpiono wdrożeniem Docker Compose i skryptami wydań na serwerze Danaco Nexus
([Usługi na stagingu Danaco Nexus](0046-nexus-one2-staging-services.md)).

---

## 4. Porównanie frameworków

| Kryterium | NestJS | Fastify bez frameworka | Go (chi) |
|---|---|---|---|
| OpenAPI z kodu | wbudowane (`@nestjs/swagger`) | wtyczki | generatory zewnętrzne |
| Wspólny język z warstwą kliencką | tak | tak | nie |
| Struktura modułowa | wymuszona | ręczna | ręczna |

---

## 5. Konsekwencje

- Poziome skalowanie nie wymaga przypinania sesji do procesu; każdy proces jest wymienny.
- Operacje wymagające silnej spójności (zmiana adresu e-mail) obsługuje jeden region macierzysty konta.

---

*Koniec dokumentu. Warstwa serwerowa: NestJS, PostgreSQL, Valkey — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
