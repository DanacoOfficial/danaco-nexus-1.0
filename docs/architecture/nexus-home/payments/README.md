<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/payments/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# platnosci

## Cel

Dokumentacja planów i płatności Nexus Home: katalog planów, ścieżka zakupu przez Stripe, zdarzenia Stripe, koniec płatnego planu, konfiguracja sprzedaży oraz księga kredytów. Plany i płatności są wyłącznie w Nexus Home, a plan dotyczy całego konta.

## Kto korzysta

Programiści Nexus Home i zespoły aplikacji platformy (Nexus, Nexus One, Nexus Mail), które odbierają plan konta w tokenach i pytaniach o dostęp; administrator konfigurujący Stripe.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `plans-and-payments.md` | plany, trasy, zdarzenia Stripe, brak opłaty i usunięcie konta, konfiguracja Stripe, plan w aplikacjach | zespół (git) | tak |
| `KREDYTY.md` | kredyty konta: przydziały, obciążenie, zasady księgi | zespół (git) | tak |

## Sprzątanie

Dokument nieaktualny poprawia się albo usuwa poleceniem `git rm` razem z wpisem w wykazie; szkiców i notatek roboczych tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
