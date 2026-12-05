<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/changelog/nexus-mail-infrastructure.md -->
<!-- Responsibility:   Documents nexus-mail-infrastructure.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.
Wpisy generuje release-please z commitów Conventional Commits.

## [Unreleased]

### Added

- Generator planu Stalwarta 0.16.24, klient API zarządzania, generator i weryfikator stref DNS.
- Lokalny stos deweloperski z bramką integracyjną fazy serwera poczty (doręczenie, DKIM, SPF/DMARC, EICAR, GTUBE,
  spójność IMAP/JMAP/POP3, brak open relay).
- Płaszczyzna sterowania: domeny z weryfikacją DNS, klucze DKIM (RSA-2048 + Ed25519) z rotacją,
  skrzynki, aliasy, listy dystrybucyjne, okres próbny nowych kont, karencja usuniętych adresów,
  legal hold, message trace z podpisanych webhooków, dziennik audytu, OpenAPI 3.1.

## Realizacja (runda 6, 12.10.2026)

### Added

- `NEXUS_API_URL` w `produkcja.env` i `przedsionek.env`: usługa asystenta startuje z etapem, a test dymny sprawdza jej `/health`.
- Tabela tras bramy etapu w README stosu; opis przyczyny porażki dodatku SWC i kolejności jednego przebiegu testów (instalacja od zera).

## Realizacja (runda druga, 12.10.2026)

### Added

- Sekrety `home_service_token` i `home_event_secret` (trasa skrzynki i zdarzenia konta Nexus Home, ADR-0100 i ADR-0102) oraz zmienna `PERSONAL_MAIL_DOMAIN` w stosie.

### Removed

- Nakładka `compose.captcha.yaml` i sekret `turnstile_secret_key` (captcha jest w Nexus Home, ADR-0094 zastąpiona).
- Zadania `end-probations` i `apply-limits` w `maintenance.sh` oraz zmienna `NEW_ACCOUNT_LIST`: poczta bez limitów zależnych od planu (decyzja właściciela o poczcie bez limitów, ADR-0101).

## Realizacja (A2, część funkcjonalna, 11.10.2026)

### Added

- Sekret `booking_service_token`, katalog `data/desktop-releases` i trasy bramy dla pośrednika, kluczy WKD i aktualizacji desktopu.

### Removed

- Narzędzie zrzutu i odtworzenia (`backup/`) oraz krok odtworzenia w teście dymnym: produkcja nie ma kopii zapasowych (ADR-0034).

## Realizacja (A2, część bezpieczeństwa, 11.10.2026)

### Added

- Hasło Valkey z pliku sekretu i adresy `*_valkey_url` (ADR-0092), nakładka `compose.captcha.yaml`, `TRUSTED_PROXY_HOPS` i `TRUST_FORWARDED_HEADERS` w stosie.
- Skany gitleaks, osv-scanner i trivy w bramce wydań za przełącznikiem `NEXUS_MAIL_BEZ_SKANOW` (ADR-0095).

### Security

- Obrazy w `Dockerfile` i plikach Compose przypięte do skrótu (ADR-0092).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
