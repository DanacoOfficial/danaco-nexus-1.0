# OWASP ASVS 5.0 — poziom 2: macierz zgodności

Stan: 2026-09-30. Ocena na poziomie rozdziałów; szczegółowe wymagania z brakami wypisane pod tabelą.
Oznaczenia: **spełnione** (dowód w kodzie i testach), **częściowo**, **nie dotyczy**.

| Rozdział | Stan | Dowód |
|---|---|---|
| V1 Encoding and Sanitization | spełnione | HTML poczty: DOMPurify + sandbox + CSP (ADR-0020); React bez `dangerouslySetInnerHTML` poza skryptem motywu z nonce; zapytania SQL parametryzowane (pg, Kysely) |
| V2 Validation and Business Logic | spełnione | walidacja zod na wejściu każdej usługi i konfiguracji; limity (rejestracje, skrzynki, asystent) |
| V3 Web Frontend Security | spełnione | CSP z nonce i `strict-dynamic`, `frame-ancestors 'none'`, HSTS, COOP, `nosniff`, `Referrer-Policy: no-referrer`; ciasteczka `__Host-` |
| V4 API and Web Service | spełnione | RFC 9457 bez ujawniania szczegółów; CSRF (`x-requested-with` + `Origin`); listy dozwolonych ścieżek w pośrednikach BFF |
| V5 File Handling | częściowo | załączniki przez upload JMAP (Stalwart) z limitem; skan antywirusowy clamd w stosie — do spięcia z przepływem załączników (F15) |
| V6 Authentication | spełnione | Argon2id, polityka haseł, MFA (TOTP, WebAuthn), wymuszanie MFA przez organizację, blokady |
| V7 Session Management | spełnione | sesje po stronie serwera, szyfrowane (AES-256-GCM, pełny znacznik), rotacja refresh tokenów, krótkie sesje administratorów (1 dzień) |
| V8 Authorization | spełnione | zakresy per zasób (RFC 8707), RBAC portalu z testem wszystkich par i granicą organizacji, E2E odmowy |
| V9 Self-contained Tokens | spełnione | JWT `at+jwt` ES256, weryfikacja wystawcy, odbiorcy, typu i czasu (`jose`) we wszystkich serwerach zasobów |
| V10 OAuth and OIDC | spełnione | PKCE S256 dla wszystkich klientów, `state` + `nonce`, dokładne adresy przekierowań, klienci natywni wg RFC 8252 |
| V11 Cryptography | spełnione | AES-256-GCM z losowym nonce i pełnym znacznikiem (poprawione w F14), ES256, Ed25519/RSA DKIM, losowość z `crypto.randomBytes` |
| V12 Secure Communication | częściowo | TLS na listenerach Stalwarta (testssl.sh), MTA-STS; TLS na brzegu (Caddy) w F15 |
| V13 Configuration | spełnione | konfiguracja przez zmienne środowiskowe walidowane zod przy starcie; sekrety wskazywane nazwą zmiennej; polityki łańcucha dostaw pnpm; akcje CI przypięte do SHA |
| V14 Data Protection | częściowo | logi bez treści i danych osobowych (sprawdzone testami); szyfrowanie poczty at rest i kopii — ADR-0011, do wdrożenia |
| V15 Secure Coding and Architecture | spełnione | STRIDE (`stride.md`), ADR dla decyzji bezpieczeństwa, skany gitleaks/osv/Semgrep/CodeQL |
| V16 Security Logging and Error Handling | spełnione | logi JSON, audyt administratora z odmowami, błędy bez komunikatów wyjątków |
| V17 WebRTC | nie dotyczy | produkt nie używa WebRTC |

## Braki do zamknięcia

1. V5 — skan antywirusowy załączników (clamd) w ścieżce uploadu i odbioru.
2. V12 — TLS i nagłówki na brzegu (Caddy/Nginx w `nexus-mail-infra`).
3. V14 — szyfrowanie at rest poczty i kopii zapasowych (ADR-0011), rotacja kluczy.
