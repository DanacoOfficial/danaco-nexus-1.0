# Nexus Cloud

Pliki, wersje, kosz, udostępnianie linkiem, kopie profilu przeglądarki i awatary ekosystemu
Nexus One. Obiekty w magazynie S3 są szyfrowane segmentowo kluczem konta (ADR-0024), uploady
działają protokołem tus 1.0 (`docs/uploads.md`), pobrania są skanowane ClamAV.

| Katalog       | Zawartość                                                             |
| ------------- | --------------------------------------------------------------------- |
| `apps/api`    | NestJS (Fastify), Drizzle (schemat `cloud`), AWS SDK v3, klient clamd |
| `apps/portal` | portal React (pod `/cloud/` na originie portali, ADR-0023)            |

Wspólny `@nexus/service-kit` pochodzi z repozytorium `nexus-account` (ADR-0022), więc oba
repozytoria leżą obok siebie. To zależność `file:`, którą pnpm kopiuje przy instalacji: najpierw
`pnpm install && pnpm build` w `../nexus-account` (i w `../nexus-design-system`), potem instalacja
tutaj; po zmianie service-kit — `pnpm install --force`.

## Polecenia

| Polecenie                     | Działanie                                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| `pnpm install`                | zależności                                                                                            |
| `pnpm build`                  | build API i portalu                                                                                   |
| `pnpm test`                   | testy jednostkowe i integracyjne (PostgreSQL, Valkey, MinIO, ClamAV w kontenerach); próg pokrycia 95% |
| `pnpm openapi`                | ponowne wygenerowanie `apps/api/openapi.json`                                                         |
| `pnpm lint`, `pnpm typecheck` | ESLint + Prettier, TypeScript `strict`                                                                |

## Uruchomienie

```bash
pnpm build
DATABASE_URL=… node apps/api/dist/database/migrate-main.js
node apps/api/dist/main.js                      # API na PORT
node apps/api/dist/jobs/maintenance-main.js     # CronJob: kosz po okresie przechowywania, wygasłe uploady
```

Zmienne środowiskowe opisuje `cloudEnvSchema` (`apps/api/src/config.ts`). `VALKEY_URL` musi
wskazywać tę samą instancję co Nexus Account — unieważnione sesje są odrzucane natychmiast.
