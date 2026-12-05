<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/security/asvs-5.0-l2.md -->
<!-- Responsibility:   Documents asvs-5.0-l2.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — OWASP ASVS 5.0 poziom 2 — macierz zgodności

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | OWASP ASVS 5.0 poziom 2 — macierz zgodności |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Ocenia zgodność Nexus Mail z rozdziałami OWASP ASVS 5.0 poziomu 2 i wskazuje braki do zamknięcia. |
| **Zakres** | ocena rozdziałów V1 do V17 z dowodem w kodzie i testach, braki do zamknięcia |
| **Poza zakresem** | model zagrożeń — [STRIDE](stride.md); wyniki skanów — [Bezpieczeństwo](README.md); konta i drugi składnik — Nexus Home |
| **Dokument nadrzędny** | [Bezpieczeństwo](README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](README.md) · [STRIDE](stride.md) · Rejestr blokad |
| **Źródła normatywne** | kod w `serwer/`, `asystent/`, `administracja/`, `aplikacja/` · [Rejestr decyzji](../../../adr/nexus-mail/README.md) |
| **Zasada nadrzędna** | Rozdział bez dowodu w kodzie albo testach nie jest oceniony jako spełniony. |

---

## Spis treści

1. [Zasady oceny](#1-zasady-oceny)
2. [Macierz zgodności](#2-macierz-zgodności)
3. [Braki do zamknięcia](#3-braki-do-zamknięcia)

---

## 1. Zasady oceny

Ocena z 2026-09-30, poprawiona 2026-10-12 o zmiany architektury: konta, drugi składnik logowania, passkeys i captcha są w Nexus Home
([ADR-0031](../../../adr/nexus-mail/0031-accounts-nexus-home.md)), Nexus Mail ich nie realizuje; nie ma CI ([ADR-0038](../../../adr/nexus-mail/0038-check-local-instead-ci.md)).
Ocena jest na poziomie rozdziałów ASVS; szczegółowe wymagania z brakami wypisano pod tabelą.

Oznaczenia: **spełnione** (dowód w kodzie i testach), **częściowo**, **nie dotyczy**.

---

## 2. Macierz zgodności

| Rozdział | Stan | Dowód |
|---|---|---|
| V1 Encoding and Sanitization | spełnione | HTML poczty: DOMPurify, piaskownica ramki i CSP ([ADR-0020](../../../adr/nexus-mail/0020-rendering-html.md)); React bez `dangerouslySetInnerHTML` poza skryptem motywu z nonce; zapytania SQL parametryzowane |
| V2 Validation and Business Logic | spełnione | walidacja zod na wejściu każdej usługi i konfiguracji; limity zasobów samoobsługi i asystenta |
| V3 Web Frontend Security | spełnione | CSP z nonce i `strict-dynamic`, `frame-ancestors 'none'`, HSTS, COOP, `nosniff`, `Referrer-Policy: no-referrer`; ciasteczka `__Host-` |
| V4 API and Web Service | spełnione | RFC 9457 bez ujawniania szczegółów; ochrona przed CSRF (`x-requested-with` i `Origin`); listy dozwolonych ścieżek w proxy BFF |
| V5 File Handling | częściowo | załączniki przez upload JMAP (Stalwart) z limitem; skan antywirusowy clamd w stosie — do spięcia z przepływem załączników |
| V6 Authentication | częściowo | logowanie kontem Nexus Home (OIDC, PKCE); hasła, drugi składnik, passkeys i captcha należą do Home; po stronie Nexus Mail: limity tempa i blokada tokenów ([ADR-0081](../../../adr/nexus-mail/0081-limits-pace-tasks-and-address-client.md)), dziennik niepowodzeń ([ADR-0093](../../../adr/nexus-mail/0093-log-security-server-mail.md)) |
| V7 Session Management | spełnione | sesje po stronie serwera, szyfrowane (AES-256-GCM, pełny znacznik), rotacja refresh tokenów, krótkie sesje administratorów (1 dzień) |
| V8 Authorization | spełnione | zakresy per zasób (RFC 8707), RBAC portalu z testem wszystkich par i granicą organizacji, test end-to-end odmowy |
| V9 Self-contained Tokens | spełnione | JWT `at+jwt` ES256, weryfikacja wystawcy, odbiorcy, typu i czasu (`jose`) we wszystkich serwerach zasobów |
| V10 OAuth and OIDC | spełnione | PKCE S256 dla wszystkich klientów, `state` i `nonce`, dokładne adresy przekierowań, klienci natywni według RFC 8252 |
| V11 Cryptography | spełnione | AES-256-GCM z losowym nonce i pełnym znacznikiem, ES256, DKIM Ed25519 i RSA, losowość z `crypto.randomBytes` |
| V12 Secure Communication | częściowo | TLS na listenerach Stalwarta (testssl.sh), MTA-STS; TLS i nagłówki na brzegu (Caddy) należą do platformy |
| V13 Configuration | spełnione | konfiguracja przez zmienne środowiskowe walidowane zod przy starcie; sekrety wskazywane nazwą zmiennej; polityki łańcucha dostaw pnpm; obrazy przypięte do skrótu ([ADR-0092](../../../adr/nexus-mail/0092-password-valkey-and-images-after-shortcut.md)); nie ma CI, a skany są w kontroli wydań za przełącznikiem ([ADR-0095](../../../adr/nexus-mail/0095-scans-in-checks-releases.md)) |
| V14 Data Protection | częściowo | logi bez treści i danych osobowych (sprawdzone testami); szyfrowanie poczty kluczem osoby na jej życzenie ([ADR-0082](../../../adr/nexus-mail/0082-encryption-mail-on-zyczenie-people.md)); dysk serwera nie jest szyfrowany (decyzja właściciela); kopii zapasowych nie ma ([ADR-0034](../../../adr/nexus-mail/0034-without-helm-terraform-and-backup.md)); dane konta usuwane od razu ([ADR-0102](../../../adr/nexus-mail/0102-deletion-accounts-home.md)) |
| V15 Secure Coding and Architecture | spełnione | [STRIDE](stride.md), ADR dla decyzji bezpieczeństwa, skany gitleaks, osv-scanner, Semgrep i CodeQL |
| V16 Security Logging and Error Handling | spełnione | logi JSON, audyt administratora z odmowami, błędy bez komunikatów wyjątków |
| V17 WebRTC | nie dotyczy | produkt nie używa WebRTC |

---

## 3. Braki do zamknięcia

| Rozdział | Brak |
|---|---|
| V5 | skan antywirusowy załączników (clamd) w ścieżce uploadu i odbioru |
| V12 | TLS i nagłówki na brzegu — po stronie serwera Caddy platformy |
| V14 | rotacja kluczy |
| V6 | drugi składnik, passkeys i captcha — zakres Nexus Home |

---

*Koniec dokumentu. OWASP ASVS 5.0 poziom 2 — macierz zgodności — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
