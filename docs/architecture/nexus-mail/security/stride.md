<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/security/stride.md -->
<!-- Responsibility:   Documents stride.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Model zagrożeń STRIDE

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
| **Tytuł** | Model zagrożeń STRIDE |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zestawia zagrożenia dla granic zaufania Nexus Mail według modelu STRIDE wraz z kontrolami i ryzykami otwartymi. |
| **Zakres** | webmail, Account Center i portal, konta i tokeny, płaszczyzna sterowania i Stalwart, asystent, łańcuch dostaw, ryzyka otwarte |
| **Poza zakresem** | wyniki skanów — [Bezpieczeństwo](README.md); macierz wymagań — [ASVS](asvs-5.0-l2.md) |
| **Dokument nadrzędny** | [Bezpieczeństwo](README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](README.md) · [ASVS](asvs-5.0-l2.md) · [Architektura](../architecture/README.md) |
| **Źródła normatywne** | kod w `serwer/`, `asystent/`, `administracja/`, `aplikacja/` · [Rejestr decyzji](../../../adr/nexus-mail/README.md) |
| **Zasada nadrzędna** | Kontrola oznaczona jako wdrożona musi mieć dowód w kodzie albo teście. |

---

## Spis treści

1. [Granice zaufania](#1-granice-zaufania)
2. [Webmail, Account Center, portal administratora (BFF Next.js)](#2-webmail-account-center-portal-administratora-bff-nextjs)
3. [Konta i tokeny (Nexus Home, OIDC)](#3-konta-i-tokeny-nexus-home-oidc)
4. [Płaszczyzna sterowania i Stalwart](#4-płaszczyzna-sterowania-i-stalwart)
5. [Asystent](#5-asystent)
6. [Łańcuch dostaw i repozytoria](#6-łańcuch-dostaw-i-repozytoria)
7. [Ryzyka otwarte](#7-ryzyka-otwarte)

---

## 1. Granice zaufania

Stan: 2026-10-12 (pierwsza wersja 2026-09-30). Granice zaufania: Internet i Caddy (TLS) i usługi na 127.0.0.1 i w sieci wewnętrznej; przeglądarka i BFF; asystent i asystent Nexusa;
Stalwart i inne serwery SMTP; Nexus Home i control-plane (pętla zwrotna).
Oznaczenia: **W** — wdrożone i przetestowane, **P** — planowane, **R** — ryzyko przyjęte z uzasadnieniem.

---

## 2. Webmail, Account Center, portal administratora (BFF Next.js)

| | Zagrożenie | Kontrola |
|---|---|---|
| S | kradzież sesji, podszycie się pod stronę | ciasteczko `__Host-`, HttpOnly, Secure, SameSite=Lax; sesja po stronie serwera, szyfrowana AES-256-GCM z pełnym znacznikiem (wdrożone, [ADR-0021](../../../adr/nexus-mail/0021-authentication-clients-web.md)); PKCE, `state` i `nonce` (wdrożone) |
| T | CSRF zmieniający dane | `x-requested-with: nexus` i zgodny `Origin` dla każdej zmiany stanu (wdrożone, `crossSiteRejected`) |
| R | zaprzeczenie działań administratora | audyt w płaszczyźnie sterowania i admin-api, także odmów (wdrożone, [ADR-0025](../../../adr/nexus-mail/0025-panel-admin-rbac.md)) |
| I | wyciek tokenów do JavaScriptu, XSS z treści poczty | tokeny tylko na serwerze (wdrożone); HTML poczty: DOMPurify, ramka w piaskownicy z CSP, proxy obrazów (wdrożone, [ADR-0020](../../../adr/nexus-mail/0020-rendering-html.md)); CSP z nonce i `strict-dynamic` (wdrożone) |
| D | zalew żądań | limity płaszczyzny sterowania, admin-api, BFF i asystenta (wdrożone, [ADR-0081](../../../adr/nexus-mail/0081-limits-pace-tasks-and-address-client.md)); limity na brzegu w Caddy (planowane) |
| E | eskalacja w portalu | macierz RBAC z testem wszystkich par, organizacja celu z danych celu, test end-to-end odmowy (wdrożone, [ADR-0025](../../../adr/nexus-mail/0025-panel-admin-rbac.md)) |

---

## 3. Konta i tokeny (Nexus Home, OIDC)

Konta, hasła, drugi składnik i passkeys należą do Nexus Home ([ADR-0031](../../../adr/nexus-mail/0031-accounts-nexus-home.md)); Nexus Mail jest klientem OIDC i wystawia krótki token serwera poczty.

| | Zagrożenie | Kontrola |
|---|---|---|
| S | przejęcie konta | logowanie przez Home (zakres Home: hasło i drugi składnik); token Home sprawdzany (wystawca, odbiorca, zakres, klient) przy każdym żądaniu (wdrożone) |
| T | podmiana tokenu | token poczty ES256 z JWKS, krótki czas życia 5 minut, unieważnienie przez wylogowanie zwrotne (wdrożone, [ADR-0040](../../../adr/nexus-mail/0040-logout-with-nexus-home.md)) |
| R | brak śladu logowań | dziennik niepowodzeń i blokad serwera poczty (wdrożone, [ADR-0093](../../../adr/nexus-mail/0093-log-security-server-mail.md)); ślad logowań kont w Home |
| I | tokeny o zbyt szerokim zasięgu | odbiorca `nexus-mail` i zakres `nexus.mail`; token usługowy webmaila dla stron rezerwacji otwiera tylko jedną trasę (wdrożone, [ADR-0076](../../../adr/nexus-mail/0076-credential-pages-reservations.md)) |
| D | zgadywanie i zalew żądań | limity 429 po osobie i po adresie klienta (wdrożone, [ADR-0081](../../../adr/nexus-mail/0081-limits-pace-tasks-and-address-client.md)); captcha przy rejestracji jest w Nexus Home, a Mail nie ma samoobsługowego zakładania skrzynek ([ADR-0104](../../../adr/nexus-mail/0104-withdrawal-captchy-and-samoobslugi-mailboxes.md)); poczta bez limitów planu, zostają zabezpieczenia API i protokołu ([ADR-0101](../../../adr/nexus-mail/0101-mail-without-limits-plan.md)) |
| E | zakresy administracyjne dla zwykłych kont | trasy administracyjne tylko z tokenem usługi; portal z macierzą RBAC (wdrożone, [ADR-0025](../../../adr/nexus-mail/0025-panel-admin-rbac.md)) |
| E | podszycie się pod Nexus Home na trasach usługowych | token i sekret w plikach (`HOME_SERVICE_TOKENS`, `HOME_EVENT_SECRETS`), porównanie odporne na czas, trasy tylko po pętli zwrotnej, osobny licznik błędnych prób (wdrożone, [ADR-0100](../../../adr/nexus-mail/0100-mailbox-personal-creates-home.md)) |

---

## 4. Płaszczyzna sterowania i Stalwart

| | Zagrożenie | Kontrola |
|---|---|---|
| S | podszycie się pod nadawcę domeny | DKIM RSA i Ed25519 z rotacją, SPF, DMARC, MTA-STS, TLS-RPT (wdrożone) |
| S | fałszywe webhooki | podpis HMAC webhooków Stalwarta (wdrożone) |
| T | otwarty przekaźnik (open relay) | przekazanie tylko po uwierzytelnieniu (test — open-relay) |
| I | przechwycenie poczty w transporcie | TLS 1.2 i 1.3 na wszystkich listenerach (test — testssl), MTA-STS (wdrożone) |
| D | zalew webhooków | limit ciała 64 MB na trasie webhooka (partie zdarzeń przy fali poczty przekraczały 8 MB; wdrożone 2026-12-10), 413 powyżej limitu, błędy parsera jako 4xx (wdrożone) |
| E | usługa z nadmiernymi uprawnieniami | tokeny usług (`SERVICE_TOKENS`) i zakres `mail:admin`; klucz API Stalwarta tylko w płaszczyźnie sterowania (wdrożone) |

---

## 5. Asystent

| | Zagrożenie | Kontrola |
|---|---|---|
| T | prompt injection w poczcie | treść jako dane w ogranicznikach z losowym znacznikiem, zamknięty schemat akcji, akcje po potwierdzeniu, korpus prób w testach, test end-to-end (wdrożone, [ADR-0073](../../../adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md)) |
| I | wyciek poczty do asystenta | tylko na jawne żądanie, rozmowa bez zapisu w asystencie Nexusa, treść jako dane (wdrożone) |
| I | treść w logach | logi zawierają tylko rozmiary i wynik (wdrożone, sprawdzone w teście end-to-end) |
| D | przeciążenie | limit na użytkownika, limit wejścia i wyjścia (wdrożone) |

---

## 6. Łańcuch dostaw i repozytoria

| | Zagrożenie | Kontrola |
|---|---|---|
| T | przejęty pakiet npm | `minimumReleaseAge` 1 dzień, `blockExoticSubdeps`, `trustPolicy: no-downgrade` z przeglądanymi wyjątkami, lockfile z sumami (wdrożone) |
| T | podmieniony obraz kontenera | obrazy przypięte do skrótu `@sha256` (wdrożone, [ADR-0092](../../../adr/nexus-mail/0092-password-valkey-and-images-after-shortcut.md)); skany obrazów w kontroli wydań za przełącznikiem (wdrożone, [ADR-0095](../../../adr/nexus-mail/0095-scans-in-checks-releases.md)); nie ma CI ([ADR-0038](../../../adr/nexus-mail/0038-check-local-instead-ci.md)) |
| I | sekrety w historii | gitleaks w historii, `.gitleaksignore` z przeglądem (wdrożone); czyszczenie `.next/` z historii przed publikacją (planowane) |

---

## 7. Ryzyka otwarte

| Ryzyko | Stan |
|---|---|
| Dysk serwera nie jest szyfrowany | ryzyko przyjęte: decyzja właściciela; poczta jest szyfrowana kluczem osoby na jej życzenie ([ADR-0082](../../../adr/nexus-mail/0082-encryption-mail-on-zyczenie-people.md)) |
| Brak kopii zapasowych | ryzyko przyjęte: decyzja właściciela ([ADR-0034](../../../adr/nexus-mail/0034-without-helm-terraform-and-backup.md)) |
| Szyfrowanie wiadomości OpenPGP i S/MIME w klientach | planowane |
| Limity na brzegu (Caddy) i zapora aplikacyjna | planowane |

---

*Koniec dokumentu. Model zagrożeń STRIDE — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
