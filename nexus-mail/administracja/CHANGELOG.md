# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.
Wpisy generuje release-please z commitów Conventional Commits.

## Realizacja (przebieg decyzji o koncie w Nexus Home i poczcie bez limitów, 12.10.2026)

### Removed

- Trasy `GET/PUT /v1/organizations/{org}/limits` i `GET/PUT /v1/mailboxes/{id}/limits` oraz typ `SendingLimits`: poczta bez limitów wysyłania zależnych od planu (decyzja właściciela o poczcie bez limitów, ADR-0101).

## [Unreleased]

### Added

- Generator planu Stalwarta 0.16.24, klient API zarządzania, generator i weryfikator stref DNS.
- Lokalny stos deweloperski z bramką integracyjną fazy serwera poczty (doręczenie, DKIM, SPF/DMARC, EICAR, GTUBE,
  spójność IMAP/JMAP/POP3, brak open relay).
- Płaszczyzna sterowania: domeny z weryfikacją DNS, klucze DKIM (RSA-2048 + Ed25519) z rotacją,
  skrzynki, aliasy, listy dystrybucyjne, okres próbny nowych kont, karencja usuniętych adresów,
  legal hold, message trace z podpisanych webhooków, dziennik audytu, OpenAPI 3.1.
