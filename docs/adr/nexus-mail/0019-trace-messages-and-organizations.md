<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0019-trace-messages-and-organizations.md -->
<!-- Responsibility:   Documents 0019-trace-messages-and-organizations.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0019. Śledzenie wiadomości, organizacje i audyt bez funkcji Enterprise Stalwarta

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Kontekst

`x:Trace`, `x:TracingStore`, `x:Tenant`, `x:ArchivedItem` wymagają licencji SEL. Panel administratora
potrzebuje message trace, organizacji i legal hold.

## Rozważone warianty

| Kryterium | Webhooki Stalwarta prowadzi do baza płaszczyzny sterowania | Licencja SEL | Parsowanie logów |
|---|---|---|---|
| Koszt | praca własna | opłata roczna | kruche |
| Kontrola danych | pełna, retencja według polityki | w Stalwarcie | — |

## Decyzja

`x:WebHook` (podpis HMAC) wysyła zdarzenia `delivery.*`, `queue.*`, `smtp.*` (przyjęcie, odrzucenie,
DSN), `auth.failed`, `auth.too-many-attempts` i `security.*` (te trafiają do osobnego dziennika bezpieczeństwa, ADR-0093) do `control-plane` (`POST /internal/webhooks/stalwart`), który zapisuje zdarzenia
message trace (bez treści, tylko identyfikatory, adresy kopert haszowane dla logów, jawne dla panelu
z uprawnieniem `trace:read`) w PostgreSQL z retencją 30 dni. Organizacje: tabela `organizations`
w płaszczyźnie sterowania, domeny przypisane organizacji, role administratorów per organizacja
(RBAC). Legal hold: blokada `x:Account` przed usunięciem + wyłączenie `DataRetention/DataExpunge`
dla konta przez uprawnienia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
