<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0083-data-and-strategy-tls-sending.md -->
<!-- Responsibility:   Documents 0083-data-and-strategy-tls-sending.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0083: Rekord DANE hosta poczty i strategia TLS przy wysyłce

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/domains/domains.service.ts` (`DANE_CERTIFICATE_PATH`), `serwer/packages/dns-zone/src/records.ts`, `serwer/packages/stalwart-plan` (`MtaTlsStrategy`)

## Kontekst

Zlecenie (faza serwera poczty) wymienia MTA-STS i DANE. Generator rekordów umiał wygenerować rekord TLSA, ale płaszczyzna sterowania nigdy nie dostawała certyfikatu, a serwer poczty nie
sprawdzał polityk odbiorcy przy wysyłce. DANE działa tylko w strefie podpisanej DNSSEC i przy resolverze walidującym.

## Rozważone warianty

| Kryterium | Bez DANE, tylko domyślne ustawienia Stalwarta | DANE zawsze wymagane (`required`) | DANE, MTA-STS i STARTTLS „opcjonalne” (sprawdzane, gdy odbiorca je publikuje) |
|---|---|---|---|
| Dostarczalność do domen bez DANE i MTA-STS | pełna | odrzuca większość odbiorców | pełna |
| Ochrona przed obniżeniem szyfrowania | domyślna | najsilniejsza | tam, gdzie odbiorca opublikował politykę |
| Zależność od DNSSEC strefy | nie | tak | tylko przy publikacji TLSA |

## Decyzja

1. Przy doręczaniu bezpośrednim plan tworzy strategię `nexus` (`startTls`, `dane`, `mtaSts` ustawione na `optional`, bez akceptowania nieważnych certyfikatów) i przypisuje ją w `MtaOutboundStrategy`;
   przy przekaźniku stosów testowych strategii nie ma.
2. Rekord TLSA `_25._tcp.<host>` (3 1 1, skrót klucza publicznego) powstaje dla domen systemowych, gdy ustawiono `DANE_CERTIFICATE_PATH`. Zmienna jest domyślnie pusta: pinowanie klucza
   przy odnawianiu certyfikatu, które zmienia klucz, zatrzymałoby doręczanie.
3. Dla „TLS 1.2 lub nowszy” plan nie ustawia wersji: schemat wydania zna tylko `tls12` i `tls13` (`NetworkListener.tlsDisableProtocols`), a serwer korzysta z biblioteki rustls bez obsługi starszych wersji (ADR-0111).

## Konsekwencje

- Publikacja TLSA wymaga DNSSEC strefy `danaco-nexus.pl` (zasób zewnętrzny, `docs/architecture/nexus/blokady.md`) i stałego klucza certyfikatu hosta.
- Nazwy i typy pól strategii (`startTls`, `dane`, `mtaSts`, `allowInvalidCerts`) potwierdzono na schemacie wydania 0.16.24 (ADR-0111); zachowanie przy wysyłce do odbiorców z DANE wymaga DNSSEC i żywej wymiany poczty.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
