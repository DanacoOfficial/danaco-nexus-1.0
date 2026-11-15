<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Nexus Mail — Zlecenie — treść źródłowa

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
| **Tytuł** | Zlecenie — treść źródłowa |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · projektant · Operator |
| **Przeznaczenie** | Przechowuje zlecenie właściciela z 29.09.2026 jako źródło wymagań Nexus Mail; późniejsze decyzje właściciela są w notach przy odpowiednich punktach. |
| **Zakres** | rola i cel, tryb pracy, uczciwość wykonania, decyzje bazowe, struktura, fazy i kontrole, standardy, definicja ukończenia, raport końcowy |
| **Poza zakresem** | aktualny stan wdrożenia — [Wymagania produktowe](prd.md), [Architektura](architektura/README.md) i [Rejestr blokad](blokady.md); rozstrzygnięcia — [Rejestr decyzji](adr/README.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Wymagania produktowe](prd.md) · [Rejestr blokad](blokady.md) · [Rejestr decyzji](adr/README.md) · [Decyzje](../DECYZJE.md) |
| **Źródła normatywne** | zlecenie właściciela z 29.09.2026 · decyzje właściciela z 11.10.2026 i 12.10.2026 zapisane w notach i w [rejestrze decyzji](adr/README.md) |
| **Zasada nadrzędna** | Treść zlecenia zostaje bez zmian; późniejsze decyzje właściciela są w notach i mają pierwszeństwo przed treścią, której dotyczą. |

---

## Spis treści

- [Przeznaczenie](#przeznaczenie)
0. [Rola i cel](#0-rola-i-cel)
1. [Tryb pracy](#1-tryb-pracy)
2. [Uczciwość wykonania i blokady zewnętrzne](#2-uczciwość-wykonania-i-blokady-zewnętrzne)
3. [Faza 0 — weryfikacja środowiska](#3-faza-0--weryfikacja-środowiska)
4. [Decyzje bazowe (każda jako ADR z tabelą alternatyw)](#4-decyzje-bazowe-każda-jako-adr-z-tabelą-alternatyw)
5. [Struktura](#5-struktura)
6. [Fazy i kontrole](#6-fazy-i-kontrole)
7–11. [Standardy, testy, błędy, wydajność pracy, niejasności](#711-standardy-testy-błędy-wydajność-pracy-niejasności)
12. [Definicja Ukończenia](#12-definicja-ukończenia)
13. [Raport końcowy](#13-raport-końcowy)

---

## Przeznaczenie

Dokument przechowuje zlecenie właściciela (29.09.2026) jako źródło wymagań. Rozstrzygnięcia: `DECYZJE.md`,
stan: `PROGRESS.md`, blokady: `BLOCKERS.md`.

Nota (11.10.2026): `PROGRESS.md` i `BLOCKERS.md` usunięto; rejestr blokad zewnętrznych to `dokumentacja/blokady.md`, a stan prac wynika z
bieżącej dokumentacji repozytorium. Wskazania na te pliki poniżej czyta się jako wskazania na te dokumenty.

---

## 0. Rola i cel

Jeden wykonawca (architekt, inżynier poczty, chmury, UX/UI, DevOps, bezpieczeństwa, produkt), bez subagentów
i delegowania. Cel: produkcyjny system **Nexus Mail** — odpowiednik Outlook + Exchange Online, Gmail + Workspace,
Proton, Fastmail, Zoho — centralny system komunikacji ekosystemu Nexus. Obszar roboczy: folder `nexus-mail`.

- **Serwer pocztowy** — SMTP, IMAP, POP3, JMAP, CalDAV, CardDAV, antyspam, antywirus, kolejki, DKIM/SPF/DMARC;
- **Klienci** — webmail, desktop (Windows, macOS, Linux), mobile (Android, iOS);
- **Moduły** — Poczta, Kalendarz, Zadania, Kontakty, Notatki;
- **Nexus Accounts** — konta, uwierzytelnianie, urządzenia;
- **Nexus Mail Account Center** — samoobsługowe skrzynki, aliasy, grupy, domeny na `danaco-nexus.pl`;
- **Wielokontowość** — Nexus, Outlook/Microsoft 365, Gmail, Exchange, dowolny IMAP;
- **Nexus Mail Copilot** — asystent AI z modułową warstwą modeli;
  Nota (decyzja właściciela 11.10.2026, ADR-0073): proxy modeli i tryb lokalny wykreślone, asystent działa wyłącznie przez
  asystenta Nexusa; nazwa „Copilot” i „Nexus Mail Copilot” nie występuje w Nexus Mail — asystentem jest Nexus.
- **Panel administratora**, **Design System**, **infrastruktura produkcyjna**, **dokumentacja**.

Nie MVP, demo, prototyp ani makieta — każdy moduł zaprojektowany, zaimplementowany, przetestowany,
udokumentowany, zintegrowany.

---

## 1. Tryb pracy

- Praca ciągła do spełnienia Definicji Ukończenia (sekcja „Definicja Ukończenia”); bez pytań i próśb o akceptację; brak informacji →
  najlepsza decyzja branżowa zapisana jako ADR. Bez raportowania postępów w trakcie; nowe polecenia właściciela
  uwzględniane bez przerywania. Najpierw analiza i plan, potem wykonanie.
- Długie operacje w tle z logiem (`nohup … > logs/<nazwa>.log 2>&1 &`), sprawdzane odczytem logu.
- Pamięć robocza w katalogu głównym: `CLAUDE.md`, `PROGRESS.md`, `BLOCKERS.md`, `DECYZJE.md`; po każdej kontroli
  aktualizacja `PROGRESS.md` i commit (Conventional Commits); po wznowieniu najpierw `CLAUDE.md` i `PROGRESS.md`.

---

## 2. Uczciwość wykonania i blokady zewnętrzne

Zakaz symulowania wyników, deklarowania sukcesu bez weryfikacji i atrap udających działanie. Każdy element
przygotowany do chwili, gdy brakuje wyłącznie zasobu zewnętrznego; brak → `BLOCKERS.md`:

| Element | Zasób zewnętrzny | Co przygotować |
|---|---|---|
| Rekordy DNS (MX, SPF, DKIM, DMARC, MTA-STS, TLS-RPT, autoconfig, SRV) | strefa `danaco-nexus.pl` | generator pliku strefy, skrypt weryfikacji |
| Domena `nexus-mail.com` | potwierdzenie własności | obsługa w konfiguracji, wpis weryfikujący |
| Doręczalność | IP z PTR, port 25 wychodzący, reputacja | konfiguracja, procedura warm-up, checklisty |
| Certyfikaty TLS | domena publiczna | ACME, odnawianie, lokalny CA |
| Gmail | aplikacja OAuth Google, weryfikacja, CASA | XOAUTH2 i Gmail API, konfiguracja env |
| Outlook / M365 | aplikacja w Entra ID | Microsoft Graph i IMAP/SMTP XOAUTH2 |
| Klucze AI | OpenAI, Anthropic, Google, OpenRouter | wykreślone decyzją właściciela 11.10.2026 (ADR-0073): asystent korzysta wyłącznie z asystenta Nexusa |
| Podpis desktop | Authenticode, Apple Developer ID | pipeline podpisu z sekretami CI |
| iOS | macOS z Xcode, Apple Developer | projekt, profile, job CI macOS |
| Sklepy | Google Play, App Store Connect | metadane, assety, Fastlane |
| Captcha | Turnstile / hCaptcha | integracja, env |
| Strona `danaco-nexus.pl` | repozytorium strony | integracja albo samodzielna aplikacja za reverse proxy z instrukcją |

Nota (decyzja właściciela z 12.10.2026): instalatory Windows bez podpisu Authenticode są dozwolone; podpis dochodzi, gdy właściciel dostarczy certyfikat.

Test doubles dozwolone i wymagane w testach; zakazane w kodzie produkcyjnym (puste endpointy, stałe odpowiedzi,
martwe widoki, `TODO`, `FIXME`).

---

## 3. Faza 0 — weryfikacja środowiska

Host (system, CPU, RAM, dysk, git, docker, node, pnpm, rust, Android SDK, Xcode), repozytoria ekosystemu
(`nexus-account`, `nexus-design-system`, strona `danaco-nexus.pl`), możliwość uruchomienia pełnego stosu
(porty 25, 465, 587, 143, 993, 110, 995, 443).

---

## 4. Decyzje bazowe (każda jako ADR z tabelą alternatyw)

1. Serwer: nie pisać protokołów; porównać Stalwart (licencja AGPL/komercyjna) i Postfix+Dovecot+Rspamd+ClamAV;
   NestJS jako płaszczyzna sterowania (provisioning skrzynek, aliasów, domen, DKIM, polityki, limity, konta).
2. JMAP dla klientów Nexus (RFC 8620, 8621, 8887), JMAP Calendars/Contacts; CalDAV/CardDAV dla zgodności;
   zadania jako VTODO; notatki — JMAP lub API NestJS (ADR); IMAP/POP3 dla zewnętrznych; push JMAP, IMAP IDLE.
3. Reguły: Sieve (vacation, fileinto, imap4flags) edytowane w UI, wykonywane na serwerze.
4. Opóźniona wysyłka i cofnięcie: EmailSubmission `sendAt` / FUTURERELEASE — w kolejce serwera.
5. Desktop: Tauri 2 vs Electron (RAM, rozmiar, powiadomienia, mailto:, tray, auto-update, renderowanie).
6. Mobile: React Native (Expo) vs Flutter (współdzielenie kodu, listy, push, offline, keychain).
7. Webmail i portale: Next.js + React + TS + Tailwind; monorepo `nexus-mail` z pakietami: klient JMAP, model
   domenowy, silnik offline, design system, i18n.
8. Nexus Accounts: użyć `nexus-account`, jeśli istnieje; inaczej `nexus-mail-accounts` jako dostawca OIDC
   dla ekosystemu.
9. Design system: rozszerzenie `nexus-design-system`, jeśli istnieje; inaczej od podstaw, gotowy do wydzielenia.
10. Wielokontowość: Gmail (API lub IMAP XOAUTH2), M365 (Graph lub IMAP XOAUTH2), Exchange on-prem (EWS),
    dowolny IMAP/SMTP z autokonfiguracją (autoconfig, SRV RFC 6186); zweryfikować wygaszanie EWS w Exchange
    Online; synchronizacja w serwerze czy kliencie — ADR.
11. Szyfrowanie at rest (poczta, załączniki, kopie), E2E OpenPGP (Autocrypt, WKD) i S/MIME per skrzynka lub
    wiadomość; wyszukiwanie i Copilot dla E2E po stronie klienta (indeks lokalny, Ollama lub zgoda).
12. „Copilot” to znak Microsoft — analiza w ADR; w kodzie identyfikator `assistant`. Nota (11.10.2026, ADR-0073): nazwa „Copilot” wykreślona, asystent nazywa się Nexus.
    Nota (11.10.2026, ADR-0073): nie ma Ollamy ani trybu lokalnego; przetwarzanie treści E2E po stronie klienta albo wcale.

---

## 5. Struktura

```
nexus-mail/  (obszar roboczy: CLAUDE.md, PROGRESS.md, BLOCKERS.md, DECYZJE.md)
├── nexus-mail/           apps/web, apps/desktop, apps/mobile, apps/account-center;
│                         packages/jmap-client, domain, sync, design-system, i18n
├── nexus-mail-server/    konfiguracja i rozszerzenia serwera, płaszczyzna sterowania NestJS, Sieve, antyspam
├── nexus-mail-accounts/  konta, OIDC, MFA, passkeys, urządzenia, provisioning
├── nexus-mail-copilot/   proxy modeli, adaptery, asystent poczty, kalendarza, produktywności
├── nexus-mail-admin/     portal administratora (Next.js) i API
└── nexus-mail-infra/     Docker Compose, Helm, Terraform, Nginx, DNS, monitoring, backup, DR
```

Nota (11.10.2026, ADR-0073): układ powyżej to zlecenie z 29.09.2026. Katalog `nexus-mail-copilot/` jest teraz katalogiem `asystent`
(bez proxy modeli, asystentem jest Nexus).
Nota (11.10.2026, ADR-0080): repozytorium jest jedno (`nexus-mail`) z katalogami `aplikacja/`, `serwer/`, `asystent/`, `administracja/`,
`infrastruktura/`; konta są w Nexus Home (ADR-0031); serwerem pośredniczącym jest Caddy zamiast Nginx.

Każde repozytorium: git, README, CHANGELOG, LICENSE, CODEOWNERS, `.github/workflows/`, `dokumentacja/`, linter,
formater, testy. OpenAPI 3.1 generowane z NestJS; klienci TS generowani z kontraktu.

---

## 6. Fazy i kontrole

Każda faza kończy się kontrolą (polecenia potwierdzające); bez przechodzenia dalej z niezaliczoną kontrolą, chyba
że przyczyną jest pozycja `BLOCKERS.md`. Po każdej fazie przegląd: kod, bezpieczeństwo, architektura, UX, wydajność.

- **F1** Analiza konkurencji (Outlook, Exchange Online, M365, Gmail, Workspace, Proton, Fastmail, Zoho,
  Thunderbird, Spark; macierz funkcji, mocne/słabe strony, luki) i standardów (RFC 5321, 6409, 9051, POP3, JMAP,
  4791, 6352, 5545, iTIP/iMIP, Sieve, 6376, 7208, 7489, ARC, 8461, TLS-RPT, DANE, BIMI, wymagania Google/Yahoo).
  Kontrola: raport z macierzą; dokument standardów z listą RFC.
- **F2** Architektura: PRD, C4, przepływy przychodzący/wychodzący, modele danych, kontrakty API, diagramy
  sekwencji (rejestracja i skrzynka, logowanie MFA, JMAP push, iTIP, konto Gmail, zapytanie do Copilota), ADR.
  Kontrola: komplet ADR; diagramy Mermaid renderują się bez błędów.
- **F3** Branding: 4 kierunki logo (opis, uzasadnienie, mockup, jasna/ciemna SVG), wybór według kryteriów (16 px,
  ikona mobilna, monochrom, spójność z Nexus, unikalność) w ADR; assety generowane skryptem (logo, sygnet,
  favicon, ICO, ICNS, PNG, Android adaptive, iOS AppIcon, splash, sklepy, stopka, BIMI SVG Tiny PS); tokeny
  W3C → Style Dictionary (CSS, TS, RN), motywy Light, Dark, AMOLED, Midnight, kontrast WCAG 2.2 AA automatycznie;
  motion (transform/opacity, reduced motion); komponenty web i RN (lista wirtualizowana, czytnik, edytor,
  kalendarz, zadania, selektor kontaktów, panel asystenta), Storybook; `dokumentacja/system-projektowy/`.
  Kontrola: build tokenów, testy kontrastu, testy wizualne.
- **F4** Serwer: SMTP 25/587/465, IMAP 993, POP3 995, JMAP, CalDAV, CardDAV; TLS 1.2+, MTA-STS, TLS-RPT, DANE;
  DKIM z rotacją, SPF, DMARC z raportami i parsowaniem, ARC; antyspam (reputacja, Bayes, reguły, greylisting,
  RBL), ClamAV, kwarantanna z podglądem; kolejki (retry, backoff, DSN, anty-backscatter); limity wysyłki, rozmiaru,
  quota; płaszczyzna sterowania (skrzynki, aliasy, grupy, współdzielone, domeny, DKIM, ACL RFC 4314);
  wyszukiwanie pełnotekstowe. Kontrola: doręczenie, DKIM, SPF/DMARC w Authentication-Results, EICAR, GTUBE,
  IMAP = JMAP.
- **F5** Accounts: rejestracja (weryfikacja e-mail, SSO OIDC, SAML 2.0), Argon2id, OAuth 2.1/OIDC, MFA, TOTP
  z kodami zapasowymi, passkeys (WebAuthn L3), reset bez enumeracji; urządzenia, sesje, unieważnianie; hasła
  aplikacji; eksport i usunięcie danych (RODO); JWT asymetryczne, JWKS, refresh z rotacją i wykrywaniem
  ponownego użycia; rate limiting, blokada, captcha, dziennik bezpieczeństwa. Kontrola: testy (Testcontainers
  PostgreSQL, Redis), OpenAPI.
- **F6** Account Center: konto Nexus → nazwa i domena → dostępność na żywo → skrzynka na serwerze →
  przekierowanie do Nexus Mail z sesją OIDC; skrzynki, aliasy, grupy, domeny własne (TXT, kreator DNS);
  walidacja RFC 5321, nazwy zarezerwowane, homoglify, karencja; captcha, limity per IP i urządzenie, niższy limit
  nowych kont; domeny systemowe konfiguracją. Kontrola E2E: rejestracja → skrzynka → wysyłka i odbiór w webmailu.
  Nota (decyzje właściciela z 12.10.2026 o koncie zaczynającym się w Nexus Home i o poczcie bez limitów, ADR-0100, ADR-0101, ADR-0104): skrzynkę osobistą zakłada Nexus Home przy rejestracji, Account Center jej nie zakłada;
  captcha, limity zakładania, limity wysyłki i niższy limit nowych kont wykreślone.
- **F7** Webmail klasy Outlook: foldery, etykiety, kategorie, flagi, przypięcia, drag & drop, wątki, zaznaczanie,
  skróty; edytor HTML/tekst, szablony, podpisy, tożsamości, wznawialny upload, obrazy, autozapis, opóźnienie,
  cofnięcie; Sieve, autoresponder, przekierowania bez pętli; delegacje i skrzynki współdzielone; bezpieczne
  renderowanie (DOMPurify, sandbox iframe + CSP, blokada obrazów, proxy bez pikseli); wyszukiwanie z operatorami;
  offline (IndexedDB, kolejka, konflikty). Kontrola: Playwright E2E, korpus złośliwego HTML.
- **F8** Kalendarz (widoki, wiele kalendarzy, udostępnianie, RRULE, strefy IANA, iTIP/iMIP, RSVP, free/busy,
  sale, strony rezerwacji, przypomnienia, ICS, subskrypcje), Zadania, Kontakty (GAL, autouzupełnianie, vCard,
  CSV, duplikaty), Notatki. Kontrola: rekurencje i DST, iMIP, CalDAV/CardDAV z klientem referencyjnym, E2E UI.
- **F9** Wielokontowość: wiele skrzynek i organizacji, Unified Inbox, autokonfiguracja, tokeny OAuth szyfrowane
  z odświeżaniem. Kontrola: IMAP/SMTP na serwerze referencyjnym, kontrakty Graph i Gmail, BLOCKERS dla żywych kont.
- **F10** Realtime: push JMAP, APNs/FCM bez treści, synchronizacja przyrostowa, offline z deterministycznymi
  konfliktami. Kontrola: zmiana widoczna w drugim kliencie < 2 s; test konfliktu offline.
- **F11** Desktop (pełna funkcjonalność, powiadomienia, tray, mailto:, .eml/.ics, wiele okien, auto-update,
  keychain) i mobile (moduły, push, offline, biometria, share sheet, widgety). Kontrola: Linux build uruchomiony,
  E2E desktop, Android AAB i APK, E2E Maestro/Detox; Windows/macOS/iOS w CI albo BLOCKERS.
- **F12** Copilot: proxy (OpenAI, Anthropic, Gemini, OpenRouter, Ollama), adapter = nowy dostawca; asystenci
  poczty, kalendarza, produktywności; prywatność (jawne żądanie, tryb lokalny, E2E tylko lokalnie), ochrona przed
  prompt injection (treść jako dane, akcje z potwierdzeniem); streaming, limity, fallback. Kontrola: kontrakty,
  streaming na Ollama, korpus prompt injection, E2E panelu.
  Nota (decyzja właściciela 11.10.2026, ADR-0073): proxy z wieloma dostawcami (OpenAI, Anthropic, Gemini, OpenRouter,
  Ollama) i tryb lokalny są wykreślone; asystent działa wyłącznie przez asystenta Nexusa (token Home, zakres
  `nexus.assistant`), bez nazwy „Copilot” — w interfejsie jest po prostu Nexus. Kontrola fazy Copilot: kontrakty, atrapa API
  asystenta Nexusa zamiast Ollamy, korpus prompt injection, E2E panelu.
- **F13** Panel administratora: użytkownicy, domeny (kreator DNS), skrzynki, aliasy, grupy, współdzielone,
  limity, kwarantanna, polityki (MFA, hasła, retencja, legal hold), monitoring, message trace, audyt, RBAC.
  Kontrola: testy i E2E, test braku eskalacji uprawnień.
- **F14** Bezpieczeństwo: STRIDE, wdrożenia (DKIM…, szyfrowanie at rest, E2E, CSP nonce, CSRF, nagłówki, audyt),
  skany (CodeQL, Semgrep, osv-scanner, Trivy, gitleaks, ZAP, open relay, testssl.sh), dokumenty (Security
  Architecture, ASVS 5.0 L2, raport). Kontrola: zero High/Critical, brak open relay.
  Nota (decyzja właściciela z 12.10.2026, ADR-0082): bez szyfrowania dysku serwera; zostaje szyfrowanie poczty na życzenie osoby jej kluczem.
- **F15** Infra (Compose jednym poleceniem, Helm, Terraform, Nginx, wolumeny, Prometheus/Grafana/alerty, Loki,
  OpenTelemetry, backup z testem odtwarzania, DR z RPO/RTO), CI/CD (GitHub Actions per repo, branch protection
  jako kod, CODEOWNERS, szablony, SemVer, release-please, podpis i publikacja), wydajność (SMTP/s, doręczenie,
  skrzynka 10 000, wyszukiwanie, push, RAM desktop, zimny start mobile; k6, generator SMTP, ≥10 powtórzeń,
  mediana, p95). Kontrola: actionlint, compose zdrowy, test odtworzenia, raport z pomiarami.
  Nota (decyzja właściciela 11.10.2026, ADR-0034): kopie zapasowe, test odtworzenia i RPO/RTO są wykreślone; Helm, Terraform i GitHub Actions są wykreślone decyzjami właściciela z 12.10.2026
  (ADR-0034, ADR-0038); pomiary wydajności nie są powtarzane poza jednym przebiegiem końcowym.
  Nota (decyzja właściciela z 12.10.2026 o wydaniach bez GitHub Actions, ADR-0038): bez GitHub Actions i bez CI zdalnego; wydania i kontrole (testy z pokryciem, `make check`, dym Compose, skany)
  wykonuje lokalna kontrola skryptów wydań (`infrastruktura/deploy/wydania/aplikacja.sh`); pliki `.github/workflows` usunięte, CODEOWNERS zostaje.
- **F16** Dokumentacja (PRD, Architecture, Security, API z OpenAPI, UX, Deployment z DNS/rDNS/warm-up,
  Operations runbook, DR) i walidacja końcowa: rejestracja → skrzynka → MFA → wysyłka z DKIM → Sieve →
  zaproszenie z RSVP → sync desktop i mobile → Copilot → panel admina; sprzątanie. Kontrola: instrukcje od zera
  działają; scenariusz końcowy zaliczony.

---

## 7–11. Standardy, testy, błędy, wydajność pracy, niejasności

TypeScript strict, ESLint + Prettier, Rust `clippy -D warnings` i `rustfmt`; nazwy opisowe; komentarze „dlaczego”;
konfiguracja z env walidowana przy starcie; RFC 9457, logi JSON bez treści i danych osobowych, OpenTelemetry;
zakres zmian ograniczony. Testy: jednostkowe, integracyjne, E2E, UI, bezpieczeństwa, wydajności, interop;
pokrycie ≥ 95% linii i gałęzi kodu własnego egzekwowane w CI; nie wyłączać ani nie osłabiać testów. Błędy:
diagnoza → przyczyna → poprawka → weryfikacja; nierozwiązywalne → BLOCKERS. Fazy Serwer i Accounts najwcześniej; buildy
w tle; pakiety wspólne przed klientami. Niejasności: analiza → tabela → wybór → ADR → implementacja, bez pytań.

---

## 12. Definicja Ukończenia

6 repozytoriów z historią; serwer (SMTP, IMAP, POP3, JMAP, CalDAV, CardDAV, DKIM, SPF, DMARC, antyspam,
antywirus); webmail klasy Outlook; Kalendarz, Zadania, Kontakty, Notatki; wielokontowość (Nexus, IMAP; Gmail, M365,
Exchange kontraktowo); realtime; Copilot; Account Center z automatycznymi skrzynkami; panel admina; branding
i design system z 4 motywami; buildy (obrazy, desktop Win/mac/Linux, Android AAB/APK, iOS — albo pipeline
i BLOCKERS); pokrycie ≥ 95% w CI; CI/CD z wydaniami; dokumentacja (faza Dokumentacja) z Deployment i DR Guide; raport
bezpieczeństwa bez High/Critical; raport wydajności z pomiarami; brak TODO/FIXME i atrap
(`rg -n '\b(TODO|FIXME)\b' --glob '!**/test/**' --glob '!**/node_modules/**' --glob '!*.md'` pusty; granice słowa
pomijają nazwę komponentu iCalendar `VTODO`, a pliki Markdown nazywają znaczniki przy opisie tej reguły); usunięte
pliki tymczasowe.
Nota (decyzja właściciela z 12.10.2026 o wydaniach bez GitHub Actions, ADR-0038): w tej definicji „CI” i „CI/CD z wydaniami” znaczą lokalną kontrolę skryptów wydań; nie ma GitHub Actions ani zdalnego repozytorium.

---

## 13. Raport końcowy

Krótki raport: co wykonano per repozytorium; wyniki weryfikacji (testy, pokrycie, skany, pomiary); artefakty
i lokalizacja; zawartość BLOCKERS z jedynym brakującym krokiem; polecenia uruchomienia i lista rekordów DNS
dla `danaco-nexus.pl`.

---

*Koniec dokumentu. Zlecenie — treść źródłowa — Specyfikacja docelowa, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
