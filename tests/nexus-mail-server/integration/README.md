<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/nexus-mail-server/integration/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Testy integracyjne serwera

## Cel

Testy serwera poczty i płaszczyzny sterowania na działającym Stalwarcie (stos `tools/nexus-mail-server/dev-stack.sh`): doręczenie, DKIM, SPF i DMARC, antywirus, protokoły, katalog OIDC, kwarantanna, retencja, skrzynki współdzielone, kolejka.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail (`pnpm test:integration`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `*.test.ts` | scenariusze: `control-plane`, `dav`, `delivery-failure`, `external-imap`, `mail-server`, `oidc-directory`, `quarantine`, `queue`, `retention`, `shared-mailbox`, `sieve-loop` | zespół (git) | tak |
| `support/` | wspólne funkcje testów | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
