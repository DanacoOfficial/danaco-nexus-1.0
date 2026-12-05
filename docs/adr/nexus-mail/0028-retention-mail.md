<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0028-retention-mail.md -->
<!-- Responsibility:   Documents 0028-retention-mail.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0028: Retencja poczty organizacji

Status: przyjęta, 2026-09-30

## Kontekst

Zlecenie (faza panelu administratora) wymaga polityk retencji w panelu administratora. Stalwart 0.16.24 nie ma retencji per
organizacja (jedynie automatyczne czyszczenie kosza per konto). Organizacje mają replikę w płaszczyźnie
sterowania (kolumna `retention_days`), tam też jest legal hold skrzynek.

## Decyzja

- Retencja (`retentionDays` 1..3650 albo brak) jest atrybutem organizacji w płaszczyźnie sterowania:
  `GET`/`PUT /v1/organizations/{id}/retention`, zmiana w audycie.
- Egzekwuje ją zadanie okresowe `POST /v1/organizations/maintenance/apply-retention` (wzorem
  `end-probations`), wywoływane raz na dobę przez harmonogram wdrożenia. Dla każdej skrzynki domen
  organizacji usuwa przez JMAP (`Email/query` z filtrem `before`, `Email/set destroy`, paczki
  `RETENTION_BATCH_SIZE`) wiadomości starsze niż N dni.
- Skrzynki z legal hold są pomijane; błąd jednej skrzynki nie zatrzymuje pozostałych. Logi zawierają
  tylko liczby i identyfikatory skrzynek.
- Portal zmienia retencję przez `admin-api` z uprawnieniami `policies.read`/`policies.write` (zakładka
  „Zasady”, obok zasad logowania, które należą do Nexus Home).

## Konsekwencje

- Usunięcie jest nieodwracalne, bo production nie ma kopii zapasowych (ADR-0034); legal hold ma pierwszeństwo.
- Harmonogram jest częścią wdrożenia (`infrastruktura/scripts/maintenance.sh`); bez niego ustawienie nie działa.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
