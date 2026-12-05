<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0019-browser-authentication.md -->
<!-- Responsibility:   Documents 0019-browser-authentication.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w części (2026-09-29): punkty Gaia i wbudowana konfiguracja obowiązują; autoryzację w portalu zastąpiło logowanie kontem Nexus Home ([Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md), [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md)) |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Ustala, że przeglądarka loguje się przez punkty OAuth zgodne z formatem Gaia i wbudowaną konfigurację Gaia, dzięki czemu silnik Sync działa bez zmian. |
| **Zakres** | wybór wariantu, punkty fasady, zakresy tokenu, wbudowana konfiguracja Gaia, wstrzyknięcie konta do przeglądarki |
| **Poza zakresem** | logowanie użytkownika — [Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md); tokeny — [Tokeny dostępu i sesje fasady konta](0015-auth-tokens.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Tokeny dostępu i sesje fasady konta](0015-auth-tokens.md) · [Nexus Sync](../../architecture/nexus-one/sync.md) |
| **Źródła normatywne** | `sync/apps/api/src/oauth/oauth.controller.ts` · `sync/apps/api/src/tokens/tokens.service.ts` · `przegladarka/services/gaia_config.cc` · `przegladarka/patches/030-services.patch` |
| **Zasada nadrzędna** | Silnik Sync, odświeżanie tokenów i obsługa błędów uwierzytelnienia pozostają kodem upstream Chromium. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Rozważane warianty](#2-rozważane-warianty)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Silnik Sync (`components/sync/service/sync_auth_manager.cc`) pobiera token dostępu od `IdentityManager` dla konta
podstawowego (`ConsentLevel::kSync`). `IdentityManager` odświeża tokeny przez
`google_apis/gaia/oauth2_access_token_fetcher_impl.cc` (POST z `client_id`, `client_secret`, `grant_type=refresh_token`,
`refresh_token` i `scope`; odpowiedź JSON z `access_token`, `expires_in` i `id_token`), a dane konta pobiera z
`oauth_user_info_url`. Adresy te, adres Sync i identyfikatory klienta OAuth nadpisuje konfiguracja Gaia
(`google_apis/gaia/gaia_config.h`, `gaia_urls.cc`, `api_key_cache.cc`).

---

## 2. Rozważane warianty

| Kryterium | A. Łatka `SyncAuthManager` i własne konto | B. Punkty zgodne z Gaia i wbudowana konfiguracja | C. Własny silnik Sync |
|---|---|---|---|
| Zmiany w kodzie Chromium | średnie (uwierzytelnianie, konto podstawowe, interfejs logowania) | małe: wbudowana konfiguracja Gaia i logowanie Nexus | bardzo duże |
| Silnik Sync, odświeżanie tokenów, stany błędów | częściowo własne | niezmienione | własne |
| Ryzyko przy aktualizacji Chromium | średnie | niskie (klucze konfiguracji stabilne od lat) | wysokie |
| Przechowywanie tokenu odświeżania | własne | `ProfileOAuth2TokenService` z OSCrypt | własne |

---

## 3. Decyzja

Wybrano wariant „Punkty zgodne z Gaia i wbudowana konfiguracja”.

1. Fasada konta udostępnia punkty w formacie Gaia dla klienta publicznego przeglądarki (RFC 8252, PKCE):
   `POST /oauth2/v4/token` (wymiana tokenu Nexus Home według RFC 8693 i `refresh_token`; dawny `authorization_code` usunięto razem z autoryzacją w portalu),
   `GET /oauth2/v1/userinfo`, `GET /oauth2/v2/tokeninfo`, `POST /oauth2/revoke` i `POST /v1/accountcapabilities::batchGet`.
2. Zakresy trafiają do odbiorców tokenu: `https://www.googleapis.com/auth/chromesync` i `nexus.sync` dają `aud=sync`,
   `nexus.cloud` daje `aud=cloud`, `nexus.assistant` daje `aud=assistant`, `nexus.account` daje `aud=account`.
3. Wbudowana konfiguracja Gaia (łatka w `GaiaConfig::GetInstance`, plik `przegladarka/services/gaia_config.cc`): bez
   parametru `--gaia-config` wczytywany jest zasób `nexus_gaia_config.json` generowany z argumentów GN
   (`nexus_account_origin`, `nexus_sync_url`). Zasób zawiera `oauth2_token_url`, `oauth2_token_info_url`,
   `oauth_user_info_url`, `oauth2_revoke_url`, `sync_url`, identyfikator klienta publicznego i adresy logowania
   wskazujące strony Nexus.
4. Konto trafia do przeglądarki przez `AccountsMutator::AddOrUpdateAccount` i
   `PrimaryAccountMutator::SetPrimaryAccount(kSync)`; identyfikator Gaia konta jest identyfikatorem konta Nexus Home.
5. Chromium pozwala zalogować przeglądarkę tylko wtedy, gdy skonfigurowano wszystkich klientów OAuth
   (`HasOAuthClientConfigured()`: główny, `REMOTING` i `REMOTING_HOST`); wbudowana konfiguracja ustawia wszystkich trzech
   na klienta publicznego przeglądarki, inaczej `SetPrimaryAccount` zwraca `kSigninNotAllowed`.

---

## 4. Konsekwencje

- Sync, odświeżanie tokenów, obsługa błędów uwierzytelnienia i szyfrowanie tokenu odświeżania działają kodem upstream.
- Te same punkty obsługują przeglądarkę na wszystkich platformach.
- Punkty muszą zachować format Gaia: test kontraktowy sprawdza odpowiedzi parsowane tak, jak robi to
  `oauth2_access_token_fetcher_impl.cc`.
- Odrzucenie konta głównego jest logowane komunikatem `Nexus sign-in: primary account refused`.

---

*Koniec dokumentu. Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
