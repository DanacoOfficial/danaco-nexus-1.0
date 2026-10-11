# Diagramy sekwencji

## Konto Home i utworzenie skrzynki

```mermaid
sequenceDiagram
  actor U as Użytkownik
  participant C as Ustawienia poczty (BFF)
  participant H as Nexus Home
  participant P as control-plane
  participant S as Stalwart
  U->>H: rejestracja i potwierdzenie adresu (konto Home)
  U->>C: GET /ustawienia
  C-->>U: przekierowanie do Home (OIDC, PKCE)
  U->>H: logowanie
  H-->>C: kod → tokeny (odbiorca nexus-mail)
  U->>C: wybór adresu w domenie samoobsługowej
  C->>P: POST /v1/me/mailboxes (token Home)
  P->>S: utworzenie konta (API zarządzania, klucz API)
  P-->>C: skrzynka + adres
  C-->>U: przejście do webmaila (SSO)
```

## Logowanie do webmaila i token poczty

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

## JMAP push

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

## Zaproszenie iTIP z RSVP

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

## Konto Gmail w kliencie natywnym (ADR-0023)

```mermaid
sequenceDiagram
  actor U as Użytkownik
  participant D as Klient natywny
  participant G as Google OAuth
  participant I as imap.gmail.com
  U->>D: dodaj konto Gmail
  D->>G: autoryzacja (PKCE, zakres https://mail.google.com/)
  G-->>D: tokeny (bezpieczny magazyn systemu)
  D->>I: IMAP AUTHENTICATE XOAUTH2
  I-->>D: skrzynka, IDLE
```

## Zapytanie do asystenta

```mermaid
sequenceDiagram
  actor U as Użytkownik
  participant W as Webmail (BFF)
  participant A as assistant
  participant M as Asystent Nexusa
  U->>W: „Streść wątek”
  W->>A: POST /v1/assistant/summarize (token Home z zakresem nexus.assistant, treść jako dane)
  A->>A: limit żetonów, prompt z blokiem danych i losowym znacznikiem
  A->>M: rozmowa incognito, treść w polu kontekstu strony, strumień zdarzeń
  M-->>A: fragmenty; rozmowa usuwana po odpowiedzi
  A-->>W: SSE start / text / actions / done
  W-->>U: odpowiedź, akcje tylko po potwierdzeniu
```
