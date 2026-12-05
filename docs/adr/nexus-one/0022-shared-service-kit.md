<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0022-shared-service-kit.md -->
<!-- Responsibility:   Documents 0022-shared-service-kit.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Wspólny pakiet usług (zastąpiony)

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
| **Tytuł** | Wspólny pakiet usług (zastąpiony) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona (2026-10-11): usługi w osobnych repozytoriach nie istnieją; pakiet `@nexus/service-kit` jest pakietem roboczym `sync/` |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Zachowuje pierwotną decyzję o współdzieleniu podstawy usług między repozytoriami i opisuje obecne użycie pakietu. |
| **Zakres** | warianty współdzielenia pakietu, pierwotna decyzja, stan obecny |
| **Poza zakresem** | warstwa serwerowa — [Warstwa serwerowa: NestJS, PostgreSQL, Valkey](0006-backend-nestjs-postgres-redis.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Warstwa serwerowa: NestJS, PostgreSQL, Valkey](0006-backend-nestjs-postgres-redis.md) · [Nexus Sync](../../architecture/nexus-one/sync-overview.md) |
| **Źródła normatywne** | `sync/packages/service-kit/` · `sync/apps/api/package.json` |
| **Zasada nadrzędna** | Jedna implementacja weryfikacji tokenów, błędów i konfiguracji żyje w pakiecie `sync/packages/service-kit`. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Pierwotna decyzja](#2-pierwotna-decyzja)
3. [Stan obecny](#3-stan-obecny)

---

## 1. Kontekst i problem

Pierwotny projekt zakładał trzy usługi w osobnych repozytoriach (konto, pliki, asystent). Wszystkie potrzebowały tej
samej podstawy: walidacji konfiguracji, błędów RFC 9457, logów `pino`, OpenTelemetry, weryfikacji tokenów JWT,
szyfrowania kopertowego, limitów, kontroli zdrowia i OpenAPI. Pakiet `@nexus/service-kit` powstał w
`sync/packages/service-kit`.

---

## 2. Pierwotna decyzja

| Kryterium | Kopia w każdym repozytorium | Publikacja w rejestrze npm | Zależność od źródła repozytorium obok i publikacja w wydaniach |
|---|---|---|---|
| Jedna implementacja bezpieczeństwa | nie, kopie się rozjeżdżają | tak | tak |
| Zmiana przekrojowa w jednym pull requeście | nie | nie | tak w obszarze roboczym |
| Powtarzalność budów wydań | tak | tak | tak |
| Zależność od sieci przy pracy lokalnej | brak | tak | brak |

Wybrano trzeci wariant: zależność od źródła z `dependenciesMeta.injected` i warunkiem eksportu `nexus-source`,
a framework (`@nestjs/*`, `fastify`, `zod`, `reflect-metadata`, `rxjs`) jako zależność typu peer, żeby w procesie była
jedna kopia NestJS (dwie kopie łamią wstrzykiwanie zależności).

---

## 3. Stan obecny

- Usługi plików i asystenta zostały wycofane, więc pakiet ma jednego odbiorcę: aplikację `sync/apps/api`, która zależy od
  niego jako od pakietu obszaru roboczego (`workspace:*`).
- Pakiet nie jest publikowany w rejestrze: wydania przechodzą przez lokalną kontrolę
  ([Wydania Nexus One przez lokalną kontrolę skryptów wydań](0074-releases-through-the-local-gate.md)).
- Infrastrukturę testową pakietu (`@nexus/service-kit/testing`) opisuje [Testy integracyjne na Testcontainers](0016-local-stack-without-containers.md).
- Zawartość: konfiguracja, błędy, logi, telemetria, weryfikacja JWT, szyfrowanie, limity, kontrola zdrowia, OpenAPI, plany.

---

*Koniec dokumentu. Wspólny pakiet usług (zastąpiony) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
