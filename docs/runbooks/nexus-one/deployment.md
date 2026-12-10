<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/nexus-one/deployment.md -->
<!-- Responsibility:   Documents deployment.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Wdrożenie usług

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
| **Tytuł** | Wdrożenie usług |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | administrator usług · wydawca przeglądarki |
| **Przeznaczenie** | Opisuje wymagania wdrożenia usług Nexus One (fasada konta, Sync, serwer aktualizacji), monitoring i aktualizację wersji. |
| **Zakres** | wymagania, monitoring, aktualizacja i wycofanie wersji |
| **Poza zakresem** | polecenia i układ stosu — [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md); zdarzenia operacyjne — [Runbook usług](runbook.md) |
| **Dokument nadrzędny** | [Infrastruktura Nexus One](../../../tools/nexus-one-stack/README.md) |
| **Dokumenty powiązane** | [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) · [Runbook usług](runbook.md) · [Kontrola wydań](check-releases.md) · [Usługi na stagingu i production Danaco Nexus oraz jedno logowanie](../../adr/nexus-one/0046-nexus-one2-staging-services.md) |
| **Źródła normatywne** | `tools/nexus-one-stack/compose.yaml` · `tools/nexus-one-stack/monitoring/alerts.yaml` · `tools/nexus-one-stack/monitoring/otel-collector.yaml` |
| **Zasada nadrzędna** | Wdrażane są tylko usługi przeglądarki, po jednym stosie na etap, przez systemd i Docker Compose za serwerem Caddy Nexusa. |

---

## Spis treści

1. [Zakres wdrożenia](#1-zakres-wdrożenia)
2. [Wymagania](#2-wymagania)
3. [Monitoring](#3-monitoring)
4. [Aktualizacja i wycofanie wersji](#4-aktualizacja-i-wycofanie-wersji)

---

## 1. Zakres wdrożenia

Konto, asystent i pliki to usługi Danaco Nexus ([Nexus One jako część pakietu połączonych aplikacji Nexus](../../adr/nexus-one/0043-connected-nexus-suite.md)). Wdrażane są tylko usługi przeglądarki:
fasada konta Chromium (Gaia) z wymianą tokenu Nexus Home, serwer Sync i serwer aktualizacji (lista zagrożeń, pliki wydań Windows i Androida, repozytoria apt i dnf niepubliczne do wydania Linuksa: [Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](../../adr/nexus-one/0078-package-repository-not-public.md)), na serwerze produkcyjnym przez systemd i `docker compose`, po jednym stosie na etap
(przedsionek, produkcja), za serwerem Caddy Nexusa. Opis i polecenia: [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md). Dawne warianty (`compose/`, `nginx/`, `helm/`, `terraform/`, usługi plików i asystenta) usunięto
2026-10-11; historia zostaje w git. Nexus One nie ma Helm ani Terraform ([Decyzje właściciela z 30.09.2026](../../adr/nexus-one/0040-owner-decisions.md)).

---

## 2. Wymagania

- Obrazy `account-api` i `account-sync` (ten sam obraz `nexus-account-api`) oraz `update-server` budowane przez `danaco-release build one` (`deploy/steps/build-one`).
- PostgreSQL i Valkey ze stosu etapu (`../../../tools/nexus-one-stack/compose.yaml`).
- Sekrety w `$DANACO_NEXUS_1_SECRETS_DIR/nexus-one/`; każda usługa waliduje środowisko schematem przy starcie i nie wstaje przy brakach.
- Wymagania hosta wymagające roota: `scripts/host-prereqs.sh` (tylko na polecenie właściciela).

---

## 3. Monitoring

`monitoring/otel-collector.yaml` (ślady i metryki OTLP z usług) i `monitoring/alerts.yaml` (reguły Prometheus: `NexusServiceDown`, `NexusHighErrorRate`, `NexusSlowRequests`, `NexusAuthFailuresSpike`).
Reguły nie są wdrożone do żadnego etapu: wdrożenie, sondy adresów i alarmy prowadzi platforma (`danaco-sondy`, `danaco-powiadom`; alarmy awarii trafiają na adres `support@danaco-nexus.pl`); stos ma kontrolę zdrowia kontenerów
w `postgres`, `valkey`, `account-api`, `account-sync` i serwerze aktualizacji. Cel dostępności 99,9% z [Wymagania produktu](../../architecture/nexus-one/architecture/prd.md) nie jest mierzony. Logi JSON (`pino`) idą na standardowe wyjście.

---

## 4. Aktualizacja i wycofanie wersji

1. `sudo danaco-release build one`, potem `sudo danaco-release preview one` (staging z testem działania) i po teście dymnym `sudo danaco-release promote one`.
2. Wycofanie: `sudo danaco-release rollback one` (production wraca do poprzedniego wydania); migracje schematu nie są cofane automatycznie, więc wydanie z migracją niszczącą wymaga osobnej decyzji właściciela, bo kopii zapasowych nie ma
   (sekcja „Brak kopii zapasowych” w [Runbook usług](runbook.md)).

---

*Koniec dokumentu. Wdrożenie usług — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
