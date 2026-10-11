# OWASP ASVS 5.0 — poziom 2: macierz zgodności

Stan: ocena z 2026-09-30, poprawiona 2026-10-11 o zmiany architektury: konta, MFA i passkeys są w Nexus Home (ADR-0031), Nexus Mail ich nie realizuje; nie ma CI
(ADR-0038). Ocena na poziomie rozdziałów; szczegółowe wymagania z brakami wypisane pod tabelą.
Oznaczenia: **spełnione** (dowód w kodzie i testach), **częściowo**, **nie dotyczy**.

| Rozdział | Stan | Dowód |
|---|---|---|
| V1 Encoding and Sanitization | spełnione | HTML poczty: DOMPurify + sandbox + CSP (ADR-0020); React bez `dangerouslySetInnerHTML` poza skryptem motywu z nonce; zapytania SQL parametryzowane (pg, Kysely) |
| V2 Validation and Business Logic | spełnione | walidacja zod na wejściu każdej usługi i konfiguracji; limity (rejestracje, skrzynki, asystent) |
| V3 Web Frontend Security | spełnione | CSP z nonce i `strict-dynamic`, `frame-ancestors 'none'`, HSTS, COOP, `nosniff`, `Referrer-Policy: no-referrer`; ciasteczka `__Host-` |
| V4 API and Web Service | spełnione | RFC 9457 bez ujawniania szczegółów; CSRF (`x-requested-with` + `Origin`); listy dozwolonych ścieżek w pośrednikach BFF |
| V5 File Handling | częściowo | załączniki przez upload JMAP (Stalwart) z limitem; skan antywirusowy clamd w stosie — do spięcia z przepływem załączników (F15) |
| V6 Authentication | częściowo | logowanie kontem Nexus Home (OIDC, PKCE); hasła, MFA i passkeys należą do Home; po stronie Nexus Mail: limity tempa i blokada tokenów (ADR-0081), dziennik niepowodzeń (ADR-0093), captcha przy zakładaniu skrzynki po dostarczeniu kluczy (ADR-0094) |
| V7 Session Management | spełnione | sesje po stronie serwera, szyfrowane (AES-256-GCM, pełny znacznik), rotacja refresh tokenów, krótkie sesje administratorów (1 dzień) |
| V8 Authorization | spełnione | zakresy per zasób (RFC 8707), RBAC portalu z testem wszystkich par i granicą organizacji, E2E odmowy |
| V9 Self-contained Tokens | spełnione | JWT `at+jwt` ES256, weryfikacja wystawcy, odbiorcy, typu i czasu (`jose`) we wszystkich serwerach zasobów |
| V10 OAuth and OIDC | spełnione | PKCE S256 dla wszystkich klientów, `state` + `nonce`, dokładne adresy przekierowań, klienci natywni wg RFC 8252 |
| V11 Cryptography | spełnione | AES-256-GCM z losowym nonce i pełnym znacznikiem (poprawione w F14), ES256, Ed25519/RSA DKIM, losowość z `crypto.randomBytes` |
| V12 Secure Communication | częściowo | TLS na listenerach Stalwarta (testssl.sh), MTA-STS; TLS na brzegu (Caddy) w F15 |
| V13 Configuration | spełnione | konfiguracja przez zmienne środowiskowe walidowane zod przy starcie; sekrety wskazywane nazwą zmiennej; polityki łańcucha dostaw pnpm; obrazy przypięte do skrótu (ADR-0092); nie ma CI, a skany są w bramce wydań za przełącznikiem (ADR-0095) |
| V14 Data Protection | częściowo | logi bez treści i danych osobowych (sprawdzone testami); opcja szyfrowania poczty kluczem osoby (ADR-0082); szyfrowanie dysków to decyzja otwarta; kopii zapasowych nie ma (ADR-0034) |
| V15 Secure Coding and Architecture | spełnione | STRIDE (`stride.md`), ADR dla decyzji bezpieczeństwa, skany gitleaks/osv/Semgrep/CodeQL |
| V16 Security Logging and Error Handling | spełnione | logi JSON, audyt administratora z odmowami, błędy bez komunikatów wyjątków |
| V17 WebRTC | nie dotyczy | produkt nie używa WebRTC |

## Braki do zamknięcia

1. V5 — skan antywirusowy załączników (clamd) w ścieżce uploadu i odbioru.
2. V12 — TLS i nagłówki na brzegu (Caddy/Nginx w `nexus-mail-infra`).
3. V14 — szyfrowanie dysków (decyzja otwarta właściciela), rotacja kluczy.
4. V6 — MFA, passkeys i captcha po stronie Home oraz klucze Turnstile (zakres Home i właściciela).
