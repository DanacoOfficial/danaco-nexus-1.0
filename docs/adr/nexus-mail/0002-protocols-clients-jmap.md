<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0002-protocols-clients-jmap.md -->
<!-- Responsibility:   Documents 0002-protocols-clients-jmap.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0002. Protokoły klientów: JMAP dla klientów Nexus, CalDAV/CardDAV/IMAP/POP3 dla zewnętrznych

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |
| **Dotyczy** | `aplikacja/packages/jmap-client`, `packages/sync`, wszystkie aplikacje |

## Kontekst

Klienci Nexus (web, desktop, mobile) potrzebują synchronizacji przyrostowej, push i trybu offline
dla poczty, kalendarza, zadań, kontaktów i notatek. Klienci zewnętrzni (Apple Mail, Thunderbird,
Outlook, iOS/Android) mówią IMAP, POP3, SMTP, CalDAV, CardDAV.

## Rozważone warianty

| Kryterium | JMAP (RFC 8620/8621/8887) | IMAP + CalDAV/CardDAV w klientach Nexus | Własne REST API NestJS nad IMAP |
|---|---|---|---|
| Synchronizacja przyrostowa | `*/changes` ze state strings | CONDSTORE/QRESYNC, WebDAV sync-collection — trzy mechanizmy | do zbudowania |
| Push | WebSocket (RFC 8887), EventSource | IDLE per folder | do zbudowania |
| Działa w przeglądarce | tak (HTTP/JSON) | nie (TCP) | tak |
| Jeden model dla poczty, kalendarzy, kontaktów, plików | tak | nie | tak, ale własny |
| Koszt | klient TS | trzy biblioteki, proxy dla przeglądarki | wieloletnia budowa własnego protokołu |

## Decyzja

- Klienci Nexus: **JMAP** — Mail (RFC 8621), Submission, VacationResponse, Sieve (JMAP for Sieve),
  Calendars (draft-ietf-jmap-calendars), Contacts (RFC 9610), FileNode (draft-ietf-jmap-filenode),
  Quotas (RFC 9425), Blob (RFC 9404), push przez WebSocket (RFC 8887) z EventSource jako rezerwą.
- **Zadania**: VTODO w kalendarzu zadań dostępnym przez CalDAV (zgodność z Apple Przypomnienia,
  Thunderbird, Outlook przez CalDAV Synchronizer). Klienci Nexus czytają i zapisują zadania
  przez CalDAV (`REPORT`/`PUT` z `If-Match`), a zmiany wykrywają przez `sync-collection` wyzwalane
  zdarzeniem push JMAP dla typu kalendarza — JMAP Calendars w Stalwarcie obejmuje zdarzenia
  (`CalendarEvent`), nie VTODO.
- **Notatki**: ADR-0015.
- Klienci zewnętrzni: IMAP4rev2 (993), POP3 (995), SMTP submission (465/587), CalDAV, CardDAV,
  ManageSieve — uwierzytelnianie hasłem aplikacji albo OAUTHBEARER/XOAUTH2 (ADR-0008).

## Konsekwencje

- `packages/jmap-client` jest jedynym klientem serwera dla wszystkich platform; testy kontraktowe
  na nagranych odpowiedziach Stalwarta i integracyjne na lokalnej instancji.
- Klient CalDAV (VTODO) w `packages/jmap-client/caldav` — drugi, wąski kanał.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
