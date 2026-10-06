---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0019. Uwierzytelnianie przeglądarki: endpointy OAuth2 zgodne z Gaia i wbudowana konfiguracja Gaia

## Kontekst i problem

Silnik Sync (`components/sync/service/sync_auth_manager.cc`) pobiera token dostępu od `IdentityManager`
dla konta podstawowego (`ConsentLevel::kSync`). `IdentityManager` odświeża tokeny przez
`google_apis/gaia/oauth2_access_token_fetcher_impl.cc` (POST `client_id`, `client_secret`,
`grant_type=refresh_token`, `refresh_token`, `scope`; odpowiedź JSON `access_token`, `expires_in`,
`id_token`), a dane konta pobiera z `oauth_user_info_url`. Adresy te, adres Sync i identyfikatory klienta
OAuth można nadpisać konfiguracją Gaia (`google_apis/gaia/gaia_config.h`, `google_apis/gaia/gaia_urls.cc`
`InitializeFromConfig`, `google_apis/api_key_cache.cc`).

## Rozważane warianty

| Kryterium | A. Łatka `SyncAuthManager` + własne konto | B. Endpointy zgodne z Gaia + wbudowana konfiguracja | C. Własny silnik Sync |
|---|---|---|---|
| Zmiany w kodzie Chromium | średnie (auth, konto podstawowe, UI logowania) | małe: wczytanie wbudowanej konfiguracji Gaia, UI logowania Nexus | bardzo duże |
| Silnik Sync, odświeżanie tokenów, stany błędów | częściowo własne | niezmienione (upstream) | własne |
| Ryzyko przy aktualizacji Chromium | średnie | niskie (klucze konfiguracji są stabilne od lat) | wysokie |
| Przechowywanie refresh tokenu | własne | `ProfileOAuth2TokenService` z OSCrypt (upstream) | własne |

## Decyzja

Wariant B.

1. **Nexus Account jest serwerem autoryzacji OAuth 2.1 dla klienta „nexus-browser”** (klient publiczny
   z PKCE, RFC 8252):
   - `GET /oauth2/authorize` — logowanie w portalu (hasło, MFA, passkey, SSO), zgoda, kod jednorazowy;
   - `POST /oauth2/v4/token` — `authorization_code` (+ `code_verifier`) i `refresh_token`, format
     odpowiedzi zgodny z Gaia (`access_token`, `expires_in`, `token_type`, `refresh_token`, `id_token`);
   - `GET /oauth2/v1/userinfo`, `GET /oauth2/v2/tokeninfo`, `POST /oauth2/revoke`.
   Refresh token przeglądarki należy do sesji konta (ADR-0015: rotacja, wykrywanie ponownego użycia;
   rotacja przy każdej wymianie wyłączona dla klienta przeglądarki, bo `ProfileOAuth2TokenService` nie
   zapisuje nowego refresh tokenu z odpowiedzi — ważność sesji i unieważnianie działają bez zmian).
2. **Zakresy → odbiorcy tokenu**: `https://www.googleapis.com/auth/chromesync` → `aud=sync`,
   `nexus.cloud` → `aud=cloud`, `nexus.assistant` → `aud=assistant`, `openid email profile` → userinfo.
3. **Wbudowana konfiguracja Gaia** (łatka `GaiaConfig::GetInstance`): gdy brak `--gaia-config`, wczytywany
   jest zasób `nexus_gaia_config.json` generowany z argumentów GN `nexus_account_origin` i
   `nexus_sync_url`; zawiera `oauth2_token_url`, `oauth2_token_info_url`, `oauth_user_info_url`,
   `oauth2_revoke_url`, `sync_url`, `GOOGLE_CLIENT_ID_MAIN`, `GOOGLE_CLIENT_SECRET_MAIN` (identyfikator
   klienta publicznego Nexus, sekret pusty/publiczny) oraz adresy logowania Google ustawione na strony Nexus.
4. **Logowanie w przeglądarce**: `nexus://nexus-account` otwiera kartę `…/oauth2/authorize`; po zalogowaniu
   serwer przekierowuje na `…/browser-signin/complete?code=…`; `NexusSigninTabHelper`
   (WebContentsObserver) przechwytuje kod, wymienia go na refresh token i wstrzykuje konto przez
   `AccountsMutator::AddOrUpdateAccount` + `PrimaryAccountMutator::SetPrimaryAccount(kSync)`
   (`components/signin/public/identity_manager/`). Identyfikator Gaia konta = identyfikator konta Nexus.

## Konsekwencje

- Dobre: Sync, odświeżanie tokenów, obsługa błędów uwierzytelnienia i szyfrowanie refresh tokenu działają
  kodem upstream; bramka F5 (dwa profile synchronizują dane) nie wymaga zmian silnika Sync.
- Dobre: te same endpointy obsługują przeglądarkę na wszystkich platformach.
- Złe: endpointy muszą zachować format Gaia (test kontraktowy w `nexus-account` z odpowiedziami parsowanymi
  tak, jak robi to `oauth2_access_token_fetcher_impl.cc`).

## Uzupełnienie 2026-09-30 (wykryte w E2E F14)

- Chromium pozwala zalogować przeglądarkę (DICE, preferencja `signin.allowed`) tylko wtedy, gdy
  skonfigurowani są **wszyscy** klienci OAuth (`google_apis::HasOAuthClientConfigured()`: MAIN,
  REMOTING, REMOTING_HOST). Wbudowana konfiguracja Gaia ustawia więc wszystkich trzech na publiczny
  klient przeglądarki; bez tego wymiana kodu przechodziła, a `SetPrimaryAccount` zwracał
  `kSigninNotAllowed`. Testy: `NexusGaiaConfigTest`, `IdentityAndSyncUseNexusServices`.
- Żądanie autoryzacji idzie na origin portalu (ADR-0023, uzupełnienie), kod i tokeny — na origin
  Account.
- Odrzucenie konta głównego jest logowane (`Nexus sign-in: primary account refused`).
