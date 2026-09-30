# Nexus Account

Konta, uwierzytelnianie, urządzenia, sesje, subskrypcje i serwer Nexus Sync ekosystemu Nexus One
oraz portal webowy konta.

| Katalog                | Zawartość                                                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `apps/api`             | NestJS (Fastify): API kont, serwer OAuth 2.1 przeglądarki (ADR-0019), serwer Sync (ADR-0012), migracje Drizzle   |
| `apps/portal`          | Portal React + Tailwind na komponentach Nexus Design System; klient API generowany z `apps/api/openapi.json`     |
| `packages/service-kit` | Wspólne elementy usług: konfiguracja, błędy RFC 9457, logi pino, OpenTelemetry, weryfikacja JWT, limity, OpenAPI |

## Wymagania

Node.js 24, pnpm 12, Docker (Testcontainers), repozytorium `nexus-design-system` obok tego
repozytorium (`../nexus-design-system`, zbudowane `pnpm build`).

## Polecenia

| Polecenie                       | Działanie                                                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`                  | instalacja zależności                                                                                                  |
| `pnpm build`                    | build service-kit, API (`apps/api/dist`) i portalu (`apps/portal/dist`)                                                |
| `pnpm test`                     | testy jednostkowe, integracyjne (PostgreSQL, Valkey w kontenerach) i komponentów portalu (Chromium); próg pokrycia 95% |
| `pnpm test:int`                 | tylko testy integracyjne API                                                                                           |
| `pnpm test:e2e`                 | E2E portalu (Playwright) na lokalnym stosie: kontenery, API, przechwytywanie poczty, portal; wymaga `pnpm build`       |
| `pnpm openapi`                  | ponowne wygenerowanie `apps/api/openapi.json` z kontrolerów                                                            |
| `pnpm -C apps/portal api-types` | typy klienta portalu z kontraktu OpenAPI                                                                               |
| `pnpm lint`, `pnpm typecheck`   | ESLint + Prettier, TypeScript `strict`                                                                                 |

## Uruchomienie lokalne

```bash
pnpm build
DATABASE_URL=… VALKEY_URL=… node apps/api/dist/database/migrate-main.js
node apps/api/dist/main.js            # API na PORT (domyślnie 8080)
pnpm -C apps/portal dev               # portal na :5173, /v1 przekazywane do API
```

Zmienne środowiskowe API są walidowane przy starcie schematem `accountEnvSchema`
(`apps/api/src/config.ts`); pełny stos z kontenerami opisuje repozytorium `nexus-infra`.

## Kontrakt API

`apps/api/openapi.json` (OpenAPI 3.1) powstaje z kontrolerów i schematów zod; test
`contract.test.ts` sprawdza, że rzeczywiste odpowiedzi spełniają opublikowane schematy, a CI
odrzuca zmianę, w której plik kontraktu nie odpowiada kodowi.
