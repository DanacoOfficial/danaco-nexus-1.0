<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync — Fasada konta Chromium i serwer Sync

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

Aplikacja NestJS (Fastify) w dwóch procesach: fasada Gaia dla Chromium z wymianą tokenu Nexus Home (`main.ts`, port `PORT`) i serwer Sync (`sync-main.ts`, port `SYNC_PORT`); wspólna baza PostgreSQL, Valkey i klucze
([Uwierzytelnianie przeglądarki](../../docs/adr/nexus-one/0019-browser-authentication.md), [Umiejscowienie modułu Sync](../../docs/adr/nexus-one/0012-sync-module-placement.md)).

## Kto korzysta

Dewelopersi usług konta i Sync oraz kontrola wydań. Opis serwera Sync: [Serwer Sync](../../docs/architecture/nexus-one/sync.md); polecenia: Konto i Sync Nexus One.

## Wykaz

| Plik/katalog                                           | Rola                                                             | Kto tworzy             | Trwały |
| ------------------------------------------------------ | ---------------------------------------------------------------- | ---------------------- | ------ |
| `README.md`                                            | ten wykaz                                                        | człowiek               | tak    |
| `src/`                                                 | kod usług                                                        | człowiek               | tak    |
| `test/`                                                | testy jednostkowe i integracyjne                                 | człowiek               | tak    |
| `drizzle/`                                             | migracje SQL schematów `account` i `sync` oraz migawki Drizzle   | drizzle-kit            | tak    |
| `proto/`                                               | kopia definicji protokołu Sync z przypiętej wersji Chromium      | skrypt `sync-proto.sh` | tak    |
| `scripts/`                                             | skrypty pomocnicze (`sync-proto.sh`)                             | człowiek               | tak    |
| `openapi.json`                                         | kontrakt OpenAPI 3.1 wygenerowany z kontrolerów (`pnpm openapi`) | `pnpm openapi`         | tak    |
| `Dockerfile`                                           | obraz `nexus-account-api`                                        | człowiek               | tak    |
| `drizzle.config.ts`                                    | konfiguracja Drizzle                                             | człowiek               | tak    |
| `buf.gen.yaml`                                         | konfiguracja generowania klas protobuf (protoc-gen-es)           | człowiek               | tak    |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | pakiet i konfiguracja TypeScript                                 | człowiek               | tak    |

## Sprzątanie

`dist/` jest poza repozytorium. Migawki w `drizzle/meta/` zmienia wyłącznie `drizzle-kit`; ręcznie się ich nie edytuje.

---

_Koniec dokumentu. sync/services/nexus-one-sync — Fasada konta Chromium i serwer Sync — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
