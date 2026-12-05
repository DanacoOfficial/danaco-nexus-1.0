<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0003-rules-sieve.md -->
<!-- Responsibility:   Documents 0003-rules-sieve.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0003. Reguły poczty: Sieve wykonywany na serwerze

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Kontekst

Reguły, autoresponder i przekierowania mają działać niezależnie od tego, czy klient jest włączony.

## Rozważone warianty

| Kryterium | Sieve (RFC 5228) na serwerze | Reguły w kliencie | Własny silnik w NestJS (hook MTA) |
|---|---|---|---|
| Działa bez klienta | tak | nie | tak |
| Standard, przenośność | tak (ManageSieve, JMAP for Sieve) | nie | nie |
| Wydajność | w procesie serwera | — | dodatkowe wywołanie HTTP na wiadomość |

## Decyzja

Sieve z rozszerzeniami `fileinto`, `imap4flags`, `vacation`, `vacation-seconds`, `copy`, `body`,
`envelope`, `variables`, `date`, `relational`, `regex`, `editheader`, `mailbox`, `reject`.
UI edytuje reguły w modelu strukturalnym (`packages/domain/rules`), kompilator generuje skrypt
Sieve, parser odtwarza model z wygenerowanych skryptów; skrypt zapisywany przez `SieveScript/set`
(JMAP) i aktywowany `SieveScript/validate` + `onSuccessActivateScript`. Przekierowania: `redirect`.
Ochronę przed pętlami zapewniają wyłącznie limity interpretera serwera (`x:SieveUserInterpreter`: liczba przekierowań i wiadomości
wychodzących z jednego skryptu, w planie domyślnie po 3; zmienne `SIEVE_MAX_REDIRECTS` i `SIEVE_MAX_OUT_MESSAGES`). Wcześniej opisany nagłówek
`X-Nexus-Loop` z testem `header :contains` nie jest generowany przez kompilator reguł i nie obowiązuje. Nazwy pól interpretera
wymagają potwierdzenia na żywym serwerze (`plan.py sprawdz --schemat`).

## Konsekwencje

Ręcznie napisane skrypty Sieve (import z innego systemu) są zachowywane i edytowane jako tekst —
UI strukturalny obsługuje tylko skrypty wygenerowane przez siebie (znacznik w nagłówku skryptu).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
