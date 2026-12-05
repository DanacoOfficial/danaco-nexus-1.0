<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0004-opozniona-dispatch.md -->
<!-- Responsibility:   Documents 0004-opozniona-dispatch.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0004. Opóźniona wysyłka i cofnięcie wysłania w kolejce serwera

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Kontekst

„Cofnij wysłanie” i „wyślij później” muszą działać, gdy klient zostanie zamknięty zaraz po kliknięciu.

## Rozważone warianty

| Kryterium | JMAP EmailSubmission `sendAt` + FUTURERELEASE (RFC 4865) | Opóźnienie w kliencie | Kolejka w NestJS |
|---|---|---|---|
| Przetrwa zamknięcie klienta | tak | nie | tak |
| Cofnięcie | `EmailSubmission/set` `undoStatus: canceled` | lokalne | własne API |
| Zgodność z serwerem | natywnie (`x:MtaExtensions.futureRelease`) | — | dubluje kolejkę MTA |

## Decyzja

Wysyłka zawsze przez `EmailSubmission/set` z `envelope.mailFrom.parameters.HOLDFOR` (sekundy)
dla cofnięcia (domyślnie 10 s, konfigurowalne 5–30 s) albo `HOLDUNTIL` dla wysyłki planowanej.
Cofnięcie = `undoStatus: "canceled"` i przywrócenie wiadomości do Szkiców. Maksymalny horyzont
`futureRelease` na serwerze: 30 dni.

## Konsekwencje

Test integracyjny fazy webmaila: wiadomość z `HOLDFOR=30` nie dociera przed czasem, anulowanie usuwa ją z kolejki.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
