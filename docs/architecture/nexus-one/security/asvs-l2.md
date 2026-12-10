<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/security/asvs-l2.md -->
<!-- Responsibility:   Documents asvs-l2.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — OWASP ASVS 5.0 poziom 2: stan zgodności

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
| **Tytuł** | OWASP ASVS 5.0 poziom 2: stan zgodności |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · osoba odpowiedzialna za bezpieczeństwo |
| **Przeznaczenie** | Przypisuje rozdziały OWASP ASVS 5.0 do mechanizmów i dowodów w kodzie Nexus One po przejściu kont do Nexus Home i wycofaniu usług plików i asystenta. |
| **Zakres** | stan każdego rozdziału ASVS, braki do domknięcia, wyniki skanów istotne dla obecnego kodu |
| **Poza zakresem** | zagrożenia i środki — [Model zagrożeń](threat-model.md); uwierzytelnianie hasłem, drugi składnik, klucze dostępu i eksport danych — Nexus Home |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [Model zagrożeń](threat-model.md) · [Stan weryfikacji](../validation/gates.md) · [Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md) |
| **Źródła normatywne** | `services/nexus-one-sync/test/` · `apps/nexus-one-browser/browser/` · `services/nexus-one-update-server/test/` · `validation/gates.md` |
| **Zasada nadrzędna** | Dowód z daty oznacza wynik uruchomienia z tej daty, niepowtórzony po późniejszych zmianach kodu; brak dowodu oznacza stan „otwarte”. |

---

## Spis treści

1. [Sposób czytania](#1-sposób-czytania)
2. [Stan rozdziałów](#2-stan-rozdziałów)
3. [Braki do domknięcia](#3-braki-do-domknięcia)
4. [Wyniki skanów istotne dla obecnego kodu](#4-wyniki-skanów-istotne-dla-obecnego-kodu)

---

## 1. Sposób czytania

Stany: „dowód z <data>” to wynik uruchomienia z tej daty, nie powtórzony po zmianach; „nieaktualne” to mechanizm usunięty z Nexus One; „otwarte” to brak dowodu.
Identyfikatory rozdziałów (V1–V17) pochodzą z samego standardu OWASP ASVS 5.0. Uwierzytelnianie hasłem, drugi składnik, klucze dostępu i eksport danych realizuje
Nexus Home i tam wymagają osobnych dowodów.

---

## 2. Stan rozdziałów

| Rozdział standardu | Mechanizm | Dowód | Stan |
|---|---|---|---|
| V1 Kodowanie i sanityzacja | Zod na wejściu API `sync/` i serwera aktualizacji, Drizzle (zapytania parametryzowane), Lit bez `innerHTML` | testy walidacji (kod 422) w integracji; Semgrep: 0 wyników (2026-10-01, nakładka) | dowód z 2026-10-01 |
| V2 Walidacja i logika biznesowa | limity Sync i raportów awarii, dzienny limit miejsca (`update-server`) | testy integracyjne `sync/` i serwera aktualizacji | dowód z 2026-09-30 do 2026-10-10 |
| V3 Bezpieczeństwo frontendu WWW | CSP `default-src 'none'` na API, CSP stron WebUI z Trusted Types, HSTS, `nosniff`, `Referrer-Policy` | `nexus_panel_ui.cc`, konfiguracja serwera Caddy | otwarte: CSP przy serwerze Caddy (repozytorium platformy); portale usunięto |
| V4 API i usługi WWW | Problem Details, OpenAPI jako kontrakt, CORS tylko dla origin stron WebUI Nexus | `home-contract.test.ts` (zgodność z umową Home) | dowód z 2026-10-10 |
| V5 Obsługa plików | pliki przechowuje API Nexusa; w Nexus One tylko mostek pobrań i wysyłanie przez API Nexusa | | nie dotyczy Nexus One; skan i limity po stronie Nexusa |
| V6 Uwierzytelnianie | hasła, drugi składnik, klucze dostępu i kody zapasowe zostały usunięte z Nexus One ([Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md)) | | nieaktualne w Nexus One; otwarte w Nexus Home |
| V7 Sesje | token Home ważny 15 minut, odświeżanie około 10 minut z pytaniem `/api/access`; token odrzucony przez Home dostaje w Sync 401 `token_revoked` w ciągu minuty (`home-token.verifier.ts`); odbiorca back-channel logout (`POST /oauth2/backchannel-logout`) kończy sesję od razu | `home-plan.test.ts`, `backchannel-logout.test.ts` (napisane, nieuruchomione) | otwarte: nadawca w Nexus Home nie wysyła `logout_token` |
| V8 Autoryzacja | zakresy tokenów Home (`nexus.sync`), konto lokalne przypięte do `sub` Home | testy integracyjne `sync/` | dowód z 2026-10-10 |
| V9 Tokeny samowystarczalne | weryfikacja JWT Home przez JWKS (ES256, `services/nexus-one-sync/src/home/home.client.ts`), `aud` równe `nexus-one-sync` | testy tokenów Home | dowód z 2026-10-10 |
| V10 OAuth i OIDC | przeglądarka jako klient publiczny Home (`nexus-one-desktop`): PKCE S256, `state`, rotacja tokenu odświeżania, szyfrowanie `OSCrypt`, wymiana tokenu RFC 8693 w `sync/`; `nonce` wysyłany i sprawdzany w `id_token` po wymianie kodu (`nexus_oidc.cc`, `nexus_account_core.cc`) | `nexus_oidc_unittest`, `nexus_account_core_unittest`, `NexusAccountBrowserTest` (napisane, nieuruchomione po zmianie); `nexus-staging-smoke.py` dotyczył stanu sprzed przejścia na Home | otwarte: uruchomienie testów i sprawdzenie na żywo po przejściu na Home |
| V11 Kryptografia | klucz KEK dla sekretów w bazie, TLS 1.3, CUP P-256 (klucz 2), podpis pakietów OpenPGP, token odświeżania w `OSCrypt` | konfiguracja serwera Caddy, testy CUP, `apt` i `dnf` z weryfikacją podpisu (2026-10-01) | dowód z 2026-10-01; otwarte: podpis kodu Authenticode i Developer ID (Blokady) |
| V12 Komunikacja | TLS 1.3 na brzegu, HSTS preload | serwer Caddy (repozytorium platformy) | poza zakresem tego repozytorium |
| V13 Konfiguracja | zmienne walidowane przy starcie, sekrety poza repozytorium, obrazy bez menedżerów pakietów, użytkownik nie root | gitleaks: 0, Trivy: 0 wyników wysokich i krytycznych (2026-09-30) | dowód z 2026-09-30; Helm nieużywany |
| V14 Ochrona danych | usunięcie konta w Home kasuje od razu konto Nexus One ze wszystkimi danymi i dziennikiem audytowym ([Natychmiastowe usunięcie konta Nexus One](../../../adr/nexus-one/0070-immediate-account-erasure.md)); hasła w Sync tylko zaszyfrowane end-to-end | testy Sync; przebieg Home do Sync na stagingu niesprawdzony | otwarte: przebieg na żywo; eksport danych w Nexus Home |
| V15 Bezpieczne kodowanie i architektura | model zagrożeń, zależności bez znanych podatności | [Model zagrożeń](threat-model.md), osv-scanner: 0 (2026-09-30) | dowód z 2026-09-30 |
| V16 Logowanie i obsługa błędów | `pino` w formacie JSON, bez sekretów w logach | redakcja w kolektorze OpenTelemetry | dowód z 2026-09-30; audyt zdarzeń bezpieczeństwa konta jest w Nexus Home |
| V17 WebRTC | | | nie dotyczy |

---

## 3. Braki do domknięcia

- Portale konta, plików i asystenta nie istnieją; wyniki ZAP i CodeQL z 2026-09-30 i 2026-10-01 dotyczyły ich stanu z tamtych dni i nie opisują obecnego kodu.
- Podpis kodu instalatora Windows jest opcjonalny do czasu certyfikatu ([Windows bez podpisu Authenticode do czasu certyfikatu](../../../adr/nexus-one/0080-windows-unsigned-release.md)); klucze CUP i OpenPGP są produkcyjne.
- Strony WebUI mają dostęp do API Nexusa tylko przez listę dostępu CORS i tylko cztery strony usług ([Dostęp paneli WebUI Nexus do sieci](../../../adr/nexus-one/0035-webui-network-access.md));
  zasady profilu z Nexusa są stosowane wyłącznie z odpowiedzi 200 o poprawnym kształcie.

---

## 4. Wyniki skanów istotne dla obecnego kodu

| Skan | Data | Wynik |
|---|---|---|
| Semgrep (`p/default`, `p/typescript`, `p/c`), nowy kod: mostek otwartych kart, pasek adresu (`browser/ui/webui`), WebUI (`webui/src`), fasada konta (schemat `OAuth` w `userinfo`, `accountcapabilities:batchGet`) | 2026-10-01 | 0 wyników |
| CodeQL 2.27 dla C++ nakładki (`--build-mode=none`, zestaw `cpp-security-and-quality`) | 2026-10-01 | 0 wyników bezpieczeństwa; 36 uwag jakości to skutki trybu bez budowy (makra `TEST_F` jako „zmienne globalne”, funkcje Chromium bez definicji) |
| Semgrep (`p/default`, `p/typescript`), poprawki z 2026-09-30 | 2026-09-30 | `gcm-no-tag-length` w pakiecie usług (`Keyring`) poprawione: odszyfrowanie wymaga pełnego 16-bajtowego tagu; `pnpm-*`: jawne `blockExoticSubdeps`, `minimumReleaseAge: 1440` i `trustPolicy: no-downgrade` ([Polityki łańcucha dostaw pnpm](../../../adr/nexus-one/0036-pnpm-supply-chain-policies.md)) |

---

*Koniec dokumentu. OWASP ASVS 5.0 poziom 2: stan zgodności — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
