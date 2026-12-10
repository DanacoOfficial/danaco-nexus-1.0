<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/research/standards.md -->
<!-- Responsibility:   Documents standards.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Standardy i protokoły

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Standardy i protokoły |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Wylicza standardy, które realizuje Nexus Mail, wraz z miejscem realizacji. |
| **Zakres** | transport i dostęp do poczty, kalendarz i kontakty, uwierzytelnianie poczty, reguły, tożsamość i API, konfiguracja klientów |
| **Poza zakresem** | treść standardów — dokumenty RFC i specyfikacje |
| **Dokument nadrzędny** | [Badania](README.md) |
| **Dokumenty powiązane** | [Wymagania produktowe](../prd.md) · [Architektura](../architecture/README.md) · [Badania](README.md) |
| **Źródła normatywne** | RFC i specyfikacje wymienione w tabelach; kod w serwer/ i packages/nexus-mail-jmap-client |
| **Zasada nadrzędna** | Standard bez wpisu w kolumnie realizacji nie jest realizowany. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Transport i dostęp do poczty](#2-transport-i-dostęp-do-poczty)
3. [Kalendarz i kontakty](#3-kalendarz-i-kontakty)
4. [Uwierzytelnianie poczty i transport TLS](#4-uwierzytelnianie-poczty-i-transport-tls)
5. [Reguły i filtrowanie](#5-reguły-i-filtrowanie)
6. [Tożsamość i API](#6-tożsamość-i-api)
7. [Konfiguracja klientów zewnętrznych](#7-konfiguracja-klientów-zewnętrznych)

---

## 1. Przeznaczenie

Lista standardów, które Nexus Mail realizuje, z miejscem realizacji. Serwer: Stalwart 0.16.24 z planem
Nexusa (`packages/nexus-mail-stalwart-plan`); klienci: `packages/nexus-mail-jmap-client`.

---

## 2. Transport i dostęp do poczty

| Standard | Temat | Realizacja |
|---|---|---|
| RFC 5321 | SMTP | Stalwart, port 25 (MX) |
| RFC 6409, RFC 8314 | submission 587 (STARTTLS) i 465 (implicit TLS) | Stalwart; RFC 8314 — TLS domyślnie |
| RFC 3207, RFC 4954, RFC 3461, RFC 6152, RFC 6531 | STARTTLS, AUTH, DSN, 8BITMIME, SMTPUTF8 | Stalwart |
| RFC 4865 | FUTURERELEASE (opóźniona wysyłka) | cofnięcie i planowanie wysyłki (ADR-0004) |
| RFC 9051, RFC 3501 | IMAP4rev2 / rev1 | Stalwart, 993 |
| RFC 2177, RFC 7162, RFC 4314 | IDLE, CONDSTORE/QRESYNC, ACL | Stalwart |
| RFC 1939, RFC 2449 | POP3 | Stalwart, 995 |
| RFC 8620, RFC 8621 | JMAP core i Mail | klienci Nexus (ADR-0002) |
| RFC 8887 | JMAP przez WebSocket | push w kliencie (obok EventSource z RFC 8620) |
| RFC 9610 | JMAP Contacts | panel „Kontakty”, podpowiedzi adresów |
| JMAP Calendars (draft IETF), RFC 8984 / JSCalendar 2.0 | kalendarz, zadania | panele „Kalendarz”, „Zadania” |
| RFC 9661 | JMAP Sieve Scripts | edytor reguł webmaila |
| RFC 8030, RFC 8292 | Web Push, VAPID | `WebPushApi`, service worker |

---

## 3. Kalendarz i kontakty

| Standard | Temat | Realizacja |
|---|---|---|
| RFC 5545 | iCalendar (VEVENT, VTODO) | Stalwart; zadania jako VTODO dla CalDAV |
| RFC 5546, RFC 6047 | iTIP, iMIP (zaproszenia i odpowiedzi) | `sendSchedulingMessages`, RSVP w panelu kalendarza |
| RFC 4791, RFC 6638 | CalDAV, scheduling | Stalwart |
| RFC 6350, RFC 6352 | vCard 4, CardDAV | Stalwart |
| RFC 6764 | odkrywanie CalDAV/CardDAV (`.well-known`) | Caddy prowadzi do Stalwart |

---

## 4. Uwierzytelnianie poczty i transport TLS

| Standard | Temat | Realizacja |
|---|---|---|
| RFC 6376, RFC 8463 | DKIM (RSA-SHA256, Ed25519-SHA256) | dwa selektory na domenę, rotacja w płaszczyźnie sterowania |
| RFC 7208 | SPF | weryfikacja przy przyjęciu; rekord `v=spf1 mx -all` |
| RFC 7489 | DMARC z raportami zbiorczymi | weryfikacja, raporty do `dmarc@` |
| RFC 8617 | ARC | weryfikacja łańcucha (`SenderAuth.arcVerify`); pieczętowania nie ma (ADR-0033, dopisek o ARC) |
| RFC 8461 | MTA-STS | polityka pod `mta-sts.<domena>` |
| RFC 8460 | SMTP TLS Reporting | `tlsrpt@` |
| RFC 7672, RFC 6698 | DANE dla SMTP | przy resolverze z DNSSEC (Stalwart wyłącza DANE bez DNSSEC) |
| BIMI (draft), SVG Tiny PS | logo w skrzynkach odbiorców | `packages/brand` generuje SVG Tiny PS |
| Wymagania Google i Yahoo (2024) dla nadawców | SPF+DKIM+DMARC, one-click unsubscribe (RFC 8058), spam < 0,3% | plan serwera i rozgrzewanie adresu IP ([wdrożenie](../deployment.md)) |

---

## 5. Reguły i filtrowanie

| Standard | Temat | Realizacja |
|---|---|---|
| RFC 5228 | Sieve | reguły po stronie serwera (ADR-0003) |
| RFC 5230, RFC 5232, RFC 5229 | vacation, imap4flags, variables | odpowiedź automatyczna, flagi |
| RFC 5804 | ManageSieve | Stalwart, 4190 |

---

## 6. Tożsamość i API

| Standard | Temat | Realizacja |
|---|---|---|
| OpenID Connect Core 1.0, RFC 6749, RFC 7636 | OIDC, OAuth 2.0, PKCE | Nexus Home (ADR-0031) |
| RFC 8707 | wskaźniki zasobów (odbiorca tokenu) | odbiorca `nexus-mail` (token Home) i `nexus-mail` (token poczty płaszczyzny sterowania) |
| RFC 9068, RFC 7519 | tokeny dostępu JWT | weryfikacja przez JWKS Home w usługach; token poczty ES256 z JWKS płaszczyzny sterowania |
| OpenID Connect Back-Channel Logout 1.0 | unieważnianie sesji | odbiornik wylogowania z Home (ADR-0040) |
| WebAuthn Level 3, FIDO2, RFC 6238 (TOTP) | passkeys i MFA | zakres Nexus Home; Nexus Mail ich nie realizuje (ADR-0031) |
| RFC 9457 | Problem Details | błędy wszystkich API |
| OpenAPI 3.1 | kontrakty API | [API](../api.md) |

---

## 7. Konfiguracja klientów zewnętrznych

| Standard | Temat | Realizacja |
|---|---|---|
| RFC 6186 | rekordy SRV dla IMAP/POP3/submission | generator rekordów (`packages/nexus-mail-dns-zone`), kreator DNS |
| Autoconfig (Thunderbird), Autodiscover | automatyczna konfiguracja klientów | ADR-0035 (domeny klientów), ADR-0070 (konta zewnętrzne) |
| draft-koch-openpgp-webkey-service | Web Key Directory (metoda zaawansowana) | płaszczyzna sterowania, ADR-0078 |
| RFC 8058 | one-click unsubscribe | nagłówki list dystrybucyjnych |

---

*Koniec dokumentu. Standardy i protokoły — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
