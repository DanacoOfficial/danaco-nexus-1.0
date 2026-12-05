<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0012-name-assistant.md -->
<!-- Responsibility:   Documents 0012-name-assistant.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0012. Nazwa asystenta — identyfikator techniczny `assistant`

| | |
|---|---|
| **Status** | zastąpiona przez ADR-0073 (11.10.2026): nazwa „Copilot” nie istnieje w Nexus Mail; asystent nazywa się „Nexus”, identyfikator `assistant` zostaje |
| **Data** | 2026-09-29 |

## Kontekst

„Copilot” jest znakiem towarowym Microsoft (Microsoft Copilot, GitHub Copilot) zarejestrowanym
między innymi w klasach 9 i 42 (oprogramowanie, SaaS). Użycie w nazwie produktu pocztowego — tej samej
kategorii co Outlook — niesie ryzyko sprzeciwu i konieczności zmiany nazwy.

## Rozważone warianty

| Kryterium | „Nexus Mail Copilot” w kodzie i UI | Identyfikator `assistant` w kodzie, nazwa marketingowa w jednym miejscu |
|---|---|---|
| Koszt zmiany nazwy | refaktoryzacja, migracje, API | zmiana jednego klucza i18n i dokumentów |

## Decyzja

W kodzie, API, nazwach pakietów, tabelach i zdarzeniach: `assistant`. Nazwa wyświetlana pochodzi
wyłącznie z klucza i18n `assistant`.

Decyzja właściciela z 11.10.2026 (ADR-0073) zamyka sprawę nazwy: w Nexus Mail nie ma nazwy „Copilot” ani „Nexus Mail
Copilot”; klucz i18n `assistant` ma wartość „Nexus” (po polsku i angielsku), a asystentem Nexus Mail jest po prostu Nexus.
Badanie zdolności rejestrowej znaku „Copilot” przed startem publicznym przestaje być potrzebne.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
