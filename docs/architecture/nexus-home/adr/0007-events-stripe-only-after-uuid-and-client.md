<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0007-events-stripe-only-after-uuid-and-client.md -->
<!-- Responsibility:   Documents 0007-events-stripe-only-after-uuid-and-client.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0007: Zdarzenia Stripe przypisywane wyłącznie po UUID konta i zapisanym kliencie

- Status: przyjęta w kodzie 11.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-11
- Dotyczy: `backend/nexus_home/payments/events.py`

## Kontekst

Konto Stripe jest wspólne z innymi produktami Danaco. Metadane i `client_reference_id` może wpisać każdy produkt, także cudzy adres e-mail albo UUID.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Konto wskazuje wyłącznie UUID z łącznikami istniejącego konta; adres e-mail nie wskazuje konta | adres łatwo podrobić |
| 2 | Konto z zapisanym klientem Stripe przyjmuje tylko jego zdarzenia; konto bez zapisanego klienta przyjmuje klienta ze zdarzenia (bywa doręczone przed zapisem klienta), o ile nie jest on zapisany przy innym koncie Home; zdarzenie bez klienta nie przypisuje się do żadnego konta | luka: cudzy UUID w metadanych zdarzenia innego klienta; kolejność doręczeń Stripe |
| 3 | Opłacona faktura subskrypcji bez rozpoznanego planu kończy się błędem (`PlanNieustalony`) i wraca przy ponowieniu, zamiast przydzielić plan bezpłatny | brak przydziału planu bezpłatnego za zapłaconą fakturę |

## Konsekwencje

- Zdarzenie bez rozpoznanego konta dostaje stan `pominiete`.
- Dawne subskrypcje z adresem e-mail w metadanych są rozpoznawane przez zapisanego klienta Stripe.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
