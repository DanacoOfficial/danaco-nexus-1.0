<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/changelog/nexus-mail-assistant.md -->
<!-- Responsibility:   Documents nexus-mail-assistant.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.
Wpisy generuje release-please z commitów Conventional Commits.

## Realizacja (runda 6b, 12.10.2026)

### Changed

- Zadania poczty zapisują się w Nexusie jak zwykłe rozmowy konta: bez `incognito` i bez kasowania po odpowiedzi (ADR-0112).

## [Unreleased]

### Added

- Generator planu Stalwarta 0.16.24, klient API zarządzania, generator i weryfikator stref DNS.
- Lokalny stos deweloperski z bramką integracyjną fazy serwera poczty (doręczenie, DKIM, SPF/DMARC, EICAR, GTUBE,
  spójność IMAP/JMAP/POP3, brak open relay).
- Płaszczyzna sterowania: domeny z weryfikacją DNS, klucze DKIM (RSA-2048 + Ed25519) z rotacją,
  skrzynki, aliasy, listy dystrybucyjne, okres próbny nowych kont, karencja usuniętych adresów,
  legal hold, message trace z podpisanych webhooków, dziennik audytu, OpenAPI 3.1.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
