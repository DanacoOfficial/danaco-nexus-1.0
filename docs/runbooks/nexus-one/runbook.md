<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/nexus-one/runbook.md -->
<!-- Responsibility:   Documents runbook.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Runbook usług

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
| **Tytuł** | Runbook usług |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | administrator usług · dyżurny |
| **Przeznaczenie** | Zbiera polecenia operacyjne, kontrolę zdrowia, typowe zdarzenia, zasady kopii zapasowych i rotacji kluczy usług Nexus One na serwerze produkcyjnym. |
| **Zakres** | polecenia wydań i stanu stosów, kontrola zdrowia, typowe zdarzenia, brak kopii zapasowych, rotacja kluczy, serwer brzegowy Caddy |
| **Poza zakresem** | układ stosu — [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md); testy na żywo — [E2E Nexus One](../../../tests/e2e/nexus-one/README.md) |
| **Dokument nadrzędny** | [Infrastruktura Nexus One](../../../tools/nexus-one-stack/README.md) |
| **Dokumenty powiązane** | [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) · [Wdrożenie usług](deployment.md) · [E2E Nexus One](../../../tests/e2e/nexus-one/README.md) · [Natychmiastowe usunięcie konta Nexus One](../../adr/nexus-one/0070-immediate-account-erasure.md) |
| **Źródła normatywne** | `infrastruktura/deploy/stos/` · `tools/nexus-one-stack/scripts/publish-packages.sh` · `tests/e2e/nexus-one/nexus-staging-smoke.py` |
| **Zasada nadrzędna** | Nexus One nie wprowadza własnych kopii zapasowych ani celów odtwarzania; kopia profilu użytkownika jest funkcją produktu, a nie kopią operacyjną. |

---

## Spis treści

1. [Polecenia (od 2026-10-01)](#1-polecenia-od-2026-10-01)
2. [Kontrola zdrowia](#2-kontrola-zdrowia)
3. [Typowe zdarzenia](#3-typowe-zdarzenia)
4. [Brak kopii zapasowych](#4-brak-kopii-zapasowych)
5. [Rotacja kluczy](#5-rotacja-kluczy)
6. [Serwer brzegowy Caddy](#6-serwer-brzegowy-caddy)

---

## 1. Polecenia (od 2026-10-01)

Wydania jak w całym Nexus 1.0 (`repozytorium/wydania`, konfiguracja `nexus-one.conf`); opis wersji i etapów: [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md).

| Zadanie | Polecenie |
|---|---|
| nowa wersja (kontrola, obrazy) | `deploy/server-release/build.sh nexus-one` |
| staging, potem production | `sudo deploy/server-release/promote.sh nexus-one staging`, po teście `… production` |
| cofnięcie production | `sudo deploy/server-release/rollback.sh nexus-one [N]` |
| co gdzie stoi | `deploy/server-release/versions.sh nexus-one` |
| stan stosów | `systemctl status danaco-nexus-one@production danaco-nexus-one@staging` |
| logi usługi | `docker logs nexus-one-<staging|production>-<usługa>-1` (`account-api`, `account-sync`, `update-server`) |
| zdrowie z zewnątrz | `curl https://api.danaco-nexus.pl/nexus-one2/update/healthz` (200) |
| lista zagrożeń | `systemctl list-timers 'danaco-nexus-one-threats@*'` (codziennie o 03:20), ręcznie `sudo systemctl start danaco-nexus-one-threats@<etap>` |
| pakiety Linux | `deploy/publish-packages.sh` (apt i dnf w `dist/repo`) |
| przeładowanie katalogu wydań | `docker kill -s HUP nexus-one-<staging|production>-update-server-1` |
| test na żywo | `python3 e2e/nexus-staging-smoke.py` (staging; test dymny wersji robi to sam) |

Usunięcie konta w Nexus Home czyści konto Nexus One (`POST /wewnetrzne/konta/<sub>/usun` z sekretem, [Natychmiastowe usunięcie konta Nexus One](../../adr/nexus-one/0070-immediate-account-erasure.md)).
Klucze (CUP 2, OpenPGP) i sekrety etapów leżą w `$DANACO_NEXUS_1_SECRETS_DIR/nexus-one/`.

---

## 2. Kontrola zdrowia

`GET /health/live` i `/health/ready` na fasadzie konta i Sync, `GET /healthz` na serwerze aktualizacji. Migracje schematu kończą się przed startem API (usługa jednorazowa stosu). Dawny lokalny stos (`compose/`, portale)
usunięto 2026-10-11; testy na żywo opisuje [E2E Nexus One](../../../tests/e2e/nexus-one/README.md).

---

## 3. Typowe zdarzenia

| Objaw | Sprawdzenie | Działanie |
|---|---|---|
| API zwraca 503 na `/health/ready` | `docker logs nexus-one-<staging|production>-<usługa>-1`; stan `postgres` i `valkey` | przywrócić zależność; API wraca samo |
| Przeglądarki nie synchronizują | logi `account-sync` (błędy `NOT_MY_BIRTHDAY`, 401) | przy 401 sprawdzić klucze podpisu tokenów Home i zegar hosta |
| Klienci nie dostają aktualizacji | `update-server` `/healthz`, katalog `RELEASES_FILE` | sprawdzić wpis wydania i wersję klucza CUP (`CUP_KEYS`) |
| Filtr rodzinny nie działa u dziecka | odpowiedź `GET /api/nexus-one/rules-profile` dla konta dziecka (Nexus); plik `Nexus Profile Policy.json` w profilu | filtr to zasady Chromium `URLBlocklist` i `URLAllowlist`; stare API `/v1/me/family/*` w Sync odpowiada 410 |

---

## 4. Brak kopii zapasowych

Nexus One nie wprowadza własnych kopii zapasowych, testów odtwarzania ani celów RPO i RTO (decyzja właściciela). Kopia profilu użytkownika w panelu plików to funkcja produktu, a nie kopia operacyjna
([Kopia profilu: stan i warianty](../../adr/nexus-one/0055-profile-backup-options.md)). Sekrety (klucze CUP, klucz szyfrowania kluczy) leżą w magazynie sekretów, nigdy w repozytorium.

---

## 5. Rotacja kluczy

- Klucze podpisu tokenów Home prowadzi Nexus Home ([Konta wyłącznie w Nexus Home](../../adr/nexus-one/0051-accounts-only-in-nexus-home.md)).
- Klucz CUP: nowa wersja w `CUP_KEYS` na serwerze, potem wydanie przeglądarki z nową wersją klucza; stara wersja zostaje, dopóki klienci jej używają.

---

## 6. Serwer brzegowy Caddy

TLS i nagłówki zapewnia Caddy Nexusa ([Decyzje właściciela z 30.09.2026](../../adr/nexus-one/0040-owner-decisions.md)); Nexus One nie ma własnego proxy.

---

*Koniec dokumentu. Runbook usług — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
