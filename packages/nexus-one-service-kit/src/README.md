<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-one-service-kit/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/packages/nexus-one-service-kit/src — Kod biblioteki usług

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

Moduły wspólne usług; punkt wejścia `index.ts` eksportuje całość.

## Kto korzysta

Aplikacja `services/nexus-one-sync`.

## Wykaz

| Plik/katalog                           | Rola                                                                                | Kto tworzy | Trwały |
| -------------------------------------- | ----------------------------------------------------------------------------------- | ---------- | ------ |
| `README.md`                            | ten wykaz                                                                           | człowiek   | tak    |
| `index.ts`                             | eksport biblioteki                                                                  | człowiek   | tak    |
| `auth.ts`                              | podmiot uwierzytelniony (`Principal`): plan, limity, tokeny usług                   | człowiek   | tak    |
| `config.ts`                            | walidacja zmiennych środowiskowych                                                  | człowiek   | tak    |
| `crypto.ts`                            | szyfrowanie kopertowe AES-256-GCM z danymi uwierzytelnianymi powiązanymi z wierszem | człowiek   | tak    |
| `errors.ts`                            | typy błędów                                                                         | człowiek   | tak    |
| `problem-filter.ts`                    | serializacja błędów do `application/problem+json` (RFC 9457)                        | człowiek   | tak    |
| `health.ts`                            | kontrole `/health/live` i `/health/ready`                                           | człowiek   | tak    |
| `http.ts`                              | pomocnicze elementy HTTP                                                            | człowiek   | tak    |
| `logger.ts`                            | logi pino                                                                           | człowiek   | tak    |
| `openapi.ts`                           | budowa dokumentu OpenAPI                                                            | człowiek   | tak    |
| `plans.ts`                             | plany Nexus Home i limity Sync (`PLAN_LIMITS`)                                      | człowiek   | tak    |
| `rate-limit.ts`, `rate-limit-guard.ts` | ograniczanie żądań w Valkey i strażnik                                              | człowiek   | tak    |
| `telemetry.ts`                         | OpenTelemetry                                                                       | człowiek   | tak    |
| `validation.ts`                        | walidacja wejścia schematami zod                                                    | człowiek   | tak    |
| `testing/`                             | uruchamianie infrastruktury testowej (PostgreSQL i Valkey)                          | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. sync/packages/nexus-one-service-kit/src — Kod biblioteki usług — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
