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
| Usługi Nexus One na przedsionku (od 07.10.2026) | `/nexus-one2/konto/*` → 127.0.0.1:8980, `/nexus-one2/sync/*` → 8981, `/nexus-one2/update/*` → 8982 (stos `nexus-one@przedsionek`, bez Basic Auth, bez kompresji; `/wewnetrzne/*` → 404); dawny tor `/nexus-one/*` (8970/8971) usunięty, brama zwraca 404 |
| Access token | `aud` `["nexus-api","nexus-one-sync"]`, 15 min; z `resource=nexus-one-sync` → `aud` `nexus-one-sync`, `scope` `nexus.sync` |
| Usunięcie konta | Nexus woła `POST http://127.0.0.1:8981/wewnetrzne/konta/<sub>/usun` z nagłówkiem `X-Nexus-One-Sekret` (sekret: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/config/nexus-one-sync-sekret`) |
| Konto bez planu płatnego | `nexus_active=false`, 402 `{"kod":"wymagana_usluga_nexus"}` na rozmowach i chmurze |
| Chmura na przedsionku | `/api/cloud/*` → 502 (przedsionek bez podpiętej chmury) |

Baza Sync przedsionka: PostgreSQL stosu (`nexus-one/przedsionek/postgres`); dawna baza `nexus_one_sync_test`
w klastrze Nexusa należała do usuniętego toru 8970.
