# Postęp Nexus Mail

Stan faz według zlecenia (rozdz. 6). Legenda: ukończone · w toku · zablokowane · nierozpoczęte.

| Faza | Stan | Ostatni zweryfikowany commit | Następny krok |
|---|---|---|---|
| F0 Środowisko | ukończone | (ten commit, repo koordynacji) | — |
| F1 Analiza konkurencji i protokołów | w toku | — | `docs/research/competitors.md`, `docs/research/standards.md` |
| F2 Architektura | w toku (ADR 0001–0012, 0015–0019 zapisane) | — | PRD, C4, przepływy, modele danych, diagramy sekwencji |
| F3 Branding i design system | w toku — logo (ADR-0013), assety platform i BIMI, tokeny 4 motywów z testem WCAG AA (258 testów, pokrycie 100%) | `nexus-mail` (packages/brand, packages/design-system) | komponenty web + RN, Storybook, testy wizualne, `docs/design-system/` |
| F4 Serwer pocztowy | w toku — bramka integracyjna zaliczona (9/9); płaszczyzna sterowania: domeny z weryfikacją DNS, DKIM RSA+Ed25519 z rotacją, skrzynki, aliasy, listy, okres próbny, karencja adresów, legal hold, message trace z podpisanych webhooków (format zweryfikowany na żywym Stalwarcie), audyt, OpenAPI 3.1; 132 testy jednostkowe, 2 integracyjne | `nexus-mail-server` (commit płaszczyzny sterowania) | plan produkcyjny: `x:Authentication.directoryId` = katalog OIDC (tokeny Bearer weryfikuje tylko katalog domyślny), `apply_plan` przez klucz API tworzony przy bootstrapie (Basic administratora przestaje działać); skrzynki współdzielone i ACL (RFC 4314), kwarantanna, raporty DMARC, wyszukiwanie; PostgreSQL w stosie deweloperskim |
| F5 Nexus Accounts | bramka zaliczona — 106 testów (jednostkowe + integracyjne na PostgreSQL 18 i Valkey 8), pokrycie 99,4% linii / 95,4% gałęzi; OpenAPI wygenerowane; passkeys testowane pełną ceremonią WebAuthn (programowy uwierzytelniacz); MFA wymuszane przez organizację | `nexus-mail-accounts` (commit bramki F5) | SAML 2.0 i OIDC wejściowe dla organizacji (federacja), hasła aplikacji IMAP/SMTP przez Stalwart |
| F6 Account Center | bramka E2E zaliczona — rejestracja → skrzynka w Account Center (dostępność na żywo, walidacja adresu) → SSO do webmaila → wysyłka i odbiór; trasy `/v1/me/mailboxes` płaszczyzny sterowania, adres skrzynki w tokenach poczty (ADR-0022), wspólny pakiet `@nexus-mail/bff` | `nexus-mail` (Account Center, E2E), `nexus-mail-server`, `nexus-mail-accounts` | zrobione też: aliasy własnych skrzynek, dzienne limity tworzenia (IP i sesja; captcha obowiązuje przy rejestracji w Nexus Accounts), 1 skrzynka dla kont młodszych niż 7 dni, grupy (listy dystrybucyjne z właścicielem), domeny własne z kreatorem DNS i weryfikacją (skrzynki i aliasy we własnej domenie); zakres F6 kompletny — dalej F7 |
| F7 Webmail | w toku — BFF z OIDC i sesją po stronie serwera (ADR-0021), bezpieczne renderowanie HTML z proxy obrazów (ADR-0020), klient JMAP z push SSE, replika IndexedDB z kolejką offline, wyszukiwanie z operatorami, lista wirtualna, czytnik w sandboxie, redaktor z cofaniem wysyłki (HOLDUNTIL) i wysyłką planowaną, odpowiedź automatyczna (VacationResponse), podpisy tożsamości, reguły wiadomości (edytor → skrypt Sieve przez JMAP, RFC 9661, sprawdzone E2E na Stalwarcie), pomoc skrótów klawiszowych („?”), załączniki w redaktorze (upload JMAP); ponad 470 testów jednostkowych monorepo, pokrycie gałęzi ≥ 95% | `nexus-mail` (commit interfejsu webmaila) | E2E Playwright na żywym stosie: logowanie OIDC, wysyłka do siebie i odczyt, wyszukiwanie, cofnięcie, wylogowanie, reguły Sieve, wysyłka z załącznikiem, wątek odpowiedzi (7/7); wątki w czytniku (`MailApi.conversation`: Thread/get + Email/get w jednym żądaniu); stan wysyłania załączników z ponawianiem (RFC 8620 nie przewiduje wznawiania uploadu częściami — plik wysyłany jest ponownie w całości); lista folderu zwinięta do wątków (`collapseThreads`, wyniki wyszukiwania bez zwijania); archiwizacja/usuwanie/przenoszenie obejmuje wiadomości wątku w bieżącym folderze; E2E wątku odpowiedzi zaliczony (wykrył komunikat „wysłano” zasłaniający przycisk redaktora — przeniesiony na lewą stronę) |
| F8 Kalendarz, Zadania, Kontakty, Notatki | w toku — plan (`docs/plan-f8.md`), Stalwart ogłasza JMAP calendars/contacts; `ContactsApi` i `CalendarApi` w `jmap-client`; podpowiedzi adresów z kontaktów w redaktorze (E2E na Stalwarcie; filtr `text` kart dopasowuje całe słowa, bez sortowania po nazwie — dopasowanie prefiksu po stronie klienta); kalendarz E2E: wydarzenie z powtórzeniem i rozwinięcie wystąpień w zakresie (Stalwart przyjmuje `recurrenceRule` z JSCalendar 2.0, odrzuca `recurrenceRules` z RFC 8984); panel „Kalendarz” w webmailu (tydzień, dodawanie i usuwanie wydarzeń; E2E na Stalwarcie); panel „Kontakty” (wyszukiwanie, dodawanie, usuwanie; E2E na Stalwarcie); panel „Zadania” (JSCalendar `Task` w kalendarzu: dodawanie z terminem, wykonanie, usuwanie; E2E na Stalwarcie — zmiana stanu tylko przez częściową aktualizację); panel „Notatki” (wiadomości tekstowe w folderze `Notes`, zgodne z notatkami IMAP Apple/Thunderbird; E2E na Stalwarcie); zaproszenia: `CalendarApi.save(…, invite)` z `sendSchedulingMessages` — uczestnicy przez `calendarAddress` (JSCalendar 2.0); E2E: gość na tym samym serwerze dostaje wydarzenie i `CalendarEventNotification`, odpowiedź `CalendarApi.respond` wraca do organizatora; przyciski „Przyjmij” i „Odrzuć” w panelu „Kalendarz” | `nexus-mail` (jmap-client) | widoki kalendarza i kontaktów w webmailu, podpowiedzi adresów, E2E na Stalwarcie |
| F9 Wielokontowość | w toku — plan `docs/plan-f9.md`; delegacja skrzynek sprawdzona na Stalwarcie (drugie konto w sesji JMAP), replika per konto; `JmapClient.accounts()`; przełącznik kont w nagłówku webmaila | `nexus-mail` (jmap-client, web) | F9 w zakresie webmaila zakończona (panel „Wszystkie skrzynki” i przełącznik kont z E2E; E2E skrzynki udostępnionej zaliczony; ADR-0023: konta IMAP tylko w klientach natywnych) |
| F10 Synchronizacja realtime | w webmailu zakończona poza ręcznym testem Web Push — plan `docs/plan-f10.md`; push SSE obejmuje kalendarze i kontakty (sprawdzone na Stalwarcie), panele odświeżają się po zmianie z innego urządzenia | `nexus-mail` (web) | test ręczny dostarczenia Web Push w przeglądarce (przycisk „Włącz powiadomienia” i odnawianie subskrypcji przy każdej wizycie gotowe; Web Push: `WebPushApi`, service worker `public/sw.js` i `enableNotifications` gotowe; dostarczenie wymaga prawdziwej usługi push — test ręczny; konflikty kolejki offline: komunikat i stan serwera; opóźnienie push ok. 0,3–0,45 s, test z progiem 2 s) |
| F11 Desktop i mobile | w toku — plan `docs/plan-f11.md`; `apps/desktop` (Tauri 2): okno z webmailem, powiadomienia systemowe o nowej poczcie z push JMAP, testy Rust 2/2; `apps/mobile` (Expo 57): logowanie PKCE (`nexus-mobile`), tokeny w Keystore z odświeżaniem, skrzynka odbiorcza, czytnik tekstowy, wysyłka, motywy design systemu, ikony marki; testy 6 plików, 100% linii i gałęzi; APK release zbudowany (Gradle), test Maestro na emulatorze Android 35 zaliczony; Android SDK w `/danaco/cache/android-sdk` | `nexus-mail` (desktop, mobile) | logowanie na emulatorze wobec stosu E2E (`10.0.2.2`), powiadomienia mobilne (brama FCM/APNs), konta IMAP/SMTP (ADR-0023) |
| F12 Asystent (Copilot) | w toku — plan `docs/plan-f12.md`, ADR-0024; `nexus-mail-copilot`: brama modeli (OpenAI/OpenRouter, Anthropic, Gemini, Ollama) z przełączaniem i limitami, prompty z treścią poczty jako danymi, akcje tylko z potwierdzeniem, korpus prompt injection w testach, usługa `assistant` (SSE, JWKS, RFC 9457); 71 testów, 100% linii; streaming na żywej Ollamie zaliczony; webmail: trasa BFF i panel „Copilot”; E2E panelu na stosie z Ollamą zaliczony (streszczenie wiadomości z próbą prompt injection, bez propozycji wysyłki) — bramka F12 spełniona | `nexus-mail-copilot`, `nexus-mail` (web, E2E) | asystent w aplikacjach natywnych, asystenci kalendarza i produktywności |
| F13 Panel administratora | bramka zaliczona w zakresie rdzenia — ADR-0025; `packages/rbac` (92 testy: każda para rola/operacja, granica organizacji, nadawanie ról bez eskalacji); `admin-api` (13004, role i audyt w PostgreSQL, organizacja celu z danych celu, replika organizacji w płaszczyźnie sterowania; 100% linii); `nexus-mail/apps/admin` (13102, BFF); E2E na żywym stosie: właściciel działa, helpdesk dostaje odmowy (domena, samonadanie roli), audyt je pokazuje | `nexus-mail-admin`, `nexus-mail` (admin, E2E), `nexus-mail-server`, `nexus-mail-accounts` | pozostałe widoki: skrzynki i aliasy, grupy, współdzielone, limity, kwarantanna, polityki MFA/haseł/retencji, legal hold, monitoring, message trace |
| F14 Bezpieczeństwo | w toku — plan `docs/plan-f14.md`; skany: gitleaks, osv-scanner (0 High/Critical), Semgrep (poprawione: znacznik AES-GCM, polityki pnpm, akcje CI przypięte do SHA), CodeQL (19 alertów: poprawione DNS rebinding w proxy obrazów i 5× ReDoS, reszta ocenione jako fałszywie dodatnie — `codeql.md`), testssl, ZAP, open relay (brak), STRIDE, ASVS 5.0 L2; raporty `docs/security/skany/` | wszystkie repozytoria | Trivy na obrazach |
| F15 Infrastruktura, CI/CD, wydajność | w toku — plan `docs/plan-f15.md`; obrazy Docker wszystkich usług i `stalwart-init` (plan w trybie recovery, klucz API płaszczyzny sterowania); `nexus-mail-infra/compose` (sekrety `*_FILE`, `compose.dev.yaml` na 127.0.0.1, Caddy, `make secrets|images|check`) | `nexus-mail-infra`, Dockerfile w repozytoriach | uruchomienie Compose, Trivy, obserwowalność, kopie i DR, Helm, Terraform, CI/CD, pomiary wydajności |
| F16 Dokumentacja i walidacja końcowa | nierozpoczęte | — | |

## Stan testów E2E

2026-09-30: pełny zestaw 19 scenariuszy Playwright na żywym stosie (Stalwart, Nexus Accounts, płaszczyzna
sterowania, Account Center, webmail, asystent na Ollamie, `admin-api` i portal administratora) — 19/19
zaliczonych w 3,2 min po zmianach F13/F14 (`tests/e2e`, opis w `docs/testy-e2e.md`).

## Kolejność pracy

F1/F2 (dokumenty wiążące kod) → F4 i F5 równolegle (fundament testów) → pakiety współdzielone
(`jmap-client`, `domain`, `sync`) i F3 → F6, F7, F8 → F9, F10 → F12, F13 → F11 (buildy w tle od F7) →
F14, F15 → F16.

## Ustalenia techniczne (wiążące dla dalszych faz)

- Stalwart 0.16: domyślne wyrażenia `SenderAuth`, `MtaStageData`, `MtaStageAuth`, `MtaStageEhlo` zależą od
  `local_port == 25`; plan przepina je na `listener == 'smtp'` (stos testowy działa na portach zastępczych).
- Zmiany ustawień sesji SMTP działają dopiero po akcji `ReloadSettings` (skrypt stosu wywołuje ją po planie).
- Reguły filtra antyspamowego pochodzą z adresu `spamFilterRulesUrl` (przypięte wydanie v3.0.2); GTUBE
  rozpoznawany jest w temacie wiadomości.
- Domeny testowe muszą mieć sufiks z listy Public Suffix — stos używa `example.com`, `example.net`,
  `example.org` (RFC 2606); TLD `.test` dostaje punkty spamu (`FROM_INVALID`, `ENV_FROM_INVALID`).
- Serwer DNS stosu musi respektować EDNS(0) — resolver Stalwarta na UDP nie przechodzi na TCP.
- Nakładka `pnpm` wskazuje magazyn roota — `env.sh` ustawia `PNPM_CONFIG_STORE_DIR` konta.
- Webhook Stalwarta 0.16: `POST` JSON `{"events":[{"id","createdAt","type","data"}]}`, nagłówek
  `X-Signature` = base64(HMAC-SHA256(sekret, surowa treść)); klucz w `x:WebHook.signatureKey`
  typu `Value` (`secret`) albo `EnvironmentVariable`. Nazwy zdarzeń: `queue.message-queued`,
  `delivery.delivered`, `message-ingest.ham` itd.
- `pg-mem` (dubler PostgreSQL w testach) nie obsługuje `CREATE TABLE IF NOT EXISTS` na istniejącej
  tabeli ani wycofania transakcji — migracje sprawdzają `information_schema.tables`, a transakcje
  testuje się na rejestrującym dublerze.

## Dziennik środowiska

- 2026-09-29: zainstalowane `docker.io` 29.1.3 (dane `/danaco/cache/docker`, `/danaco/cache/containerd`,
  `ip: 127.0.0.1`), `podman` 5.7, `clamav-daemon` 1.5.4; `admin` w grupach `docker`, `kvm`.
