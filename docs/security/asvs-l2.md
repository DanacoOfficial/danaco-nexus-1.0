# OWASP ASVS 5.0 — poziom 2: stan zgodności

Rozdziały ASVS przypisane do mechanizmów i dowodów (testy, konfiguracja). „Częściowo” = część
wymagań rozdziału nie ma jeszcze dowodu; lista braków pod tabelą.

| Rozdział | Mechanizm | Dowód | Stan |
|---|---|---|---|
| V1 Kodowanie i sanityzacja | Zod na wejściu API, Drizzle (zapytania parametryzowane), Lit/React bez `innerHTML`, Markdown bez HTML | testy walidacji (422) w integracji; Semgrep 0 | spełnione |
| V2 Walidacja i logika biznesowa | limity (pliki, kolejki modeli, zaproszenia), idempotentne wysyłki tus | testy integracyjne Cloud/Copilot/Account | spełnione |
| V3 Bezpieczeństwo frontendu WWW | CSP `default-src 'none'` na API, CSP stron WebUI + Trusted Types, HSTS, `nosniff`, `Referrer-Policy` | `service-kit/http.ts`, `nexus.conf`, `nexus_panel_ui.cc` | częściowo: CSP portali za bramą |
| V4 API i usługi WWW | Problem Details, OpenAPI jako kontrakt, CORS tylko origin portalu | test kontraktu OpenAPI | spełnione |
| V5 Obsługa plików | skan ClamAV przed udostępnieniem, limity rozmiaru, `Content-Disposition` | testy Cloud (skan, 415/422) | spełnione |
| V6 Uwierzytelnianie | Argon2id, blokada po nieudanych próbach, TOTP, passkeys, kody zapasowe | testy Account (auth, MFA, WebAuthn) + E2E | spełnione |
| V7 Sesje | refresh rotowane z wykrywaniem ponownego użycia, cookie `HttpOnly/Secure/SameSite`, CSRF | testy Account, E2E (reload zachowuje sesję) | spełnione |
| V8 Autoryzacja | zakresy tokenów per usługa, właściciel zasobu w każdym zapytaniu, 404 dla obcych zasobów | testy „obce konto” (Cloud, Copilot, rodzina) | spełnione |
| V9 Tokeny samowystarczalne | JWT EdDSA, JWKS z rotacją, `aud` per usługa | testy tokenów i JWKS | spełnione |
| V10 OAuth/OIDC | PKCE S256, kody jednorazowe 60 s, dokładne `redirect_uri` | testy OAuth Account | spełnione |
| V11 Kryptografia | KEK dla sekretów w bazie, TLS 1.3, CUP P-256 | `nexus.conf`, testy CUP | częściowo: klucze produkcyjne (B-04) |
| V12 Komunikacja | TLS 1.3 na brzegu, HSTS preload | `nexus.conf` (`nginx -t`) | spełnione |
| V13 Konfiguracja | zmienne walidowane przy starcie, sekrety poza repozytorium, obrazy bez menedżerów pakietów, non-root | gitleaks 0, Trivy 0 High/Critical, Helm (read-only root) | spełnione |
| V14 Ochrona danych | eksport i usunięcie (RODO), czyszczenie Sync, hasła/passkeys tylko zaszyfrowane E2E | testy prywatności i Sync | spełnione |
| V15 Bezpieczne kodowanie i architektura | model zagrożeń, zależności bez znanych podatności | `threat-model.md`, osv-scanner 0 | spełnione |
| V16 Logowanie i obsługa błędów | pino JSON, audyt zdarzeń bezpieczeństwa, bez sekretów w logach/śladach | dziennik audytu, redakcja w kolektorze OTel | spełnione |
| V17 WebRTC | — | nie dotyczy | — |

## Braki do domknięcia
- CSP nagłówkiem dla portali serwowanych przez bramę (dziś tylko API i strony WebUI).
- Klucze produkcyjne CUP i podpisu kodu (BLOCKERS B-04, B-05).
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
