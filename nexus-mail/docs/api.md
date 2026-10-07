# API Nexus Mail

Każda usługa z własnym API ma dokument OpenAPI 3.1 w repozytorium; zgodność z kodem sprawdza CI.

| Usługa | Dokument | Pilnowanie zgodności | Uwierzytelnianie |
|---|---|---|---|
| Nexus Home (konta) | `repozytorium/umowy/konta/openapi.yaml` | testy zgodności umowy | OIDC; `/api/dostep` tokenem konta albo kluczem aplikacji |
| control-plane (13002) | `serwer/apps/control-plane/openapi.json` | `pnpm openapi:check` | token usługi (`SERVICE_TOKENS`) z nagłówkiem `x-nexus-actor` albo token Nexus Home dla `nexus-mail` (`/v1/me`); `/mail-tokens` bez uwierzytelnienia (discovery, JWKS) |
| assistant (13003) | `asystent/apps/assistant/openapi.json` | test `openapi.test.ts` (trasy kontrolerów = ścieżki dokumentu) | token Nexus Home dla `nexus-mail` (klienci webmail i mobile) |
| admin-api (13004) | `administracja/apps/admin-api/openapi.json` | test `openapi.test.ts` | token Nexus Home klienta `nexus-mail-admin` |
| Stalwart | JMAP (RFC 8620/8621, Calendars, Contacts), CalDAV, CardDAV, IMAP, POP3, SMTP, ManageSieve | standardy | token serwera poczty z płaszczyzny sterowania (katalog OIDC) albo hasło aplikacji |

## Wspólne zasady

- Błędy: RFC 9457 (`application/problem+json`), `type` pod `https://docs.danaco-nexus.pl/nexus-mail/problems/<kod>`;
  bez tekstu z usług niższego poziomu i bez danych osobowych.
- Wersjonowanie ścieżką (`/v1`); zmiany niekompatybilne tylko w nowej wersji.
- Limity: 429 z `Retry-After` (asystent, rejestracja, logowanie).
- Webhooki Stalwarta do płaszczyzny sterowania: podpis HMAC (`WEBHOOK_SECRET`), limit ciała 8 MB.
- Klienci: aplikacje web wołają te API z serwera (BFF, `aplikacja/packages/bff`), JMAP przez
  `aplikacja/packages/jmap-client`.
