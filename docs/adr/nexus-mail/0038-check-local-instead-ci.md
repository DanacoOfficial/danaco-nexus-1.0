<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0038-check-local-instead-ci.md -->
<!-- Responsibility:   Documents 0038-check-local-instead-ci.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0038: Kontrola lokalna wydań zamiast CI

- Status: przyjęta (decyzja właściciela z 12.10.2026: bez GitHub Actions, wydania przez lokalną kontrolę skryptów wydań)
- Data: 2026-10-11
- Dotyczy: `infrastruktura/tools/nexus/release-checks/aplikacja.sh`, `infrastruktura/tools/nexus/release-checks/scenariusz_poczty.py`, `infrastruktura/Makefile`

## Kontekst

Repozytorium Nexus Mail nie ma zdalnego i nie ma uruchamianych workflowów GitHub; pliki workflowów usunięto. Dokumentacja nadal mówiła o CI, podpisach cosign
i ochronie gałęzi, których nie ma. Wydania prowadzą skrypty `repozytorium/wydania` z hakami projektu.

## Rozważone warianty

| Kryterium | CI zdalne | Kontrola lokalna w haku wydania | Brak kontroli |
|---|---|---|---|
| Dostępne bez zdalnego repozytorium | nie | tak | tak |
| Blokuje wydanie przy błędzie | tak | tak (`build.sh` przerywa) | nie |
| Wymaga infrastruktury poza hostem | tak | nie | nie |

## Decyzja

`aplikacja.sh` jest kontrolą: `test:cov` w `aplikacja`, `serwer` i `administracja` (próg 95% linii i gałęzi), `make -C infrastruktura check`, testy integracyjne
serwera na stosie lokalnym (pomija je `DANACO_NEXUS_1_MAIL_WITHOUT_INTEGRATION=1`), test dymny Compose na obrazach wersji (pomija go `DANACO_NEXUS_1_MAIL_WITHOUT_SMOKE_COMPOSE=1`)
i, po wypchnięciu do etapu, dym production `mail-scenario.py --dym` (porty, przekaźnik, klienci Home, obieg z kontem próbnym). Dokumentacja nie opisuje CI,
cosign ani ochrony gałęzi jako kodu.

## Konsekwencje

- Pominięcie testów integracyjnych lub dymu Compose jest świadomą decyzją operatora, widoczną w wywołaniu.
- Skanowanie bezpieczeństwa (Semgrep, Trivy, osv-scanner) nie jest częścią kontroli; wymaga osobnego uruchomienia (`docs/architecture/nexus/security/README.md`).
- Zmiana na CI zdalne wymaga zdalnego repozytorium i osobnej decyzji.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
