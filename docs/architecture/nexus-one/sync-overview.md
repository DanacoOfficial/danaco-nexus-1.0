<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/sync-overview.md -->
<!-- Responsibility:   Documents sync-overview.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync — Konto i Sync Nexus One

|               |                                                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Produkt**   | Nexus One                                                                                                                                                                                          |
| **Rodzaj**    | Przeglądarka internetowa z asystentem Nexus                                                                                                                                                        |
| **Opis**      | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o.                                                                                                                                                                    |
| **Twórca**    | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz)                                                                                                                                              |
| **Wersja**    | 1.0                                                                                                                                                                                                |
| **Status**    | Deweloperski                                                                                                                                                                                       |
| **Data**      | 2026-10-12                                                                                                                                                                                         |

## Cel

Dane przeglądarki Nexus One przypięte do konta Nexus Home: fasada OAuth/Gaia dla Chromium, serwer Nexus Sync i sesje urządzeń. Konta, hasła, logowanie i dostęp do aplikacji prowadzi Nexus Home
([Konta wyłącznie w Nexus Home](../../adr/nexus-one/0051-accounts-only-in-nexus-home.md)); ten składnik nie ma portalu ani własnych haseł. Filtry rodzinne przeniesiono do Nexusa; stare trasy odpowiadają 410
([Rodziny i organizacje w Nexusie](../../adr/nexus-one/0059-families-and-organisations-in-nexus.md)).

## Kto korzysta

Dewelopersi usług konta i Sync, administrator usług (obraz `nexus-account-api` uruchamiany w stosie etapu) oraz kontrola wydań. Opis serwera Sync: [Serwer Sync](sync.md); uruchomienie na etapie:
[Stos etapu i wydania](../../../tools/nexus-one-stack/README.md).

## Wykaz

| Plik/katalog                                                                                        | Rola                                                                                                                      | Kto tworzy | Trwały |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ |
| `README.md`                                                                                         | ten wykaz, wymagania i polecenia                                                                                          | człowiek   | tak    |
| `apps/`                                                                                             | aplikacje obszaru roboczego: `api` (NestJS na Fastify: fasada Gaia z wymianą tokenu Home, serwer Sync, migracje Drizzle)  | człowiek   | tak    |
| `packages/`                                                                                         | pakiety wspólne: `service-kit` (konfiguracja, błędy RFC 9457, logi pino, OpenTelemetry, weryfikacja JWT, limity, OpenAPI) | człowiek   | tak    |
| `docs/`                                                                                             | opis serwera Sync                                                                                                         | człowiek   | tak    |
| `.github/`                                                                                          | konfiguracja Dependabot dla pakietów npm                                                                                  | człowiek   | tak    |
| `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`                                             | obszar roboczy pnpm i polityki łańcucha dostaw                                                                            | pnpm       | tak    |
| `tsconfig.base.json`, `eslint.config.js`, `vitest.config.ts`, `.prettierrc.json`, `.prettierignore` | wspólna konfiguracja narzędzi                                                                                             | człowiek   | tak    |
| `.quality-check.toml`                                                                               | wyłączenia z testów mutacyjnych danaco-quality-check (punkty wejścia procesów i atrapa Nexus Home)                        | człowiek   | tak    |
| `release-please-config.json`, `.release-please-manifest.json`, `CHANGELOG.md`                       | konfiguracja release-please (nieużywana bez GitHub Actions) i dziennik zmian prowadzony ręcznie                           | człowiek   | tak    |
| `CODEOWNERS`                                                                                        | właściciele katalogów kodu                                                                                                | człowiek   | tak    |
| `LICENSE`                                                                                           | licencja produktu                                                                                                         | człowiek   | tak    |
| `.gitignore`                                                                                        | wyłączenia z gita                                                                                                         | człowiek   | tak    |

## 1. Wymagania

Node.js 24, pnpm 12, Docker (Testcontainers: PostgreSQL i Valkey na czas testów).

## 2. Polecenia

| Polecenie                     | Działanie                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------- |
| `pnpm install`                | instalacja zależności                                                                   |
| `pnpm build`                  | budowa `service-kit` i API (`apps/api/dist`)                                            |
| `pnpm test`                   | testy jednostkowe i integracyjne (PostgreSQL i Valkey w kontenerach); próg pokrycia 95% |
| `pnpm test:int`               | tylko testy integracyjne API                                                            |
| `pnpm openapi`                | ponowne wygenerowanie `apps/api/openapi.json` z kontrolerów                             |
| `pnpm lint`, `pnpm typecheck` | ESLint i Prettier, TypeScript `strict`                                                  |

## 3. Uruchomienie

```bash
pnpm build
DATABASE_URL=… VALKEY_URL=… node apps/api/dist/database/migrate-main.js
node apps/api/dist/main.js            # fasada Gaia na PORT (domyślnie 8080)
node apps/api/dist/sync-main.js       # serwer Sync na SYNC_PORT (domyślnie 8081)
```

Zmienne środowiskowe są walidowane przy starcie schematem `accountEnvSchema` (`apps/api/src/config.ts`). Konto Nexus Home włączają: `DANACO_NEXUS_1_HOME_ISSUER` (wystawca), `DANACO_NEXUS_1_HOME_APP_KEY` albo `DANACO_NEXUS_1_HOME_APP_KEY_FILE`
(klucz aplikacji Nexus One z `nexus-home-cli klucz-aplikacji nexus-one`), opcjonalnie `DANACO_NEXUS_1_HOME_JWKS_URL`, `DANACO_NEXUS_1_HOME_API_URL` (adres `/api/access`, domyślnie wystawca) i `DANACO_NEXUS_1_HOME_CLIENT_IDS`. Bez `DANACO_NEXUS_1_HOME_ISSUER`
nie ma logowania; API z wystawcą bez klucza nie startuje.

## 4. Kontrakty

- `apps/api/openapi.json` (OpenAPI 3.1) powstaje z kontrolerów i schematów zod; `contract.test.ts` sprawdza, że odpowiedzi spełniają opublikowane schematy.
- Zgodność z umową kont Nexus Home: `home-contract.test.ts` czyta `openapi.yaml` umowy (zmienna `DANACO_NEXUS_1_HOME_CONTRACT`, domyślnie `contracts/accounts/openapi.yaml`).

## Sprzątanie

`node_modules/`, `apps/api/dist/` i raporty pokrycia są poza repozytorium (`.gitignore`); usuwa się je przez kosz. Pliki tymczasowe testów (kontenery Testcontainers) znikają po przebiegu.

---

_Koniec dokumentu. sync — Konto i Sync Nexus One — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
