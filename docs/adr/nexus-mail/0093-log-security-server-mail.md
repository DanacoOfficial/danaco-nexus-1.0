<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0093-log-security-server-mail.md -->
<!-- Responsibility:   Documents 0093-log-security-server-mail.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0093: Dziennik bezpieczeństwa serwera poczty

- Status: przyjęta
- Data: 2026-10-11
- Zmienia: ADR-0019 (zdarzenia `auth.*` w śladzie wiadomości)
- Dotyczy: `serwer/apps/control-plane/src/trace/`, migracja `0015_security_events`, `GET /v1/security-events`, `GET /v1/platform/security-events` (admin-api)

## Kontekst

Plan subskrybuje w webhooku zdarzenia `auth.failed`, `auth.too-many-attempts` i `security.*`, ale płaszczyzna sterowania zapisywała tylko rodziny doręczeniowe. Zlecenie (faza kont i faza bezpieczeństwa) wymaga
dziennika bezpieczeństwa; ADR-0019 opisywał `auth.*` w śladzie, czego kod nie robił.

## Rozważone warianty

| Kryterium | W tabeli śladu wiadomości | Osobna tabela z krótszym zakresem pól |
|---|---|---|
| Rozdzielenie dostępu (ślad dla pomocy technicznej, dziennik dla operatorów platformy) | nie | tak |
| Dane osobowe w polach | adresy kopert | nazwa konta, adres IP, protokół |
| Retencja | wspólna | wspólna (`TRACE_RETENTION_DAYS`) |

## Decyzja

Osobna tabela `security_events`. Zapisywane są zdarzenia `auth.failed`, `auth.too-many-attempts`, `auth.error` i `security.*`: czas, typ, adres zdalny, nazwa konta (małymi literami), protokół oraz liczby
(`total`, `attempt`, `elapsed`, `code`). Zdarzenia udanego logowania, hasła i treść nie są zapisywane. Odczyt: `GET /v1/security-events` (token usługi, zakres do okresu retencji, odczyt w audycie)
i `GET /v1/platform/security-events` w portalu (prawo `audit.read`, role platformy). Czyszczenie razem ze śladem zadaniem `purge-trace`.

## Konsekwencje

- Nazwy pól danych zdarzeń Stalwarta (`remoteIp`, `accountName`, `protocol`) nie zostały potwierdzone na żywym serwerze; brakujące pola zostają puste.
- Widok w interfejsie portalu należy do zakresu paneli.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
