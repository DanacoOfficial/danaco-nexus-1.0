<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0039-reports-dmarc-and-tls-rpt.md -->
<!-- Responsibility:   Documents 0039-reports-dmarc-and-tls-rpt.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0039: Raporty zbiorcze DMARC i TLS-RPT

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/reports`, `administracja/apps/admin-api` (trasy domen)

## Kontekst

Rekordy `_dmarc` i `_smtp._tls` kierują raporty zbiorcze na skrzynki `dmarc@` i `tlsrpt@` domeny systemowej. Bez ich czytania nie widać, czy podpisy i
uwierzytelnianie działają, co jest warunkiem rozgrzewania IP i przejścia MTA-STS na `enforce` (ADR-0035).

## Rozważone warianty

| Kryterium | Zewnętrzna usługa raportów | Ręczne czytanie skrzynek | Parser w płaszczyźnie sterowania |
|---|---|---|---|
| Dane opuszczają infrastrukturę | tak | nie | nie |
| Widok w portalu | zależny od dostawcy | brak | tak |
| Nowa zależność | tak (konto, koszt) | nie | własny kod |
| Bezpieczeństwo parsowania | poza kontrolą | poza kontrolą | kontrolowane (ścisły parser) |

## Decyzja

Zadanie `collect-reports` czyta przez JMAP skrzynki `dmarc@` i `tlsrpt@` domeny `REPORT_DOMAIN` (paczkami `REPORT_BATCH_SIZE`), rozpakowuje załączniki (gzip, ZIP, XML
z limitem `REPORT_MAX_ATTACHMENT_BYTES` także po rozpakowaniu), parsuje je własnym ścisłym parserem XML bez DOCTYPE i encji (RFC 7489 dla DMARC, RFC 8460 dla TLS-RPT),
zapisuje zestawienia w tabelach migracji `0006_reports` i oznacza wiadomość kluczem `$processed`. `purge-reports` usuwa sparsowane dane starsze niż
`REPORT_DATA_RETENTION_DAYS` (domyślnie 400) i wiadomości starsze niż `REPORT_MAIL_RETENTION_DAYS` (domyślnie 30). Trasy: `GET /v1/reports/dmarc` i `/tls`.

## Konsekwencje

- Raport nieparsowalny zostaje w skrzynce nieoznaczony i trafia do dziennika zadania; nie blokuje pozostałych.
- Wolumen raportów rośnie z liczbą domen klientów; limity paczek i załączników są konfiguracją.
- Autoryzacja raportów dla domen klientów wymaga rekordów `_report._dmarc` w strefie domeny systemowej (ADR-0035).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
