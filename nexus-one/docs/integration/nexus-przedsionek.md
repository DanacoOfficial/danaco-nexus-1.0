# Usługi Danaco Nexus dla Nexus One — przedsionek (stan 1.10.2026)

Źródło: wiadomość sesji Danaco Nexus z 1.10.2026; kontrakt: `docs/integracje/nexus-one.md`
na gałęzi `nexus-one/e1-oidc` repozytorium Nexusa (PR DanacoGroup/danaco-nexus#54, szkic, niescalony).
Wydanie przedsionka: 20261001-022627-1dd2200. Produkcja (`danaco-nexus.pl`) jeszcze bez E1.

| Element | Wartość |
|---|---|
| Wystawca (`iss`) | `https://test.danaco-nexus.pl` |
| Odkrywanie, JWKS | `/.well-known/openid-configuration`, `/.well-known/jwks.json` (ES256) — bez Basic Auth |
| OAuth | `/oauth/authorize` (PKCE S256), `/oauth/token`, `/oauth/userinfo`, `/oauth/revoke`, `/oauth/end-session` — bez Basic Auth |
| Powrót klientów | `nexus-one-desktop` → `/oauth/nexus-one/callback`; `nexus-one-android` → `/oauth/nexus-one/android` |
| Zasoby z Bearer (bez Basic Auth) | `GET /api/nexus-one/uprawnienia`; `/api/conversations*`; `/api/runs/{id}`, `/api/runs/{id}/events` (SSE: `run.started` → `text.delta` → `run.completed`); `/api/cloud/*` |
| Pozostałe `/api/*` | wymagają hasła przedsionka |
| Usługi Nexus One na przedsionku | `/nexus-one/sync/*` → 127.0.0.1:8970, `/nexus-one/update/*` → 127.0.0.1:8971 (bez Basic Auth, bez kompresji; `/wewnetrzne/*` → 404). 1.10: Sync nie działa (502) |
| Access token | `aud` `["nexus-api","nexus-one-sync"]`, 15 min; z `resource=nexus-one-sync` → `aud` `nexus-one-sync`, `scope` `nexus.sync` |
| Usunięcie konta | Nexus woła `POST http://127.0.0.1:8970/wewnetrzne/konta/<sub>/usun` z nagłówkiem `X-Nexus-One-Sekret` (sekret: `/danaco-projects/danaco-nexus-1.0/nexus/przedsionek/konfiguracja/nexus-one-sync-sekret`) |
| Baza testowa Sync | `nexus_one_sync_test`, dostęp `/etc/danaco/nexus-one/sync-db-test.env` |
| Konto bez planu płatnego | `nexus_active=false`, 402 `{"kod":"wymagana_usluga_nexus"}` na rozmowach i chmurze |
| Chmura na przedsionku | `/api/cloud/*` → 502 (przedsionek bez podpiętej chmury) |

Uwaga: porty 8970/8971 przedsionka są punktami usług Nexus One uzgodnionymi z obszarem
`/danaco/nexus-one1`; ten obszar (budowa równoległa do pierwszego wydania) nie zajmuje ich bez
uzgodnienia — własny serwer Sync testuje lokalnie albo na osobnym porcie.
