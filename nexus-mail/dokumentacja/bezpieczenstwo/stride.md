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
| D | zalew żądań | limity płaszczyzny sterowania, `admin-api`, BFF i asystenta (W, ADR-0081); limity na brzegu w Caddy (P, F15) |
| E | eskalacja w portalu | macierz RBAC z testem wszystkich par, organizacja celu z danych celu, E2E odmowy (W, ADR-0025) |

## Konta i tokeny (Nexus Home, OIDC)

Konta, hasła, MFA i passkeys należą do Nexus Home (ADR-0031); Nexus Mail jest klientem OIDC i wystawia krótki token serwera poczty.

| | Zagrożenie | Kontrola |
|---|---|---|
| S | przejęcie konta | logowanie przez Home (zakres Home: hasło i drugi składnik); token Home sprawdzany (wystawca, odbiorca, zakres, klient) przy każdym żądaniu (W) |
| T | podmiana tokenu | token poczty ES256 z JWKS, krótki czas życia 5 minut, unieważnienie przez back-channel logout (W, ADR-0040) |
| R | brak śladu logowań | dziennik niepowodzeń i blokad serwera poczty (W, ADR-0093); ślad logowań kont w Home |
| I | tokeny o zbyt szerokim zasięgu | odbiorca `nexus-mail` i zakres `nexus.mail`; token usługowy webmaila dla stron rezerwacji otwiera tylko jedną trasę (W, ADR-0076) |
| D | zgadywanie i zalew żądań | limity 429 po osobie i po adresie klienta (W, ADR-0081); captcha przy rejestracji jest w Nexus Home, a Mail nie ma samoobsługowego zakładania skrzynek (ADR-0104); poczta bez limitów planu, zostają zabezpieczenia API i protokołu (ADR-0101) |
| E | zakresy administracyjne dla zwykłych kont | trasy administracyjne tylko z tokenem usługi; portal z macierzą RBAC (W, ADR-0025) |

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
| T | podmieniony obraz kontenera | obrazy przypięte do skrótu `@sha256` (W, ADR-0092); skany obrazów w bramce wydań za przełącznikiem (W, ADR-0095); nie ma CI (ADR-0038) |
| I | sekrety w historii | gitleaks w historii, `.gitleaksignore` z przeglądem (W); czyszczenie `.next/` z historii przed publikacją (P) |

## Ryzyka otwarte

- Szyfrowanie dysków (decyzja otwarta właściciela); opcja szyfrowania poczty kluczem osoby jest włączona w planie (ADR-0082). Kopii zapasowych nie ma (ADR-0034).
- E2E OpenPGP/S/MIME w klientach — P.
- Limity na brzegu (Caddy) i WAF — P (F15).
