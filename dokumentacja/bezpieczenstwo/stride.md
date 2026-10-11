# Model zagrożeń STRIDE — Nexus Mail

Stan: 2026-09-30. Granice zaufania: Internet ↔ Caddy (TLS) ↔ usługi na 127.0.0.1 / sieć wewnętrzna;
przeglądarka ↔ BFF; usługi ↔ dostawcy modeli; Stalwart ↔ inne serwery SMTP. Oznaczenia: **W** — wdrożone
i przetestowane, **P** — planowane (faza), **R** — ryzyko przyjęte z uzasadnieniem.

## Webmail, Account Center, portal administratora (BFF Next.js)

| | Zagrożenie | Kontrola |
|---|---|---|
| S | kradzież sesji, podszycie się pod stronę | ciasteczko `__Host-`, HttpOnly, Secure, SameSite=Lax; sesja po stronie serwera, szyfrowana AES-256-GCM z pełnym znacznikiem (W, ADR-0021); PKCE + `state` + `nonce` (W) |
| T | CSRF zmieniający dane | `x-requested-with: nexus` + zgodny `Origin` dla każdej zmiany stanu (W, `crossSiteRejected`) |
| R | zaprzeczenie działań administratora | audyt w płaszczyźnie sterowania i `admin-api`, także odmów (W, ADR-0025) |
| I | wyciek tokenów do JavaScriptu, XSS z treści poczty | tokeny tylko na serwerze (W); HTML poczty: DOMPurify, iframe sandbox z CSP, pośrednik obrazów (W, ADR-0020); CSP z nonce i `strict-dynamic` (W) |
| D | zalew żądań | limity w Account Center (W), limity asystenta (W); limity na brzegu w Caddy (P, F15) |
| E | eskalacja w portalu | macierz RBAC z testem wszystkich par, organizacja celu z danych celu, E2E odmowy (W, ADR-0025) |

## Nexus Accounts (OIDC)

| | Zagrożenie | Kontrola |
|---|---|---|
| S | przejęcie konta | Argon2id, MFA (TOTP, passkeys z pełną ceremonią WebAuthn), wymuszanie MFA przez organizację (W, F5) |
| T | podmiana sekretów w bazie | sekrety (TOTP, klucze) w AES-256-GCM z danymi powiązanymi i pełnym znacznikiem (W) |
| R | brak śladu logowań | dziennik zdarzeń bezpieczeństwa per użytkownik (W) |
| I | tokeny o zbyt szerokim zasięgu | wskaźniki zasobów RFC 8707: osobny odbiorca i zakres dla poczty, kont, płaszczyzny sterowania, asystenta, portalu (W) |
| D | zgadywanie haseł | limity i blokady, captcha przy rejestracji (W) |
| E | zakresy administracyjne dla zwykłych kont | `accounts:admin`/`mail:admin` tylko z rolą `admin` (W, `grantableScopes`) |

## Płaszczyzna sterowania i Stalwart

| | Zagrożenie | Kontrola |
|---|---|---|
| S | podszycie się pod nadawcę domeny | DKIM RSA + Ed25519 z rotacją, SPF, DMARC, MTA-STS, TLS-RPT (W, F4) |
| S | fałszywe webhooki | podpis HMAC webhooków Stalwarta (W) |
| T | open relay | przekazanie tylko po uwierzytelnieniu (test — `dokumentacja/bezpieczenstwo/skany/open-relay.md`) |
| I | przechwycenie poczty w transporcie | TLS 1.2+/1.3 na wszystkich listenerach (test — `testssl.sh`), MTA-STS (W) |
| D | zalew webhooków | limit ciała 8 MB, błędy parsera jako 4xx (W) |
| E | usługa z nadmiernymi uprawnieniami | tokeny usług (`SERVICE_TOKENS`) i zakres `mail:admin`; klucz API Stalwarta tylko w płaszczyźnie sterowania (W) |

## Asystent

| | Zagrożenie | Kontrola |
|---|---|---|
| T | prompt injection w poczcie | treść jako dane w ogranicznikach z losowym znacznikiem, zamknięty schemat akcji, akcje po potwierdzeniu, korpus prób w testach, E2E (W, ADR-0024) |
| I | wyciek poczty do asystenta | tylko na jawne żądanie, rozmowa incognito w asystencie Nexusa, treść jako dane, E2E nie opuszcza urządzenia (W/P) |
| I | treść w logach | logi zawierają tylko rozmiary i wynik (W, sprawdzone w E2E) |
| D | koszty i przeciążenie | limit per użytkownik, limit wejścia i wyjścia (W) |

## Łańcuch dostaw i repozytoria

| | Zagrożenie | Kontrola |
|---|---|---|
| T | przejęty pakiet npm | `minimumReleaseAge` 1 dzień, `blockExoticSubdeps`, `trustPolicy: no-downgrade` z przeglądanymi wyjątkami, lockfile z sumami (W) |
| T | przejęta akcja CI | akcje przypięte do SHA (W) |
| I | sekrety w historii | gitleaks w historii, `.gitleaksignore` z przeglądem (W); czyszczenie `.next/` z historii przed publikacją (P) |

## Ryzyka otwarte

- Szyfrowanie at rest poczty i kopii (ADR-0011) — P (F14/F15).
- E2E OpenPGP/S/MIME w klientach — P.
- Limity na brzegu (Caddy) i WAF — P (F15).
