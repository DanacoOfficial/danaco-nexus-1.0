# Plan fazy F14 — Bezpieczeństwo

Źródło wymagań: `docs/zlecenie.md` (F14): STRIDE, wdrożenia (DKIM…, szyfrowanie at rest, E2E, CSP nonce,
CSRF, nagłówki, audyt), skany (CodeQL, Semgrep, osv-scanner, Trivy, gitleaks, ZAP, open relay,
testssl.sh), dokumenty (Security Architecture, ASVS 5.0 L2, raport). Bramka: zero High/Critical, brak
open relay.

## Stan wdrożeń z wcześniejszych faz

| Obszar | Gdzie | Stan |
|---|---|---|
| DKIM RSA + Ed25519 z rotacją, SPF, DMARC, MTA-STS, TLS-RPT | płaszczyzna sterowania (F4) | wdrożone, testy |
| CSP z nonce, `frame-ancestors 'none'`, HSTS, COOP, Referrer-Policy | `@nexus-mail/bff`, `next.config.ts` (F6/F7) | wdrożone |
| CSRF (`x-requested-with` + `Origin`) dla zmian stanu | `crossSiteRejected` w BFF | wdrożone we wszystkich BFF |
| Sesje po stronie serwera, szyfrowane w Valkey, tokeny poza przeglądarką | ADR-0021 | wdrożone |
| HTML wiadomości: DOMPurify, pośrednik obrazów, sandbox | ADR-0020 | wdrożone |
| Audyt administratora | płaszczyzna sterowania, `admin-api` (także odmowy) | wdrożone |
| Prompt injection asystenta, akcje po potwierdzeniu | ADR-0024 | wdrożone, korpus w testach |
| RBAC portalu bez eskalacji | ADR-0025 | wdrożone, test wszystkich par |
| Szyfrowanie at rest, OpenPGP/S/MIME | ADR-0011 | do wdrożenia |

## Kolejność

1. Skany automatyczne wszystkich repozytoriów: gitleaks (historia), osv-scanner (zależności), Semgrep
   (reguły TypeScript/Node, OWASP), CodeQL (JavaScript/TypeScript), Trivy (obrazy i konfiguracja
   `nexus-mail-infra`), actionlint (workflowy). Wyniki w `docs/security/skany/`, każde High/Critical
   poprawione albo uzasadnione (fałszywy alarm z dowodem).
2. Testy dynamiczne na stosie deweloperskim: ZAP baseline na portalach (13100–13102), testssl.sh na
   listenerach TLS Stalwarta (12465, 12993, 12443), test open relay (SMTP 12525: brak przekazania do domen
   obcych bez uwierzytelnienia).
3. STRIDE per komponent (`docs/security/stride.md`) i Security Architecture; macierz ASVS 5.0 L2.
4. Szyfrowanie at rest (ADR-0011) — wolumeny i kopie; E2E (OpenPGP) w klientach.
