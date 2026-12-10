<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/architecture/sequences.md -->
<!-- Responsibility:   Documents sequences.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Sekwencje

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
| **Tytuł** | Sekwencje |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Pokazuje diagramami sekwencji przebiegi rejestracji, logowania, powiadomień, zaproszeń kalendarza i kont zewnętrznych. |
| **Zakres** | tworzenie skrzynki przy rejestracji, logowanie i token poczty, JMAP push, zaproszenie iTIP, konto Gmail |
| **Poza zakresem** | opis składników — [Architektura](README.md); trasy — [API](../api.md) |
| **Dokument nadrzędny** | [Architektura](README.md) |
| **Dokumenty powiązane** | [Architektura](README.md) · [Diagramy kontekstu i kontenerów](c4.md) · [Model danych](data.md) |
| **Źródła normatywne** | kod w `services/nexus-mail-control-plane` i `packages/nexus-mail-bff` · [Rejestr decyzji](../../../adr/nexus-mail/README.md) |
| **Zasada nadrzędna** | Gdy diagram i kod różnią się, rozstrzyga kod. |

---

## Spis treści

1. [Konto Home i utworzenie skrzynki](#1-konto-home-i-utworzenie-skrzynki)
2. [Logowanie do webmaila i token poczty](#2-logowanie-do-webmaila-i-token-poczty)
3. [JMAP push](#3-jmap-push)
4. [Zaproszenie iTIP z RSVP](#4-zaproszenie-itip-z-rsvp)
5. [Konto Gmail w webmailu lub kliencie natywnym (ADR-0070)](#5-konto-gmail-w-webmailu-lub-kliencie-natywnym-adr-0070)
6. [Zapytanie do asystenta](#6-zapytanie-do-asystenta)

---

## 1. Konto Home i utworzenie skrzynki

```mermaid
sequenceDiagram
  actor U as Użytkownik
  participant C as Ustawienia poczty (BFF)
  participant H as Nexus Home
  participant P as control-plane
  participant S as Stalwart
  U->>H: rejestracja (captcha, wybór planu i loginu)
  H->>P: POST /v1/service/accounts/{sub}/mailbox (token Home, pętla zwrotna)
  P->>S: utworzenie konta login@nexus.mail.pl (API zarządzania, klucz API)
  P-->>H: 201 { id, adres, sub }
  H-->>U: konto założone (adres = login konta)
  U->>C: GET /ustawienia
  C-->>U: przekierowanie do Home (OIDC, PKCE)
  U->>H: logowanie
  H-->>C: kod → tokeny (odbiorca nexus-mail)
  C-->>U: przejście do webmaila (SSO)
```

Usunięcie konta w Home kończy się zdarzeniem `konto_usuniete` na `/internal/account-events` i natychmiastowym usunięciem danych Mail (ADR-0102).

---

## 2. Logowanie do webmaila i token poczty

```mermaid
sequenceDiagram
  actor U as Użytkownik
  participant W as Webmail (BFF)
  participant H as Nexus Home
  participant P as control-plane
  participant S as Stalwart
  participant V as Valkey
  U->>W: GET /
  W-->>U: przekierowanie do Home (PKCE)
  U->>H: hasło i drugi składnik, jeśli wymagany przez Home
  H-->>W: kod autoryzacji
  W->>H: wymiana kodu na tokeny
  W->>P: POST /v1/me/mail-token (token Home)
  P-->>W: krótki token poczty (email = skrzynka)
  W->>S: JMAP z tokenem poczty
  S->>P: userinfo (katalog OIDC)
  W->>V: sesja zaszyfrowana AES-256-GCM
  W-->>U: ciasteczko __Host-, bez tokenów w przeglądarce
```

---

## 3. JMAP push

```mermaid
sequenceDiagram
  participant B as Przeglądarka
  participant W as Webmail (BFF)
  participant S as Stalwart
  B->>W: EventSource /api/jmap/events
  W->>S: EventSource (token z sesji)
  Note over S: nowa wiadomość w skrzynce
  S-->>W: StateChange {Email, Mailbox}
  W-->>B: StateChange
  B->>W: Email/changes od ostatniego stanu
  W->>S: Email/changes + Email/get
  S-->>B: zmiany → replika IndexedDB → lista
```

---

## 4. Zaproszenie iTIP z RSVP

```mermaid
sequenceDiagram
  actor O as Organizator
  participant S as Stalwart
  actor G as Gość
  O->>S: CalendarEvent/set (participants, sendSchedulingMessages)
  S-->>G: iMIP REQUEST (RFC 6047) + CalendarEventNotification
  G->>S: CalendarEvent/participantReply (accepted)
  S-->>O: iMIP REPLY, aktualizacja statusu uczestnika
```

---

## 5. Konto Gmail w webmailu lub kliencie natywnym (ADR-0070)

```mermaid
sequenceDiagram
  actor U as Użytkownik
  participant K as Klient (webmail, desktop, mobile)
  participant C as Płaszczyzna sterowania
  participant G as Google OAuth
  participant A as Gmail API
  U->>K: dodaj konto Gmail
  K->>C: POST /v1/me/external-accounts/oauth/start (token Home)
  C-->>K: adres autoryzacji Google i stan
  K->>G: autoryzacja użytkownika (zakres gmail.modify)
  G-->>K: kod autoryzacji
  K->>C: oauth/complete (kod i stan)
  C->>G: wymiana kodu na tokeny
  G-->>C: tokeny (zapisane szyfrowane kopertowo)
  K->>C: foldery, wiadomości, akcje, wysyłka
  C->>A: wywołania z tokenem dostępu (odświeżanie przy 401)
  A-->>C: dane skrzynki
  C-->>K: odpowiedź bez poświadczeń
```

---

## 6. Zapytanie do asystenta

```mermaid
sequenceDiagram
  actor U as Użytkownik
  participant W as Webmail (BFF)
  participant A as assistant
  participant M as Asystent Nexusa
  U->>W: „Streść wątek”
  W->>A: POST /v1/assistant/summarize (token Home z zakresem nexus.assistant, treść jako dane)
  A->>A: limit żetonów, prompt z blokiem danych i losowym znacznikiem
  A->>M: rozmowa konta (zapisywana), treść w polu kontekstu strony, strumień zdarzeń
  M-->>A: fragmenty; rozmowa usuwana po odpowiedzi
  A-->>W: SSE start / text / actions / done
  W-->>U: odpowiedź, akcje tylko po potwierdzeniu
```

---

*Koniec dokumentu. Sekwencje — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
