# Diagramy sekwencji

> **Stan od 11.10.2026 (ADR-0041, ADR-0043, ADR-0051):** sekwencje logowania hasłem, MFA, płatności, chmury i bramy
> modeli opisują pierwotny projekt (opis historyczny). Obecne logowanie: przeglądarka → Nexus Home (OIDC, PKCE) →
> wymiana tokenu w fasadzie Gaia → Sync (`technical-architecture.md`, rozdz. 0; ADR-0045, ADR-0051).

## 1. Logowanie hasłem

```mermaid
sequenceDiagram
  autonumber
  actor U as Użytkownik
  participant P as Portal / przeglądarka
  participant A as Account API
  participant V as Valkey
  participant DB as PostgreSQL
  U->>P: e-mail + hasło
  P->>A: POST /v1/auth/login
  A->>V: INCR rl:login:ip / rl:login:account
  alt limit przekroczony lub konto zablokowane
    A-->>P: 429 / 423 Problem Details
  end
  A->>DB: SELECT account, password_hash
  A->>A: Argon2id verify (stały czas także dla nieistniejącego konta)
  alt błędne hasło
    A->>DB: failed_attempts += 1, audit login_failed
    A-->>P: 401 invalid_credentials
  else MFA włączone
    A->>V: SET mfa_challenge:{id} TTL 5 min
    A-->>P: 200 {mfaRequired, challengeId, methods}
  else bez MFA
    A->>DB: INSERT session, refresh_token (rodzina)
    A->>DB: audit login_succeeded
    A-->>P: 200 {accessToken} + Set-Cookie __Host-nx_rt
  end
```

## 2. Drugi składnik: TOTP lub passkey

```mermaid
sequenceDiagram
  autonumber
  participant P as Portal / przeglądarka
  participant A as Account API
  participant V as Valkey
  participant DB as PostgreSQL
  alt TOTP
    P->>A: POST /v1/auth/mfa/totp {challengeId, code}
    A->>V: GET mfa_challenge
    A->>DB: SELECT totp_secret (odszyfrowanie KEK)
    A->>A: weryfikacja RFC 6238 (okno ±1 krok)
    A->>V: SETNX totp_used:{account}:{step} (ochrona przed powtórzeniem)
  else passkey
    P->>A: POST /v1/auth/mfa/webauthn/options {challengeId}
    A->>V: SET webauthn_challenge TTL 5 min
    A-->>P: PublicKeyCredentialRequestOptions
    P->>P: navigator.credentials.get()
    P->>A: POST /v1/auth/mfa/webauthn/verify {assertion}
    A->>DB: SELECT credential by id, weryfikacja podpisu, signCount
  end
  A->>DB: INSERT session (amr = [pwd, otp|hwk])
  A-->>P: 200 {accessToken} + refresh cookie
```

## 3. Synchronizacja (commit i pobranie zmian)

```mermaid
sequenceDiagram
  autonumber
  participant B1 as Przeglądarka A
  participant S as Sync API
  participant DB as PostgreSQL
  participant B2 as Przeglądarka B
  B1->>B1: zapis hasła → szyfrowanie kluczem Nigori (klient)
  B1->>S: POST /chrome-sync/command COMMIT (EntitySpecifics.encrypted)
  S->>S: JwtGuard, EncryptionPolicy (hasła muszą być zaszyfrowane)
  S->>DB: BEGIN, SELECT version FOR UPDATE
  alt wersja klienta = wersja serwera
    S->>DB: UPDATE entity, version = next_version(account)
    S-->>B1: EntryResponse SUCCESS {version}
  else konflikt
    S-->>B1: EntryResponse CONFLICT
    B1->>S: GET_UPDATES → rozwiązanie po stronie klienta
  end
  B2->>S: GET_UPDATES {progress_marker}
  S->>DB: SELECT entities WHERE version > marker ORDER BY version LIMIT n
  S-->>B2: SyncEntity[] + nowy progress_marker
  B2->>B2: odszyfrowanie kluczem Nigori, zapis w magazynie haseł
```

## 4. Upload pliku do Cloud (wznawialny)

```mermaid
sequenceDiagram
  autonumber
  participant C as Klient (przeglądarka/portal)
  participant F as Cloud API
  participant Q as QuotaModule
  participant S3 as Magazyn S3
  participant AV as clamd
  participant DB as PostgreSQL
  C->>F: POST /v1/uploads (tus Creation, Upload-Length, metadata)
  F->>Q: rezerwacja limitu
  F->>S3: CreateMultipartUpload (SSE klucz konta)
  F->>DB: INSERT upload {offset: 0}
  F-->>C: 201 Location /v1/uploads/{id}
  loop części (≥ 5 MiB)
    C->>F: PATCH /v1/uploads/{id} Upload-Offset
    F->>S3: UploadPart
    F->>DB: UPDATE offset
    F-->>C: 204 Upload-Offset
  end
  Note over C,F: po przerwaniu: HEAD /v1/uploads/{id} zwraca Upload-Offset
  F->>S3: CompleteMultipartUpload
  F->>AV: INSTREAM (strumień obiektu)
  alt zainfekowany
    F->>DB: status = quarantined, audit
  else czysty
    F->>DB: INSERT file_version, status = available
  end
```

## 5. Zapytanie do asystenta z panelu przeglądarki

```mermaid
sequenceDiagram
  autonumber
  actor U as Użytkownik
  participant W as WebUI nexus://assistant (panel)
  participant BP as Proces przeglądarki (AssistantPageHandler)
  participant R as Renderer karty
  participant A as Assistant API
  participant M as Dostawca modelu
  U->>W: „Podsumuj tę stronę”
  W->>BP: Mojo ExtractActivePageContent()
  BP->>R: ekstrakcja treści (AXTree / DOM distiller)
  R-->>BP: tekst + tytuł + URL
  BP-->>W: PageContent
  W->>U: podgląd: co zostanie wysłane (jawna zgoda)
  alt tryb lokalny
    W->>M: POST http://127.0.0.1:11434/api/chat (Ollama, stream)
  else tryb chmurowy
    W->>A: POST /v1/assistant/chat (SSE)
    A->>A: limity, wybór modelu, fallback
    A->>M: żądanie strumieniowe
    M-->>A: fragmenty
    A-->>W: event: delta …, event: done
  end
  W->>U: Markdown z podświetleniem kodu
```

## 6. Aktualizacja przeglądarki (Omaha 4)

```mermaid
sequenceDiagram
  autonumber
  participant UP as Nexus Updater (klient)
  participant US as Update Server
  participant CDN as Magazyn paczek
  UP->>US: POST /service/update2/json (appid, version, ap=stable, cup2key)
  US->>US: wybór wersji dla kanału, reguły rollout i rollback
  US-->>UP: updatecheck {urls, packages(full, diff)} + podpis CUP (ETag)
  UP->>UP: weryfikacja podpisu CUP (ECDSA P-256)
  UP->>CDN: GET paczki różnicowej (zucchini) lub pełnej
  UP->>UP: weryfikacja SHA-256, instalacja
  UP->>US: event (eventtype=3, eventresult=1)
```
