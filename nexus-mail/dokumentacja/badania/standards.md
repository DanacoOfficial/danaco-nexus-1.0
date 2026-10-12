# Standardy i protokoły

Lista standardów, które Nexus Mail realizuje, z miejscem realizacji. Serwer: Stalwart 0.16.24 z planem
Nexusa (`serwer/packages/stalwart-plan`); klienci: `aplikacja/packages/jmap-client`.

## Transport i dostęp do poczty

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

## Kalendarz i kontakty

| Standard | Temat | Realizacja |
|---|---|---|
| RFC 5545 | iCalendar (VEVENT, VTODO) | Stalwart; zadania jako VTODO dla CalDAV |
| RFC 5546, RFC 6047 | iTIP, iMIP (zaproszenia i odpowiedzi) | `sendSchedulingMessages`, RSVP w panelu kalendarza |
| RFC 4791, RFC 6638 | CalDAV, scheduling | Stalwart |
| RFC 6350, RFC 6352 | vCard 4, CardDAV | Stalwart |
| RFC 6764 | odkrywanie CalDAV/CardDAV (`.well-known`) | Caddy → Stalwart |

## Uwierzytelnianie poczty i transport TLS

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
| Wymagania Google i Yahoo (2024) dla nadawców | SPF+DKIM+DMARC, one-click unsubscribe (RFC 8058), spam < 0,3% | plan i limity wysyłki, warm-up (`dokumentacja/deployment.md`) |

## Reguły i filtrowanie

| Standard | Temat | Realizacja |
|---|---|---|
| RFC 5228 | Sieve | reguły po stronie serwera (ADR-0003) |
| RFC 5230, RFC 5232, RFC 5229 | vacation, imap4flags, variables | odpowiedź automatyczna, flagi |
| RFC 5804 | ManageSieve | Stalwart, 4190 |

## Tożsamość i API

| Standard | Temat | Realizacja |
|---|---|---|
| OpenID Connect Core 1.0, RFC 6749, RFC 7636 | OIDC, OAuth 2.0, PKCE | Nexus Home (ADR-0031) |
| RFC 8707 | wskaźniki zasobów (odbiorca tokenu) | odbiorca `nexus-mail` (token Home) i `nexus-mail` (token poczty płaszczyzny sterowania) |
| RFC 9068, RFC 7519 | tokeny dostępu JWT | weryfikacja przez JWKS Home w usługach; token poczty ES256 z JWKS płaszczyzny sterowania |
| OpenID Connect Back-Channel Logout 1.0 | unieważnianie sesji | odbiornik wylogowania z Home (ADR-0040) |
| WebAuthn Level 3, FIDO2, RFC 6238 (TOTP) | passkeys i MFA | zakres Nexus Home; Nexus Mail ich nie realizuje (ADR-0031) |
| RFC 9457 | Problem Details | błędy wszystkich API |
| OpenAPI 3.1 | kontrakty API | `dokumentacja/api.md` |

## Konfiguracja klientów zewnętrznych

| Standard | Temat | Realizacja |
|---|---|---|
| RFC 6186 | rekordy SRV dla IMAP/POP3/submission | generator rekordów (`serwer/packages/dns-zone`), kreator DNS |
| Autoconfig (Thunderbird), Autodiscover | automatyczna konfiguracja klientów | ADR-0035 (domeny klientów), ADR-0070 (konta zewnętrzne) |
| draft-koch-openpgp-webkey-service | Web Key Directory (metoda zaawansowana) | płaszczyzna sterowania, ADR-0078 |
| RFC 8058 | one-click unsubscribe | nagłówki list dystrybucyjnych |
