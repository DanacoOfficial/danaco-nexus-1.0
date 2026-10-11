# Kontrakty API

> **Stan od 1.10.2026 (ADR-0041, ADR-0043, ADR-0045):** asystent, pliki i kalendarz przeglądarka bierze
> z API Danaco Nexus — kontrakt `docs/integracje/nexus-one.md` w repozytorium Nexusa (OIDC
> `nexus-one-desktop`, `/api/conversations`, `/api/runs/{id}/events`, `/api/cloud/*`,
> `/api/nexus-one/*`), sprawdzany na żywo przez `infrastruktura/e2e/nexus-staging-smoke.py`. Usługi
> `nexus-cloud` i `nexus-copilot` są wycofane; ich specyfikacje poniżej mają znaczenie historyczne.
> Nexus One Account zostaje: fasada OAuth/Gaia dla Chromium, wymiana tokenu Home (RFC 8693), Sync. Od ADR-0051
> konta, hasła, MFA, passkeys, płatności i poczta są w Nexus Home; opisy tych punktów poniżej (`auth`, `mfa`, `me`,
> `billing`) są pierwotnym projektem i nie opisują kodu.

Źródłem prawdy są specyfikacje OpenAPI 3.1 generowane z kodu NestJS i trzymane w repozytoriach:
`sync/apps/api/openapi.json`, `chmura/apps/api/openapi.json`,
`asystent/apps/api/openapi.json` (strumień SSE jako `text/event-stream`). Test kontraktu w każdej
usłudze porównuje plik z kodem, a CI sprawdza, że nie ma niezatwierdzonej różnicy (Account publikuje też
plik jako artefakt `openapi`). Serwer aktualizacji mówi protokołem Omaha 4 (`infrastruktura/update-server`, ADR-0029).
Ten dokument opisuje zasady i przegląd zasobów; szczegóły pól — w tych specyfikacjach.

## Zasady wspólne

| Zasada | Reguła |
|---|---|
| Wersjonowanie | prefiks `/v1`; zmiana łamiąca = nowa wersja; pola dodawane nie łamią kontraktu |
| Uwierzytelnianie | `Authorization: Bearer <JWT EdDSA>`; `aud` = `account`, `sync`, `cloud`, `assistant` |
| Błędy | `application/problem+json` (RFC 9457): `type`, `title`, `status`, `detail`, `instance`, `code`, `traceId`; błędy walidacji w `errors[]` (`pointer`, `detail`) |
| Paginacja | kursorowa: `?cursor=&limit=` (max 100), odpowiedź `{items, nextCursor}` |
| Idempotencja | `Idempotency-Key` dla POST tworzących zasoby płatne i uploadów |
| Limity | nagłówki `RateLimit-Policy`, `RateLimit` (draft IETF), `Retry-After` przy 429 |
| CSRF | portale: ciasteczko refresh `SameSite=Strict` + nagłówek `X-CSRF-Token` (double submit, HMAC z sesją) dla `/v1/auth/refresh` i `/v1/auth/logout` |
| Czas | ISO 8601 UTC |
| Klienci | generowani z OpenAPI (`openapi-typescript`), nigdy pisani ręcznie |

## Account API (`https://account.<domena>`)

> Od ADR-0051 konta, hasła, MFA, passkeys, SSO, plany, poczta i portal są w Nexus Home (umowa kont:
> repozytorium główne, `umowy/konta`). W Account API zostają: `/oauth2/*` i `/v1/accountcapabilities:batchGet`
> (fasada Gaia z wymianą tokenu Home), `/.well-known/jwks.json`, `/v1/me/sync`, `/v1/me/family/*`,
> `/health/*` oraz Sync na osobnym porcie. Pozostałe wiersze poniżej opisują stan sprzed ADR-0051.

| Metoda i ścieżka | Opis |
|---|---|
| `POST /v1/auth/register` | rejestracja e-mail + hasło, wysyła link weryfikacyjny |
| `POST /v1/auth/verify-email` | potwierdzenie tokenem |
| `POST /v1/auth/login` | hasło → tokeny albo wyzwanie MFA |
| `POST /v1/auth/mfa/totp` | weryfikacja TOTP lub kodu zapasowego |
| `POST /v1/auth/mfa/webauthn/options`, `/verify` | passkey jako drugi składnik |
| `POST /v1/auth/passkeys/login/options`, `/verify` | logowanie bez hasła |
| `POST /v1/auth/refresh` | rotacja refresh tokenu |
| `POST /v1/auth/logout` | unieważnienie sesji |
| `POST /v1/auth/password/forgot`, `/reset` | reset hasła |
| `GET /v1/auth/oidc/{provider}/authorize`, `GET /v1/auth/oidc/{provider}/callback` | Google, Microsoft, Apple, GitHub, OIDC organizacji |
| `GET /v1/auth/saml/{orgId}/login`, `POST /v1/auth/saml/{orgId}/acs`, `GET /v1/auth/saml/{orgId}/metadata` | SAML 2.0 |
| `GET /v1/auth/sso/discover?email=` | wykrycie SSO po domenie |
| `GET /.well-known/jwks.json` | klucze publiczne |
| `GET /oauth2/authorize` | autoryzacja klienta przeglądarki (PKCE, ADR-0019) |
| `POST /oauth2/v4/token` | `authorization_code` / `refresh_token`, odpowiedź w formacie Gaia |
| `GET /oauth2/v1/userinfo`, `GET /oauth2/v2/tokeninfo`, `POST /oauth2/revoke` | dane konta i token dla `IdentityManager` |
| `GET/PATCH /v1/me` | profil |
| `PUT/DELETE /v1/me/avatar` | avatar (multipart) |
| `POST /v1/me/password` | zmiana hasła |
| `POST /v1/me/mfa/totp/setup`, `/confirm`, `DELETE /v1/me/mfa/totp` | TOTP |
| `POST /v1/me/mfa/backup-codes` | nowe kody zapasowe |
| `POST /v1/me/passkeys/options`, `POST /v1/me/passkeys`, `GET /v1/me/passkeys`, `PATCH/DELETE /v1/me/passkeys/{id}` | passkeys |
| `GET /v1/me/sessions`, `DELETE /v1/me/sessions/{id}`, `DELETE /v1/me/sessions` | sesje |
| `GET /v1/me/devices`, `DELETE /v1/me/devices/{id}` | urządzenia |
| `GET /v1/me/subscription`, `POST /v1/me/subscription/checkout`, `POST /v1/me/subscription/portal` | subskrypcja |
| `POST /v1/billing/webhooks/{provider}` | webhook dostawcy płatności (podpis HMAC) |
| `GET /v1/plans` | plany i limity |
| `GET /v1/me/audit` | historia zdarzeń bezpieczeństwa |
| `POST /v1/me/export`, `GET /v1/me/export/{id}` | eksport RODO |
| `POST /v1/me/deletion`, `DELETE /v1/me/deletion` | usunięcie konta z karencją / anulowanie |
| `GET /v1/internal/accounts/{id}/entitlements` | limity planu dla usług (token usługowy) |
| `GET /health/live`, `/health/ready`, `/metrics` | operacyjne |

## Sync API (`https://sync.<domena>`)

| Metoda i ścieżka | Opis |
|---|---|
| `POST /chrome-sync/command/?client=…&client_id=…` | `ClientToServerMessage` → `ClientToServerResponse` (protobuf, `application/octet-stream`); ścieżkę `/command/` dokleja `components/sync/engine/sync_manager_impl.cc` do `sync_url` |
| `GET /v1/sync/status` | statystyki danych konta (liczba elementów per typ) — dla portalu |
| `DELETE /v1/sync/data` | wyczyszczenie danych z portalu |

## Cloud API (`https://cloud.<domena>`)

| Metoda i ścieżka | Opis |
|---|---|
| `POST /v1/uploads`, `HEAD/PATCH/DELETE /v1/uploads/{id}` | tus 1.0 (Core, Creation, Termination, Expiration) |
| `GET /v1/nodes/{id}/children`, `GET /v1/nodes/root` | przeglądanie |
| `POST /v1/folders` | nowy folder |
| `PATCH /v1/nodes/{id}` | zmiana nazwy, przeniesienie |
| `GET /v1/files/{id}/content` | pobranie (Range) |
| `GET /v1/files/{id}/versions`, `POST /v1/files/{id}/versions/{versionId}/restore` | wersje |
| `DELETE /v1/nodes/{id}` | do kosza |
| `GET /v1/trash`, `POST /v1/trash/{id}/restore`, `DELETE /v1/trash/{id}`, `DELETE /v1/trash` | kosz |
| `POST /v1/nodes/{id}/shares`, `GET /v1/nodes/{id}/shares`, `DELETE /v1/shares/{id}` | udostępnianie |
| `GET /v1/public/shares/{token}`, `POST /v1/public/shares/{token}/unlock`, `GET /v1/public/shares/{token}/items`, `GET /v1/public/shares/{token}/files/{fileId}/content`, `PUT …/files/{fileId}/content` (link `edit`, ADR-0037) | dostęp przez link |
| `GET /v1/usage` | zajętość i limit |
| `POST /v1/backups`, `GET /v1/backups`, `GET /v1/backups/{id}/content`, `DELETE /v1/backups/{id}` | kopie profilu |
| `POST /v1/internal/avatars` | upload avatara przez Account (token usługowy) |

## Assistant API (`https://assistant.<domena>`)

| Metoda i ścieżka | Opis |
|---|---|
| `GET /v1/assistant/models` | dostępne modele (serwerowe + z kluczy użytkownika) |
| `POST /v1/assistant/chat` | czat, odpowiedź `text/event-stream`: `meta`, `delta`, `error`, `done` |
| `POST /v1/assistant/tasks/{summarize|translate|explain}` | zadania na przekazanej treści (strumień) |
| `POST /v1/assistant/documents` | analiza dokumentu (PDF, DOCX, TXT, MD) |
| `GET/POST /v1/assistant/conversations`, `GET/PATCH/DELETE /v1/assistant/conversations/{id}` | historia |
| `GET/POST /v1/assistant/provider-keys`, `DELETE /v1/assistant/provider-keys/{id}` | własne klucze |
| `GET /v1/assistant/usage` | zużycie w okresie |

## Update Server (`https://update.<domena>`)

| Metoda i ścieżka | Opis |
|---|---|
| `POST /service/update2/json` | Omaha 4: `updatecheck`, `event`, `ping`; odpowiedź z podpisem CUP (`X-Cup-Server-Proof`) |
| `GET /v1/releases`, `POST /v1/releases`, `PATCH /v1/releases/{id}` | zarządzanie wydaniami (token CI) |
| `GET /linux/apt/…`, `GET /linux/rpm/…` | repozytoria pakietów (statyczne, podpis GPG) |

## Interfejsy Mojo przeglądarki (WebUI ↔ proces przeglądarki)

| Interfejs | Plik | Metody (skrót) |
|---|---|---|
| `nexus.mojom.AccountPageHandler` | `nexus/browser/ui/webui/account/account.mojom` | `GetAccountState`, `StartSignIn`, `SignOut`, `OpenAccountPortal` |
| `nexus.mojom.AssistantPageHandler` | `nexus/browser/ui/webui/assistant/assistant.mojom` | `ExtractActivePageContent`, `GetSettings`, `SetSettings`, `SaveNoteToCollection` |
| `nexus.mojom.WorkspacesPageHandler` | `nexus/browser/ui/webui/workspaces/workspaces.mojom` | `ListWorkspaces`, `SaveCurrentWindow`, `OpenWorkspace`, `DeleteWorkspace`, `RenameWorkspace` |
| `nexus.mojom.CollectionsPageHandler` | `nexus/browser/ui/webui/collections/collections.mojom` | `ListCollections`, `CreateCollection`, `AddActiveTab`, `AddNote`, `RemoveItem` |
| `nexus.mojom.CloudPageHandler` | `nexus/browser/ui/webui/cloud/cloud.mojom` | `GetAccessToken`, `UploadDownload`, `CreateProfileBackup` |
