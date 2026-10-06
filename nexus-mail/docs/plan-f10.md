# Plan fazy F10 — Synchronizacja w czasie rzeczywistym

Źródło wymagań: `docs/zlecenie.md` (F10).

## Stan wyjściowy

- Webmail subskrybuje push JMAP przez SSE (`subscribe` w `@nexus-mail/jmap-client`, przez BFF) dla
  `Email`, `Mailbox`, `EmailSubmission`; zmiany stanu odświeżają listę i foldery.
- Replika IndexedDB z kolejką offline (`@nexus-mail/sync`) — zmiany zrobione bez sieci są wysyłane po
  odzyskaniu połączenia.
- Stalwart ogłasza też `urn:ietf:params:jmap:websocket` i `webpush-vapid` (sprawdzone w sesji).

## Zakres

1. Push dla kalendarza, kontaktów i zadań (`CalendarEvent`, `ContactCard`, `CalendarEventNotification`)
   — panele odświeżają się, gdy zmiana przyjdzie z innego urządzenia.
2. Powiadomienia przeglądarki (Web Push, `PushSubscription/set` z kluczem VAPID) o nowej poczcie
   i zaproszeniach, także przy zamkniętej karcie (service worker).
3. Rozstrzyganie konfliktów kolejki offline: zmiana odrzucona przez serwer (`notUpdated`) wraca
   do stanu serwera z komunikatem, zamiast zostać w kolejce.
4. Pomiar: opóźnienie od dostarczenia wiadomości do pojawienia się na liście (cel < 2 s na stosie
   deweloperskim), jako test E2E z pomiarem czasu.

## Weryfikacja przed kodem

- Strumień SSE (sprawdzone 2026-09-30 przez BFF, `types=*`): po utworzeniu kontaktu i wydarzenia
  Stalwart wysyła `StateChange` z `AddressBook`, `ContactCard`, `Calendar` i `CalendarEvent` w ciągu
  ~1 s (dwa zdarzenia, zmiany łączone). Panele mogą więc odświeżać się z tego samego strumienia co
  poczta — wystarczy subskrybować te typy.
- Opóźnienie (`tests/e2e/latency.spec.ts`, 2026-09-30): od zwolnienia wiadomości z okna cofnięcia
  (10 s) do pojawienia się jej na otwartej liście przez push — ok. 0,45 s w trzech przebiegach
  (cel < 2 s spełniony; test sprawdza próg).
- Web Push przez BFF (sprawdzone 2026-09-30): sesja ogłasza `urn:ietf:params:jmap:webpush-vapid`
  z `applicationServerKey` (klucz dla `pushManager.subscribe`); `PushSubscription/set` tworzy
  subskrypcję (typy `Email`, `CalendarEvent`), ważną 7 dni (`expires`) — klient musi ją odnawiać.
  `verificationCode` przychodzi pushem na adres usługi, więc pełna weryfikacja wymaga prawdziwej
  usługi push przeglądarki (test ręczny lub Chromium z usługą FCM), nie stosu offline.
