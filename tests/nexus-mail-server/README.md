<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/nexus-mail-server/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Testy serwera

## Cel

Testy integracyjne serwera poczty na stosie lokalnym (`../../tools/nexus-mail-server/dev-stack.sh up`, `pnpm test:integration`, `../../tools/nexus-mail-server/dev-stack.sh down`). Środowisko uruchomienia na serwerze produkcyjnym
(przyczyna dawnej porażki dodatku SWC i kolejność przebiegu): [Instalacja od zera](../../docs/architecture/nexus-mail/installation-from-zero.md), rozdział „Testy serwera, asystenta i administracji na serwerze produkcyjnym”.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `integration/` | testy integracyjne płaszczyzny sterowania i serwera | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
