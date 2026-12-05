<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/changelog/nexus-mail-server.md -->
<!-- Responsibility:   Documents nexus-mail-server.md. -->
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

### Changed

- Usunięcie konta Home przy blokadzie prawnej: zostaje tylko skrzynka pod blokadą (odpowiedź 409, Home powtarza zdarzenie), reszta konta jest usunięta od razu; `sync-accounts` usuwa ją po zdjęciu blokady (ADR-0110).
- `@swc/core` 1.16.18 w `serwer`, `asystent` i `administracja` oraz `SWC_NATIVE_BINDING_CACHE_SKIP_SECURITY_CHECK` w `env.sh`: testy jednostkowe mogą się uruchomić w środowisku konta.

### Added

- `sync-accounts` zwalnia rezerwacje adresów po upływie karencji.
- ADR-0111: plan serwera poczty i klient zarządzania sprawdzone ze schematem Stalwarta 0.16.24.

## Realizacja (runda druga, 12.10.2026)

### Added

- Trasa `POST /v1/service/accounts/{sub}/mailbox` (skrzynka osobista zakładana przez Nexus Home, idempotentna) i odbiornik `POST /wewnetrzne/zdarzenia-konta` (`konto_usuniete`, `dane_ponad_plan_do_usuniecia`) (ADR-0100, ADR-0102, ADR-0103).
- Natychmiastowe usunięcie danych konta: skrzynki, kolejka, konta zewnętrzne, klucze WKD, urządzenia push, wpisy audytu, śladu i dziennika bezpieczeństwa; ten sam kod w zadaniu `sync-accounts`.
- Migracja `0016_remove_plan_limits`.

### Removed

- Limity wysyłki i okres próbny nowych kont: moduł `limits/`, tabela `sending_limits`, kolumna `probation_until`, zasady `MtaInboundThrottle`, zadania `end-probations` i `apply-limits`, trasy `…/limits` w `admin-api`; domyślny przydział miejsca 0 (ADR-0101).
- Samoobsługowe zakładanie skrzynki osobistej, sprawdzanie dostępności osoby i captcha (`POST /v1/me/mailboxes`, `GET /v1/me/mailboxes/availability`, `GET /v1/me/captcha`; ADR-0104, ADR-0094 zastąpiona).

## Realizacja (A2, część funkcjonalna, 11.10.2026)

### Added

- Zgoda na strony rezerwacji i token poczty dla webmaila bez sesji właściciela (ADR-0076, migracja `0013`).
- Pośrednik obrazów zdalnych i kalendarzy publikowanych dla klientów natywnych (ADR-0077).
- Katalog kluczy OpenPGP (Web Key Directory), rekord DNS `openpgpkey` i zgoda certyfikatu bramy (ADR-0078, migracja `0014`).
- Trasa aktualizacji aplikacji desktop z manifestu `latest.json` (ADR-0079).
- Test integracyjny odrzucenia nieznanego adresata w transakcji SMTP.

## Realizacja (A2, część bezpieczeństwa, 11.10.2026)

### Added

- Limity 429 z `Retry-After`, prawdziwy adres klienta za bramą (ADR-0081); `Email.encryptAtRest` jako opcja osoby (ADR-0082); rekord DANE i strategia TLS wysyłki (ADR-0083).
- Dziennik bezpieczeństwa serwera poczty (ADR-0093, migracja `0015`); weryfikacja Turnstile przy zakładaniu skrzynki (ADR-0094).

### Security

- Podniesione zależności (js-yaml, source-map-js) przez `overrides`; obrazy przypięte do skrótu (ADR-0092).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
