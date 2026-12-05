<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Dokumentacja infrastruktury

## Cel

Wskazuje dokumenty o wdrożeniu i eksploatacji Nexus Mail, które leżą w katalogu `dokumentacja` repozytorium. Polecenia infrastruktury opisuje [README infrastruktury](../README.md).

## Kto korzysta

Zespół Nexus Mail (programiści i agenci), administrator hosta oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis i odesłania do dokumentów | zespół (git) | tak |

Odesłania:

| Temat | Dokument |
|---|---|
| Wdrożenie od zera, DNS, rDNS, rozgrzewanie adresu IP | [Wdrożenie](../../../docs/architecture/nexus-mail/deployment.md) |
| Runbook operacyjny | [Runbook operacyjny](../../../docs/architecture/nexus-mail/operations.md) |
| Powrót wersji i skutki braku kopii | [Powrót wersji i skutki braku kopii](../../../docs/architecture/nexus-mail/dr.md) |
| Decyzja o wdrożeniu | [ADR-0026](../../../docs/adr/nexus-mail/0026-wdrozenie-compose.md) |
| Start stosu do zdrowia | [Start stosu](../../../docs/architecture/nexus-mail/wydajnosc/start-stosu.md), `scripts/smoke.sh` |
| Pomiary wydajności | [Raport wydajności](../../../docs/architecture/nexus-mail/wydajnosc/README.md), `perf/` |

## Sprzątanie

Dokument nieaktualny poprawia się albo usuwa (`git rm`) razem z wpisem w wykazie; szkiców i notatek roboczych tu się nie zostawia.
