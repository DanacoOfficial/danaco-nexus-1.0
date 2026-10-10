# Nexus Account

Dane przeglądarki Nexus One przypięte do konta Nexus Home: fasada OAuth/Gaia dla Chromium, serwer Nexus Sync,
filtry rodzinne i sesje urządzeń. Konta, hasła, logowanie i dostęp do aplikacji prowadzi Nexus Home
(ADR-0051); ten składnik nie ma portalu ani własnych haseł.

| Katalog                | Zawartość                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `apps/api`             | NestJS (Fastify): fasada Gaia z wymianą tokenu Home (ADR-0019, ADR-0045), serwer Sync (ADR-0012), migracje Drizzle |
| `packages/service-kit` | Wspólne elementy usług: konfiguracja, błędy RFC 9457, logi pino, OpenTelemetry, weryfikacja JWT, limity, OpenAPI   |

## Wymagania

Node.js 24, pnpm 12, Docker (Testcontainers: PostgreSQL i Valkey na czas testów).

## Polecenia

| Polecenie                     | Działanie                                                                              |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| `pnpm install`                | instalacja zależności                                                                  |
| `pnpm build`                  | build service-kit i API (`apps/api/dist`)                                              |
| `pnpm test`                   | testy jednostkowe i integracyjne (PostgreSQL, Valkey w kontenerach); próg pokrycia 95% |
| `pnpm test:int`               | tylko testy integracyjne API                                                           |
| `pnpm openapi`                | ponowne wygenerowanie `apps/api/openapi.json` z kontrolerów                            |
| `pnpm lint`, `pnpm typecheck` | ESLint + Prettier, TypeScript `strict`                                                 |

## Uruchomienie

```bash
pnpm build
DATABASE_URL=… VALKEY_URL=… node apps/api/dist/database/migrate-main.js
node apps/api/dist/main.js            # fasada Gaia na PORT (domyślnie 8080)
node apps/api/dist/sync-main.js       # serwer Sync na SYNC_PORT (domyślnie 8081)
```

Zmienne środowiskowe są walidowane przy starcie schematem `accountEnvSchema` (`apps/api/src/config.ts`).
Konto Nexus Home włączają: `NEXUS_HOME_ISSUER` (wystawca), `NEXUS_HOME_APP_KEY` albo
`NEXUS_HOME_APP_KEY_FILE` (klucz aplikacji Nexus One z `nexus-home-cli klucz-aplikacji nexus-one`),
opcjonalnie `NEXUS_HOME_JWKS_URL`, `NEXUS_HOME_API_URL` (adres `/api/dostep`, domyślnie wystawca)
i `NEXUS_HOME_CLIENT_IDS`. Bez `NEXUS_HOME_ISSUER` nie ma logowania; API z wystawcą bez klucza nie startuje.
Stos etapu: `infrastruktura/deploy/stos`.

## Kontrakty

- `apps/api/openapi.json` (OpenAPI 3.1) powstaje z kontrolerów i schematów zod; `contract.test.ts` sprawdza,
  że odpowiedzi spełniają opublikowane schematy.
- Zgodność z umową kont Nexus Home: `home-contract.test.ts` czyta `openapi.yaml` umowy (zmienna
  `NEXUS_HOME_CONTRACT`, domyślnie `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/umowy/konta/openapi.yaml`).
