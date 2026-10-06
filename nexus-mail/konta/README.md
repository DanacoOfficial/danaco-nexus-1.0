# nexus-mail-accounts

Nexus Accounts — dostawca tożsamości (OpenID Connect) całego ekosystemu Nexus (ADR-0008):
konta, logowanie, MFA, passkeys, urządzenia, RODO, organizacje. Usługa NestJS na PostgreSQL
i Valkey, słucha na `127.0.0.1:13001`; wydawca tokenów: `${PUBLIC_URL}/oidc`.

## Funkcje

| Obszar           | Zakres                                                                                                                                                                                                                                                                                  |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OIDC / OAuth 2.1 | kod autoryzacyjny z obowiązkowym PKCE (S256), bez implicit i password grant; client credentials dla usług; wskaźniki zasobów RFC 8707: `urn:nexus:mail` (aud `nexus-mail`, Stalwart), `urn:nexus:accounts`, `urn:nexus:control-plane` (aud `nexus-mail-control`), `urn:nexus:assistant` |
| Tokeny           | JWT ES256 (`at+jwt`), 5 min; JWKS z rotacją kluczy co 30 dni (publikacja 24 h przed użyciem, wycofanie po 24 h); refresh token z rotacją i wykrywaniem ponownego użycia (unieważnia całą sesję)                                                                                         |
| Logowanie        | hasło Argon2id, blokada po `LOGIN_MAX_FAILURES`, jednakowa odpowiedź dla nieznanego konta; passkey jako pierwszy krok (konta odkrywalne)                                                                                                                                                |
| MFA              | TOTP (RFC 6238, ochrona przed ponownym użyciem kodu), 10 kodów zapasowych, passkeys (WebAuthn Level 3), MFA wymuszane przez organizację z rejestracją w trakcie logowania                                                                                                               |
| Konto            | profil, urządzenia i sesje z unieważnianiem, zmiana hasła (wylogowuje pozostałe sesje), zmiana adresu po potwierdzeniu nowego, reset hasła bez ujawniania istnienia konta                                                                                                               |
| RODO             | eksport danych, usunięcie po okresie karencji z usunięciem skrzynek przez płaszczyznę sterowania (`DELETE /internal/accounts/{sub}`, token `mail:admin`)                                                                                                                                |
| Administracja    | wyszukiwanie użytkowników, blokada i odblokowanie, role (`admin`, `domain-admin`, `support`, `auditor`), organizacje z politykami haseł i MFA; zakres `accounts:admin` tylko dla roli `admin`                                                                                           |
| Ochrona          | captcha (Turnstile/hCaptcha) przy rejestracji i resecie, limity w Valkey (IP, urządzenie, adres), dziennik zdarzeń bezpieczeństwa, CSP z nonce na stronach logowania, błędy RFC 9457                                                                                                    |

API: `openapi.json` (OpenAPI 3.1, generowany: `pnpm openapi:export`).

## Konfiguracja

Zmienne środowiskowe walidowane przy starcie — pełna lista w `src/config/config.ts`. Najważniejsze:
`PUBLIC_URL`, `ACCOUNT_CENTER_URL`, `DATABASE_URL`, `VALKEY_URL`, `DATA_ENCRYPTION_KEY` (32 bajty base64,
szyfruje sekrety TOTP i klucze podpisu), `COOKIE_KEYS`, `OIDC_CLIENTS_FILE` (klienci pierwszej strony),
`CONTROL_PLANE_URL`, `SMTP_*`, `MAIL_FROM`, `CAPTCHA_PROVIDER`/`CAPTCHA_SECRET`, `WEBAUTHN_RP_ID`,
`WEBAUTHN_ORIGINS`. W produkcji wymagane są HTTPS i captcha.

## Polecenia

```bash
. ../env.sh
pnpm install
pnpm lint && pnpm typecheck
# Testy na kontenerach (Testcontainers) albo na działających usługach projektu:
TEST_DATABASE_URL=$(cat .run/test-database-url) TEST_VALKEY_URL=redis://127.0.0.1:16379 pnpm test:cov
pnpm build && pnpm openapi:check
pnpm migrate                   # migracje (uruchamiane też przy starcie)
```

Bez `TEST_DATABASE_URL` testy uruchamiają PostgreSQL 18 i Valkey 8 przez Testcontainers
(wymaga dostępu do Dockera: `/usr/bin/sg docker -c 'pnpm test:cov'`).
