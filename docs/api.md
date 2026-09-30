# API Nexus Mail

Każda usługa z własnym API ma dokument OpenAPI 3.1 w repozytorium; zgodność z kodem sprawdza CI.

| Usługa | Dokument | Pilnowanie zgodności | Uwierzytelnianie |
|---|---|---|---|
| Nexus Accounts (13001) | `nexus-mail-accounts/openapi.json` | `pnpm openapi:check` (eksport z metadanych Nest) | OIDC; API konta: token `urn:nexus:accounts`; administracyjne: client credentials `accounts:admin` |
| control-plane (13002) | `nexus-mail-server/apps/control-plane/openapi.json` | `pnpm openapi:check` | token usługi (`SERVICE_TOKENS`) z nagłówkiem `x-nexus-actor` albo token `urn:nexus:control-plane` (samoobsługa) |
| assistant (13003) | `nexus-mail-copilot/apps/assistant/openapi.json` | test `openapi.test.ts` (trasy kontrolerów = ścieżki dokumentu) | token `urn:nexus:assistant` |
| admin-api (13004) | `nexus-mail-admin/apps/admin-api/openapi.json` | test `openapi.test.ts` | token `urn:nexus:admin` (zakres `portal`) |
| Stalwart | JMAP (RFC 8620/8621, Calendars, Contacts), CalDAV, CardDAV, IMAP, POP3, SMTP, ManageSieve | standardy | token `urn:nexus:mail` (katalog OIDC) albo hasło aplikacji |

## Wspólne zasady

- Błędy: RFC 9457 (`application/problem+json`), `type` pod `https://docs.danaco-nexus.pl/nexus-mail/problems/<kod>`;
  bez tekstu z usług niższego poziomu i bez danych osobowych.
- Wersjonowanie ścieżką (`/v1`); zmiany niekompatybilne tylko w nowej wersji.
- Limity: 429 z `Retry-After` (asystent, rejestracja, logowanie).
- Webhooki Stalwarta do płaszczyzny sterowania: podpis HMAC (`WEBHOOK_SECRET`), limit ciała 8 MB.
- Klienci: aplikacje web wołają te API z serwera (BFF, `nexus-mail/packages/bff`), JMAP przez
  `nexus-mail/packages/jmap-client`.
