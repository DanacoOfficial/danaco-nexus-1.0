# Diagramy sekwencji

## Konto Home i utworzenie skrzynki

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

Usunięcie konta w Home kończy się zdarzeniem `konto_usuniete` na `/wewnetrzne/zdarzenia-konta` i natychmiastowym usunięciem danych Mail (ADR-0102).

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

## Konto Gmail w webmailu lub kliencie natywnym (ADR-0070)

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
