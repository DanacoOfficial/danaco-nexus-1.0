<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0035-mta-sts-and-autoconfiguration-domains-clients.md -->
<!-- Responsibility:   Documents 0035-mta-sts-and-autoconfiguration-domains-clients.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0035: MTA-STS i autokonfiguracja klientów dla domen klientów

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/discovery`, `serwer/packages/dns-zone`, `infrastruktura/compose/caddy/Caddyfile`, `infrastruktura/deploy/stos/caddy-domeny-klientow.caddy`

## Kontekst

Domena klienta hostowana w Nexus Mail potrzebuje polityki MTA-STS (`https://mta-sts.<domena>/.well-known/mta-sts.txt`) oraz dokumentów autokonfiguracji
klientów poczty (`autoconfig.<domena>/mail/config-v1.1.xml`, `autodiscover.<domena>/autodiscover/autodiscover.xml`). Dotąd generowano tylko
rekordy DNS, a dokumenty nie miały skąd być serwowane.

## Rozważone warianty

| Kryterium | Plik statyczny na domenę | Osobny serwer HTTP | Płaszczyzna sterowania serwuje według `Host`, serwer Caddy wydaje certyfikaty na żądanie |
|---|---|---|---|
| Nowa usługa do utrzymania | nie | tak | nie |
| Dodanie domeny bez zmiany konfiguracji serwera Caddy | nie | nie | tak |
| Certyfikat dla `mta-sts.<domena>` | ręczny | ręczny | automatyczny po potwierdzeniu przez płaszczyznę sterowania |
| Ryzyko certyfikatów dla cudzych nazw | brak | brak | ograniczone endpointem `ask` |

## Decyzja

Klient dodaje CNAME-y `mta-sts`, `autoconfig` i `autodiscover` na host usługi. Płaszczyzna sterowania zwraca politykę i konfigurację według nagłówka
`Host` (trasy `/.well-known/mta-sts.txt`, `/mail/config-v1.1.xml`, `/autodiscover/autodiscover.xml`) dla domen zweryfikowanych. Caddy używa
`on_demand_tls` z `ask` na `/internal/tls-ask`, który potwierdza wyłącznie te trzy przedrostki zweryfikowanej domeny. Tryb polityki wynika z `MTA_STS_MODE`
(domyślnie `testing`; identyfikator `${tryb}v1`); przejście na `enforce` jest decyzją operatora po tygodniach raportów TLS-RPT. POP3S jest oferowane,
gdy `OFFER_POP3` jest włączone. Generowanie rekordów `openpgpkey` usunięto: nie było dokumentu, który by je obsługiwał.

## Konsekwencje

- Produkcyjny serwer Caddy dostaje fragment `caddy-domeny-klientow.caddy` i globalną dyrektywę `on_demand_tls`; wdrożenie dopiero po uruchomieniu stosu produkcyjnego.
- Rekordy autoryzacji raportów DMARC dla domen klientów (`<domena>._report._dmarc`) są osobnym wpisem w strefie domeny systemowej (`GET /v1/domains/report-authorizations`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
