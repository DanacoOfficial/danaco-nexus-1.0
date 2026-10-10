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
(JMAP) i aktywowany `SieveScript/validate` + `onSuccessActivateScript`. Przekierowania: `redirect`
z nagłówkiem `X-Nexus-Loop` i testem `header :contains` przeciw pętlom; limit przekierowań
w `x:SieveUserInterpreter`.

## Konsekwencje

Ręcznie napisane skrypty Sieve (import z innego systemu) są zachowywane i edytowane jako tekst —
UI strukturalny obsługuje tylko skrypty wygenerowane przez siebie (znacznik w nagłówku skryptu).
