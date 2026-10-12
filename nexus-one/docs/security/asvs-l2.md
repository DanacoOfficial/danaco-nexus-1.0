# OWASP ASVS 5.0 — poziom 2: stan zgodności

Rozdziały ASVS przypisane do mechanizmów i dowodów (testy, konfiguracja), przepisane 11.10.2026 według kodu po
ADR-0051 (konta wyłącznie w Nexus Home) i ADR-0041/0043 (Cloud i asystent wycofane). Stany: „dowód z <data>” =
wynik uruchomienia z tej daty, nie powtórzony; „nieaktualne” = mechanizm usunięty z Nexus One; „otwarte” = brak
dowodu. Uwierzytelnianie hasłem, MFA, passkeys i eksport danych realizuje Nexus Home i tam wymagają osobnych dowodów.

| Rozdział | Mechanizm | Dowód | Stan |
|---|---|---|---|
| V1 Kodowanie i sanityzacja | Zod na wejściu API `sync/` i serwera aktualizacji, Drizzle (zapytania parametryzowane), Lit bez `innerHTML` | testy walidacji (422) w integracji; Semgrep 0 (1.10, nakładka) | dowód z 1.10 |
| V2 Walidacja i logika biznesowa | limity Sync i raportów awarii, dzienny limit miejsca (`update-server`) | testy integracyjne `sync/` i serwera aktualizacji | dowód z 30.09–10.10; limity Cloud i asystenta nieaktualne |
| V3 Bezpieczeństwo frontendu WWW | CSP `default-src 'none'` na API, CSP stron WebUI + Trusted Types, HSTS, `nosniff`, `Referrer-Policy` | `nexus.conf`, `nexus_panel_ui.cc` | otwarte: CSP przy bramie Caddy; portale usunięte |
| V4 API i usługi WWW | Problem Details, OpenAPI jako kontrakt, CORS tylko origin stron WebUI Nexus | `home-contract.test.ts` (zgodność z umową Home) | dowód z 10.10 |
| V5 Obsługa plików | pliki przechowuje API Nexusa (ADR-0041); w Nexus One tylko most pobrań i przesyłanie tus | — | nie dotyczy Nexus One; skan i limity po stronie Nexusa |
| V6 Uwierzytelnianie | hasła, TOTP, passkeys i kody zapasowe zostały usunięte z Nexus One (ADR-0051); w Nexus Home ich nie ma (audyt 11.10, NH-007) | — | nieaktualne; otwarte w Nexus Home |
| V7 Sesje | token Home ważny 15 min, odświeżanie ok. 10 min z pytaniem `/api/dostep`; token odrzucony przez Home dostaje w Sync 401 `token_revoked` w ciągu minuty (`home-token.verifier.ts`); odbiorca back-channel logout (`POST /oauth2/backchannel-logout`: podpis JWKS Home, `iss`, `aud`, `events`, brak `nonce`, jednorazowość po `jti`) kończy sesję od razu | `home-plan.test.ts`, `backchannel-logout.test.ts` (napisane, nieuruchomione) | otwarte: nadawca w Home (W6) nie wysyła `logout_token` (NO-035) |
| V8 Autoryzacja | zakresy tokenów Home (`nexus.sync`), konto lokalne przypięte do `sub` Home | testy integracyjne `sync/` | dowód z 10.10 |
| V9 Tokeny samowystarczalne | weryfikacja JWT Home przez JWKS (ES256, `S/apps/api/src/home/home.client.ts`), `aud` `nexus-one-sync` | testy tokenów Home | dowód z 10.10 |
| V10 OAuth/OIDC | przeglądarka jako klient publiczny Home (`nexus-one-desktop`): PKCE S256, `state`, rotacja tokenu odświeżania, szyfrowanie OSCrypt, wymiana tokenu RFC 8693 w `sync/`; `nonce` jest wysyłany i sprawdzany w `id_token` po wymianie kodu (`nexus_oidc.cc:52,77`, `nexus_account_core.cc` `OnCodeExchanged`, NO-021) | `nexus_oidc_unittest`, `nexus_account_core_unittest`, `NexusAccountBrowserTest` (napisane, nieuruchomione po zmianie); `nexus-staging-smoke.py` 21/21 dotyczył stanu sprzed ADR-0051 | otwarte: uruchomienie testów, sprawdzenie na żywo po przejściu na Home |
| V11 Kryptografia | KEK dla sekretów w bazie, TLS 1.3, CUP P-256 (klucz 2), podpis pakietów OpenPGP, token odświeżania w OSCrypt | `nexus.conf`, testy CUP, `apt`/`dnf` z weryfikacją podpisu (1.10) | dowód z 1.10; otwarte: podpis kodu Authenticode (B-05), Developer ID (B-09) |
| V12 Komunikacja | TLS 1.3 na brzegu, HSTS preload | brama Caddy (repozytorium platformy) | poza zakresem tego repozytorium |
| V13 Konfiguracja | zmienne walidowane przy starcie, sekrety poza repozytorium, obrazy bez menedżerów pakietów, non-root | gitleaks 0, Trivy 0 High/Critical (30.09) | dowód z 30.09; Helm nieużywany (ADR-0040) |
| V14 Ochrona danych | usunięcie konta w Home kasuje od razu konto Nexus One ze wszystkimi danymi i dziennikiem audytowym (ADR-0070; kolejka Home, `POST /wewnetrzne/konta/{sub}/usun`); hasła w Sync tylko zaszyfrowane E2E | testy Sync; przebieg Home → Sync na przedsionku nie sprawdzony | otwarte: przebieg na żywo; eksport danych w Home (NH-016) |
| V15 Bezpieczne kodowanie i architektura | model zagrożeń, zależności bez znanych podatności | `threat-model.md`, osv-scanner 0 (30.09) | dowód z 30.09 |
| V16 Logowanie i obsługa błędów | pino JSON, bez sekretów w logach | redakcja w kolektorze OTel | dowód z 30.09; audyt zdarzeń bezpieczeństwa konta jest w Home |
| V17 WebRTC | — | nie dotyczy | — |

## Braki do domknięcia
- Portale Account, Cloud i asystenta nie istnieją (ADR-0043, ADR-0051); wyniki ZAP i CodeQL poniżej dotyczą stanu
  z 30.09–1.10 i tych portali.
- Podpis kodu instalatora Windows (BLOCKERS B-05); klucze CUP i OpenPGP są produkcyjne (ADR-0046).
- Strony WebUI mają dostęp do API Nexusa tylko przez listę dostępu CORS i tylko panele usług
  (ADR-0035, ADR-0045); zasady profilu z Nexusa stosowane są wyłącznie z odpowiedzi 200 o
  poprawnym kształcie (ADR-0048).
- ZAP baseline bramy portali (`localhost:8443`, po nagłówkach): 0 FAIL, 5 WARN (62 PASS) —
  `style-src 'unsafe-inline'` (style inline komponentów Lit/Design Systemu), brak COEP
  (portale ładują obrazy `blob:`/`data:`; COEP `require-corp` nie jest potrzebny bez
  `SharedArrayBuffer`), informacyjne „Modern Web Application”, „Storable but Non-Cacheable”
(zamierzone `Cache-Control: no-cache` dla `index.html`) i „Suspicious Comments” (jedno słowo-klucz w
zminifikowanej paczce portalu Account, `assets/index-*.js`). Przed nagłówkami: 8 WARN.
- CodeQL 2.x lokalnie (`javascript-security-and-quality`, Account/Cloud/Copilot; job `codeql` w CI
  każdego z tych repozytoriów, wymagany w ochronie gałęzi):
  - Account: `js/insufficient-password-hash` w `session-cookies.ts` — fałszywy alarm: HMAC-SHA256
    losowego tokenu odświeżania (256 bitów) jako token CSRF, nie skrót hasła (hasła: Argon2id).
    Pozostałe wyniki dotyczyły wygenerowanego raportu pokrycia (`coverage/`, wykluczony w CI).
  - Cloud: `js/type-confusion-through-parameter-tampering` — fałszywe alarmy: ciało PATCH tus
    przyjmuje wyłącznie parser `application/offset+octet-stream`, który zawsze daje `Buffer` (także
    pusty — test integracyjny potwierdza 204 bez zmiany offsetu), a awatary sprawdzają
    `Buffer.isBuffer` przed użyciem.
  - Copilot: `js/polynomial-redos` w `trimSlash` (`/\/+$/`) — zastąpione pętlą.
- CodeQL 2.27 dla C++ nakładki przeglądarki (1.10, `--build-mode=none`, zestaw
  `cpp-security-and-quality`): 0 wyników bezpieczeństwa; 36 uwag jakości to skutki trybu bez
  budowy (makra `TEST_F` jako „zmienne globalne”, funkcje Chromium bez definicji) — bez zmian.
- Semgrep (`p/default`, `p/typescript`, `p/nginx`), 30.09 po południu:
  - `gcm-no-tag-length` (service-kit `Keyring`, Cloud `openValue`, `openSegment`) — poprawione:
    odszyfrowanie wymaga pełnego 16-bajtowego tagu (skrócona koperta weryfikowała się krótszym
    tagiem); testy skróconych danych.
  - `github-actions-mutable-action-tag` — wszystkie akcje przypięte do SHA commitów, Dependabot
    aktualizuje SHA z komentarzem tagu.
  - `pnpm-*` — jawne `blockExoticSubdeps`, `minimumReleaseAge: 1440` (doba — tydzień blokował bieżące poprawki bezpieczeństwa w lockfile), `trustPolicy: no-downgrade`.
  - nginx `request-host-used` — `$host` przekazywany do API jest ograniczony `server_name`
    (nieznane hosty odrzuca `ssl_reject_handshake` serwera domyślnego); `header-redefinition` —
    zamierzone: lokalizacje portali powtarzają HSTS obok nagłówków CSP — fałszywe alarmy.
- Semgrep (`p/default`, `p/typescript`, `p/c`), 1.10 po południu, nowy kod: most otwartych kart
  i pasek adresu (`browser/ui/webui`), WebUI (`webui/src`), OAuth Nexus One Account (schemat `OAuth`
  w userinfo, `accountcapabilities:batchGet`): 0 wyników.
