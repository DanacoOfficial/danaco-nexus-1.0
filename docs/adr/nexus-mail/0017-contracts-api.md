<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0017-contracts-api.md -->
<!-- Responsibility:   Documents 0017-contracts-api.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0017. Kontrakty API: OpenAPI 3.1 generowane z NestJS, klienci generowani

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Rozważone warianty

| Kryterium | `@nestjs/swagger` prowadzi do OpenAPI 3.1 prowadzi do `openapi-typescript` + `openapi-fetch` | Ręczne typy | tRPC |
|---|---|---|---|
| Kontrakt dla klientów spoza TS | tak | nie | nie |
| Rozjazd kontrakt–kod | wykrywany w kontroli lokalnej wydań (`openapi:check`) | ciągły | brak, ale tylko TS |

## Decyzja

Każda usługa NestJS eksportuje `openapi.json` skryptem `openapi:export` (bez uruchamiania serwera
sieciowego); plik jest wersjonowany w repozytorium usługi; `aplikacja/packages/api-clients`
generuje typy (`openapi-typescript`) i używa `openapi-fetch`. Kontrola lokalna wydań porównuje wygenerowany plik
z zapisanym. Walidacja wejścia: `zod` (schematy dzielone z dokumentacją przez `nestjs-zod`).
Błędy: RFC 9457 (`application/problem+json`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
