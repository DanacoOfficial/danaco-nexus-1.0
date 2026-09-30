# Diagramy sekwencji

## Rejestracja i utworzenie skrzynki

```mermaid
sequenceDiagram
  actor U as Użytkownik
  participant C as Account Center (BFF)
  participant A as Nexus Accounts
  participant P as control-plane
  participant S as Stalwart
  U->>A: formularz rejestracji + CAPTCHA
  A->>S: e-mail weryfikacyjny (SMTP 587, no-reply@)
  S-->>U: wiadomość z linkiem
  U->>A: potwierdzenie adresu
  U->>C: logowanie (OIDC, PKCE)
  C->>A: kod → tokeny (urn:nexus:control-plane, urn:nexus:accounts)
  U->>C: wybór adresu w domenie samoobsługowej
  C->>P: POST /v1/me/mailboxes (token użytkownika)
  P->>S: utworzenie konta (API zarządzania, klucz API)
  P-->>C: skrzynka + adres
  C-->>U: przejście do webmaila (SSO)
```

## Logowanie z MFA

```mermaid
sequenceDiagram
  actor U as Użytkownik
  participant W as Webmail (BFF)
  participant A as Nexus Accounts
  participant V as Valkey
  U->>W: GET /
  W-->>U: przekierowanie do /authorize (PKCE, resource=urn:nexus:mail)
  U->>A: hasło
  A-->>U: wyzwanie MFA (passkey lub TOTP)
  U->>A: podpis WebAuthn / kod TOTP
  A-->>W: kod autoryzacji
  W->>A: wymiana kodu na tokeny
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
  participant M as Dostawca modelu
  U->>W: „Streść wątek”
  W->>A: POST /v1/assistant/summarize (token urn:nexus:assistant, treść jako dane)
  A->>A: limit żetonów, prompt z blokiem danych i losowym znacznikiem
  A->>M: strumień (pierwszy dostępny dostawca)
  M-->>A: fragmenty
  A-->>W: SSE start / text / actions / done
  W-->>U: odpowiedź, akcje tylko po potwierdzeniu
```
