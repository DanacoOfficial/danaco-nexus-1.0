<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0016-local-stack-without-containers.md -->
<!-- Responsibility:   Documents 0016-local-stack-without-containers.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Testy integracyjne na Testcontainers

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
| **Tytuł** | Testy integracyjne na Testcontainers |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29, uzupełniona tego samego dnia): zaplecze natywne wycofane |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Ustala, że testy integracyjne usług uruchamiają PostgreSQL i Valkey wyłącznie przez Testcontainers. |
| **Zakres** | sposób uruchamiania infrastruktury testowej, obrazy testowe |
| **Poza zakresem** | kontrola wydań — [Kontrola wydań](../../runbooks/nexus-one/check-releases.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Kontrola wydań](../../runbooks/nexus-one/check-releases.md) · [Nexus Sync](../../architecture/nexus-one/sync.md) |
| **Źródła normatywne** | `sync/packages/service-kit/src/testing/index.ts` |
| **Zasada nadrzędna** | Testy integracyjne używają prawdziwych usług w kontenerach, lokalnie i w kontroli wydań identycznie. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst i problem

Zlecenie wymagało testów integracyjnych na Testcontainers z prawdziwymi usługami, a nie atrapami. Pierwotnie host
wykonawczy nie miał silnika kontenerów, więc projekt przewidywał zaplecze natywne (PostgreSQL i Valkey uruchamiane
bez kontenerów) obok Testcontainers.

---

## 2. Decyzja

Docker zainstalowano na hoście 2026-09-29, więc zaplecze natywne nie jest implementowane. Testy integracyjne używają
wyłącznie Testcontainers z obrazami przypiętymi wersją, zdefiniowanymi w `sync/packages/service-kit/src/testing/index.ts`:

| Usługa | Obraz testowy |
|---|---|
| PostgreSQL | `postgres:18-alpine` |
| Valkey | `valkey/valkey:9-alpine` |

Jedna ścieżka uruchamiania infrastruktury eliminuje ryzyko rozjazdu między lokalnym uruchomieniem a kontrolą wydań.
Obraz Valkey stosu produkcyjnego opisuje [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md).

---

## 3. Konsekwencje

- Testy integracyjne działają na prawdziwych bazach i wymagają dostępu konta budującego do Dockera.
- Pakiet testów usług, które wymagały magazynu S3 (MinIO), nie istnieje, bo usługa plików została wycofana.

---

*Koniec dokumentu. Testy integracyjne na Testcontainers — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
