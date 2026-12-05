<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0021-authentication-clients-web.md -->
<!-- Responsibility:   Documents 0021-authentication-clients-web.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0021. Uwierzytelnianie aplikacji web: BFF z proxy JMAP

| | |
|---|---|
| **Status** | przyjęta; dostawca tożsamości i tokeny zmienione przez ADR-0031 (Nexus Home, token poczty z płaszczyzny sterowania) |
| **Data** | 2026-09-30 |
| **Dotyczy** | `aplikacja/apps/web`, `apps/account-center`, `nexus-mail-admin`, `@nexus-mail/jmap-client` |

## Kontekst

Webmail, Account Center i panel administratora logują się przez Nexus Accounts (OIDC, kod
autoryzacyjny + PKCE, ADR-0008). Webmail rozmawia ze Stalwartem przez JMAP, który wymaga nagłówka
`Authorization: Bearer <token>`. Treść poczty jest wrażliwa, a webmail renderuje obcy HTML (ADR-0020):
token dostępny dla JavaScriptu strony byłby pierwszym celem ataku XSS. Przeglądarkowe `EventSource`
i `WebSocket` nie wysyłają nagłówka `Authorization`.

## Rozważone warianty

| Kryterium | SPA z tokenem w pamięci przeglądarki | BFF: sesja w ciasteczku, serwer Next.js pośredniczy w JMAP | Ciasteczko sesyjne Stalwarta |
|---|---|---|---|
| Token dostępny dla skryptów strony | tak (kradzież przez XSS) | nie (tylko po stronie serwera) | nie |
| Odświeżanie tokenu | w przeglądarce, refresh token w JS | na serwerze, refresh token w zaszyfrowanej sesji | brak integracji z OIDC Nexus |
| Push (SSE) z nagłówkiem autoryzacji | wymaga `fetch` + ręczne SSE | proxy strumieniuje SSE z tej samej domeny | tak |
| Dodatkowe opóźnienie | brak | jeden przeskok w sieci lokalnej (ta sama maszyna/klaster) | brak |
| Zgodność z CSP `connect-src 'self'` | wymaga domeny Stalwarta | tak | wymaga domeny Stalwarta |

## Decyzja

**Warstwa serwerowa klienta (BFF).** Każda aplikacja web ma trasy serwerowe Next.js:

- `/auth/login` — PKCE (S256), `state`, `nonce` w podpisanym ciasteczku krótkotrwałym; przekierowanie do
  Nexus Accounts z zasobami `urn:nexus:mail` i `urn:nexus:accounts`.
- `/auth/callback` — wymiana kodu, weryfikacja `id_token` (JWKS, `nonce`, `aud`, `iss`), zapis sesji.
- Sesja: ciasteczko `__Host-nm_session` (`HttpOnly`, `Secure`, `SameSite=Lax`, ścieżka `/`) z
  identyfikatorem; tokeny (dostępu per zasób, odświeżania) w Valkey, zaszyfrowane AES-256-GCM.
- `/api/jmap/*` — proxy JMAP: dołącza token `urn:nexus:mail`, odświeża go przed wygaśnięciem,
  przekazuje odpowiedzi strumieniowo (także `text/event-stream` dla push i blobów).
- Ochrona CSRF: zapytania zmieniające stan wymagają nagłówka `X-Requested-With: nexus` (nie da się go
  wysłać z formularza obcej strony) oraz zgodności `Origin`; ciasteczko `SameSite=Lax`.
- `/auth/logout` — RP-initiated logout w Nexus Accounts i usunięcie sesji.

`@nexus-mail/jmap-client` działa bez zmian: aplikacja web wskazuje `sessionUrl` proxy i
`sameOrigin: true`, więc wszystkie adresy sesji (API, upload, download, event source) trafiają do
proxy; nagłówek autoryzacji dokłada serwer. Aplikacje desktop (Tauri) i mobilne (Expo) są
klientami publicznymi OIDC z tokenem w sejfie systemowym (Keychain, DPAPI, libsecret, Keystore) i
wysyłają go bezpośrednio do Stalwarta.

## Konsekwencje

- Przejęcie strony przez XSS nie daje tokenu; ogranicza się do działań w czasie trwania karty,
  dodatkowo ograniczonych przez CSP (ADR-0020).
- Proxy jest bezstanowe poza Valkey — skaluje się poziomo razem z aplikacją Next.js.
- Limity rozmiaru uploadu obowiązują także w proxy (przekazuje strumień bez buforowania).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
