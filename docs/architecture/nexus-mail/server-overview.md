<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/server-overview.md -->
<!-- Responsibility:   Documents server-overview.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Serwer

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
| **Tytuł** | Serwer |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Opisuje serwer poczty Nexus Mail: zawartość katalogu, trasy i konfigurację płaszczyzny sterowania, zadania okresowe, plan Stalwarta i polecenia pracy. |
| **Zakres** | wykaz katalogu, trasy płaszczyzny sterowania, zmienne konfiguracji, zadania okresowe, kwarantanna, skrzynki współdzielone, raporty, rotacja DKIM, plan hosta, polecenia |
| **Poza zakresem** | wdrożenie — [Wdrożenie](deployment.md); eksploatacja — [Runbook operacyjny](operations.md); dokumenty API — pliki `openapi.json` |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [API](api.md) · [Architektura](architecture/README.md) · [Model danych](architecture/data.md) · [Runbook operacyjny](operations.md) |
| **Źródła normatywne** | `apps/control-plane/src/config.ts` · `apps/control-plane/openapi.json` · `tools/nexus-mail-stack/scripts/maintenance.sh` |
| **Zasada nadrzędna** | Gdy opis i kod różnią się, rozstrzyga kod, a opis poprawia się razem z nim. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Wykaz katalogu](#2-wykaz-katalogu)
3. [Płaszczyzna sterowania](#3-płaszczyzna-sterowania)
   - [3.1 Trasy](#31-trasy)
4. [Konfiguracja](#4-konfiguracja)
5. [Zadania okresowe](#5-zadania-okresowe)
6. [Kwarantanna, skrzynki współdzielone, raporty i dokumenty domen](#6-kwarantanna-skrzynki-współdzielone-raporty-i-dokumenty-domen)
7. [Rotacja kluczy DKIM domen systemowych](#7-rotacja-kluczy-dkim-domen-systemowych)
8. [Serwer poczty hosta: plan z jednego generatora](#8-serwer-poczty-hosta-plan-z-jednego-generatora)
9. [Polecenia](#9-polecenia)
10. [Licencja i sprzątanie](#10-licencja-i-sprzątanie)

---

## 1. Przeznaczenie

Serwer poczty Nexus Mail: konfiguracja Stalwarta 0.16.24 (plan NDJSON), lokalny stos deweloperski z kontrolą integracyjną oraz płaszczyzna sterowania NestJS (`apps/control-plane`).
Użytkownicy tego katalogu to zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

---

## 2. Wykaz katalogu

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `CHANGELOG.md` | zmiany serwera | zespół (git) | tak |
| `LICENSE` | licencja kodu własnego | zespół (git) | tak |
| `.github/CODEOWNERS`, `.dockerignore`, `.editorconfig`, `.gitignore`, `.gitleaksignore`, `.prettierignore`, `.prettierrc.json`, `.release-please-manifest.json` | właściciele kodu, wzorce ignorowanych plików, styl, odciski danych testowych gitleaks i manifest wersji | zespół (git) | tak |
| `Dockerfile` | obraz usług serwera | zespół (git) | tak |
| `apps/` | płaszczyzna sterowania (`control-plane`) | zespół (git) | tak |
| `docker/` | obraz `stalwart-init` nakładający plan Stalwarta | zespół (git) | tak |
| `packages/nexus-mail-stalwart-plan` | generator deklaratywnego planu Stalwarta (listenery, TLS, DKIM, SPF, DMARC, antyspam, ClamAV, webhooki) | zespół (git) | tak |
| `packages/nexus-mail-stalwart-client` | typowany klient API zarządzania Stalwarta (JMAP `x:*`) | zespół (git) | tak |
| `packages/dns-zone` | generator rekordów DNS domeny pocztowej, weryfikator rekordów, klient DNS | zespół (git) | tak |
| `packages/mail-connectors` | konektory kont zewnętrznych (IMAP, Gmail, Microsoft 365, Exchange) | zespół (git) | tak |
| `scripts/` | lokalny stos (`dev-stack.sh`: Stalwart, autorytatywny DNS stref testowych, odbiornik SMTP, ClamAV milter), generator planu hosta | zespół (git) | tak |
| `stalwart/environments/` | środowiska planu (deweloperskie porty zastępcze, host produkcji) | zespół (git) | tak |
| `tests/` | testy integracyjne: kontrola serwera i płaszczyzna sterowania na działającym Stalwarcie | zespół (git) | tak |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | zależności i obszar roboczy pnpm | zespół (git) i pnpm | tak |
| `eslint.config.mjs`, `tsconfig.base.json`, `tsconfig.json`, `vitest.config.ts`, `release-please-config.json` | konfiguracja narzędzi | zespół (git) | tak |
| `node_modules/`, `dist/`, `.run/` | zawartość zarządzana przez pnpm, kompilator i stos deweloperski | narzędzia | nie |

---

## 3. Płaszczyzna sterowania

Usługa słucha na `127.0.0.1:13002`. Trasy `/v1/*` (poza `/v1/me/*` i trasami dla Nexus Home) wywołują wyłącznie usługi Nexus Mail (API panelu administratora, zadania okresowe)
tokenem usługowym `Authorization: Bearer …`; osoba, w imieniu której działa usługa, trafia do dziennika audytu z nagłówka `x-nexus-actor`. Trasy `/v1/me/*` przyjmują
token dostępu konta Nexus Home (odbiorca `nexus-mail`, zakres `nexus.mail`, klient Nexus Mail, [ADR-0031](../../adr/nexus-mail/0031-accounts-nexus-home.md)); właścicielem skrzynek
jest `sub` konta Home. Błędy mają format RFC 9457 (`application/problem+json`). Kontrakt: `apps/control-plane/openapi.json` (OpenAPI 3.1, generowany).

### 3.1 Trasy

| Obszar | Punkty końcowe |
|---|---|
| Domeny | `GET/POST /v1/domains`, `GET/DELETE /v1/domains/{name}`, `GET /v1/domains/{name}/dns`, `POST /v1/domains/{name}/verify` |
| DKIM | `POST /v1/domains/{name}/dkim/rotate`, `POST /v1/domains/{name}/dkim/advance` |
| Skrzynki | `GET /v1/mailboxes/availability`, `GET/POST /v1/mailboxes`, `GET/DELETE /v1/mailboxes/{id}`, `…/suspended`, `…/legal-hold`, `…/aliases`; osoba: `GET /v1/me/mailboxes`, `PUT /v1/me/mailboxes/{id}/aliases` |
| Listy dystrybucyjne | `GET/POST /v1/domains/{domain}/lists`, `PUT …/{id}/recipients`, `DELETE …/{id}` |
| Śledzenie wiadomości | `GET /v1/trace`, `POST /internal/webhooks/stalwart` (podpis HMAC-SHA256 w `X-Signature`) |
| Organizacje | `GET /v1/organizations`, `PUT /v1/organizations/{id}`, `GET /v1/organizations/{id}/members` (właściciele skrzynek w domenach organizacji) |
| Konta Nexus Home | `POST /v1/me/mail-token` (token konta na token serwera poczty), `POST /v1/mailboxes/maintenance/sync-accounts` |
| Trasy dla Nexus Home | `POST /v1/service/accounts/{sub}/mailbox` (token `HOME_SERVICE_TOKENS`; skrzynka `<nazwa>@nexus.mail.pl`, idempotentna; [ADR-0100](../../adr/nexus-mail/0100-mailbox-personal-creates-home.md)), `GET /v1/service/addresses/{nazwa}`, `DELETE /v1/service/accounts/{sub}`, `POST /internal/account-events` (`X-Nexus-Sekret`; `konto_usuniete`, `dane_ponad_plan_do_usuniecia`; [ADR-0102](../../adr/nexus-mail/0102-deletion-accounts-home.md), [ADR-0103](../../adr/nexus-mail/0103-data-over-plan-free.md)); wszystkie tylko po pętli zwrotnej, serwer Caddy ich nie wystawia |
| Wystawca tokenów | `GET /mail-tokens/.well-known/openid-configuration`, `GET /mail-tokens/jwks`, `GET /mail-tokens/userinfo` (dla katalogu OIDC Stalwarta) |
| Raporty | `GET /v1/reports/dmarc`, `GET /v1/reports/tls`, `POST /v1/reports/maintenance/collect` i `…/purge` (raporty zbiorcze DMARC i TLS-RPT ze skrzynek `dmarc@` i `tlsrpt@`) |
| Kolejka i monitoring | `GET /v1/queue`, `GET /v1/queue/summary`, `DELETE /v1/queue/{id}`, `GET /v1/monitoring` (usługi, certyfikaty, kolejka) |
| Domeny klientów | `GET /.well-known/mta-sts.txt`, `GET /mail/config-v1.1.xml`, `POST /autodiscover/autodiscover.xml` (po nazwie hosta), `GET /internal/tls-ask` (zgoda dla Caddy `on_demand_tls`), `GET /v1/domains/report-authorizations` |
| Wylogowanie z Home | `POST /v1/auth/backchannel-logout` (token wylogowania OIDC, tabela `session_revocations`) |
| Powiadomienia push | `POST /v1/me/push-devices`, `GET …/{id}/verification`, `DELETE …/{id}`; publiczny odbiór JMAP push `POST /v1/push/receive/{id}.{sekret}` ([ADR-0074](../../adr/nexus-mail/0074-broker-notifications-push.md); FCM i APNs, bez treści wiadomości) |
| Eksport | `GET /v1/me/mailboxes/{id}/export` (mboxrd) |
| Strony rezerwacji | `PUT/DELETE /v1/me/booking-grant` (zgoda osoby), `POST /v1/booking-grants/{sub}/mail-token` (token poczty strony; tylko token usługowy webmaila, [ADR-0076](../../adr/nexus-mail/0076-credential-pages-reservations.md)) |
| Proxy | `GET /v1/me/proxy/image?url=`, `GET /v1/me/proxy/calendar-feed?url=` (obrazy zdalne i kalendarze dla klientów natywnych, token Home; [ADR-0077](../../adr/nexus-mail/0077-proxy-images-and-calendars.md)) |
| Klucze OpenPGP (WKD) | `GET /v1/me/openpgp-keys`, `PUT/DELETE /v1/me/openpgp-keys/{adres}`; publiczny katalog `GET /.well-known/openpgpkey/{domena}/hu/{skrót}` i `…/policy` na hoście `openpgpkey.<domena>` ([ADR-0078](../../adr/nexus-mail/0078-catalog-keys-openpgp.md)) |
| Aktualizacje desktopu | `GET /desktop-releases/{platforma}/{wersja}` (200 z pakietem, 204 gdy aktualna, 404 bez manifestu; [ADR-0079](../../adr/nexus-mail/0079-route-updates-desktop.md)) |
| Dziennik bezpieczeństwa | `GET /v1/security-events` (niepowodzenia logowania i blokady serwera poczty; [ADR-0093](../../adr/nexus-mail/0093-log-security-server-mail.md)) |
| Audyt | `GET /v1/audit` |
| Stan | `GET /health/live`, `GET /health/ready` |

---

## 4. Konfiguracja

Zmienne środowiskowe są walidowane przy starcie (`apps/control-plane/src/config.ts`).

| Zmienna | Znaczenie |
|---|---|
| `DATABASE_URL` | PostgreSQL płaszczyzny sterowania (migracje przy starcie) |
| `STALWART_URL`, `STALWART_API_KEY` albo `STALWART_API_KEY_PATH` | API zarządzania Stalwarta i klucz API konta administracyjnego (z pliku: czytany przy pierwszym użyciu, bo wystawca tokenów musi działać przed Stalwartem) |
| `SERVICE_TOKENS` | tokeny usług uprawnionych do wywołań (po przecinku, co najmniej 32 znaki) |
| `HOME_ISSUER`, `HOME_AUDIENCE`, `HOME_CLIENTS` | wystawca Nexus Home, odbiorca (`nexus-mail`) i klienci Nexus Mail tokenów `/v1/me` |
| `HOME_APP_KEY` | klucz aplikacji Nexus Mail w Home (`nxa_…`, `/api/access/accounts/{sub}`) |
| `PERSONAL_MAIL_DOMAIN` | domena adresów osobistych kont Home: `<login>@<domena>` (domyślnie `nexus.mail.pl`; [ADR-0100](../../adr/nexus-mail/0100-mailbox-personal-creates-home.md)) |
| `HOME_SERVICE_TOKENS`, `HOME_EVENT_SECRETS` | token trasy skrzynki dla Nexus Home i sekret jego zdarzeń konta (po przecinku, co najmniej 32 znaki; puste: trasy odpowiadają 401) |
| `MAIL_TOKEN_ISSUER`, `MAIL_TOKEN_SIGNING_KEY`, `MAIL_TOKEN_PREVIOUS_KEY` | wystawca (kończy się `/mail-tokens`) i klucze ES256 (PKCS#8) tokenów serwera poczty |
| `MAIL_TOKEN_AUDIENCE`, `MAIL_TOKEN_SCOPE`, `MAIL_TOKEN_TTL_SECONDS` | `requireAudience` i `requireScopes` katalogu OIDC Stalwarta oraz czas życia tokenu |
| `ACCOUNT_SYNC_BATCH_SIZE`, `ACCOUNT_SYNC_INTERVAL_HOURS` | synchronizacja kont: liczba kont na przebieg i odstęp sprawdzeń konta |
| `WEBHOOK_SECRET` | wspólny sekret podpisu webhooków Stalwarta (`DANACO_NEXUS_1_WEBHOOK_KEY` po stronie serwera) |
| `SYSTEM_DOMAINS` | domeny platformy (weryfikowane od razu), domyślnie `danaco-nexus.pl` |
| `MAIL_HOST`, `WEB_HOST`, `MAIL_HOST_IPV4`, `MAIL_HOST_IPV6`, `REPORT_DOMAIN` | parametry generowanych rekordów DNS |
| `PUSH_FCM_SERVICE_ACCOUNT_PATH`, `PUSH_APNS_KEY_PATH`, `PUSH_APNS_KEY_ID`, `PUSH_APNS_TEAM_ID`, `PUSH_APNS_TOPIC`, `PUSH_APNS_ENVIRONMENT` | poświadczenia brokera powiadomień jako ścieżki plików sekretów ([ADR-0074](../../adr/nexus-mail/0074-broker-notifications-push.md)); bez nich wysyłka do platformy jest wyłączona i widać to w dzienniku |
| `PUSH_PUBLIC_URL`, `PUSH_MIN_INTERVAL_SECONDS`, `PUSH_MAX_DEVICES` | adres bazowy brokera powiadomień (domyślnie `https://<WEB_HOST>`), najkrótszy odstęp między powiadomieniami do jednego urządzenia, limit urządzeń osoby |
| `DNS_RESOLVER` | resolver do weryfikacji rekordów klientów (`host:port`) |
| `ADDRESS_GRACE_DAYS` | karencja usuniętych adresów (domyślnie 365 dni) |
| `TRACE_RETENTION_DAYS` | retencja message trace; przydziału miejsca skrzynek nie ma ([ADR-0101](../../adr/nexus-mail/0101-mail-without-limits-plan.md)) |
| `MTA_STS_MODE` | tryb polityki MTA-STS domen (`testing` domyślnie, `enforce`); identyfikator w DNS to `${tryb}v1` |
| `BOOKING_SERVICE_TOKENS` | tokeny webmaila otwierające wyłącznie trasę tokenu poczty stron rezerwacji (po przecinku, co najmniej 32 znaki; puste: strony nie odpowiadają) |
| `DESKTOP_RELEASES_DIR` | katalog z manifestem `latest.json` aktualizacji desktopu (puste: trasa `/desktop-releases/` odpowiada 404) |
| `TRUSTED_PROXY_HOPS` | ile serwerów pośredniczących stoi przed usługą (adres klienta z końca `X-Forwarded-For`; Compose: 1) |
| `DANE_CERTIFICATE_PATH` | certyfikat (PEM) hosta poczty dla rekordu DANE domen systemowych; puste: bez rekordu ([ADR-0083](../../adr/nexus-mail/0083-data-and-strategy-tls-sending.md)) |
| `OFFER_POP3` | autokonfiguracja i autodiscover oferują POP3S obok IMAPS |
| `REPORT_BATCH_SIZE`, `REPORT_MAX_ATTACHMENT_BYTES` | liczba wiadomości na skrzynkę i przebieg oraz największy skompresowany załącznik raportu |
| `REPORT_MAIL_RETENTION_DAYS`, `REPORT_DATA_RETENTION_DAYS` | jak długo wiadomości raportów zostają w skrzynce po przeczytaniu i jak długo zestawienia w bazie |
| `TRASH_EXPUNGE_DAYS` | po ilu dniach serwer poczty sam opróżnia Kosz i Spam (domyślnie 30); wyłączone, dopóki jakakolwiek skrzynka ma blokadę prawną ([ADR-0037](../../adr/nexus-mail/0037-legal-hold-permissions-server.md)) |
| `EXPORT_MAX_MESSAGE_BYTES` | największa pojedyncza wiadomość eksportu skrzynki |
| `MONITOR_CERTIFICATE_TARGETS` | punkty TLS `host:port`, których ważność certyfikatu pokazuje monitoring |

---

## 5. Zadania okresowe

Harmonogram jest w `infrastruktura` (`scripts/maintenance.sh`).

| Zadanie | Trasa | Częstotliwość | Działanie |
|---|---|---|---|
| `flush-push` | `POST /v1/push/maintenance/flush` | co minutę | wysyła powiadomienia wstrzymane przez odstęp `PUSH_MIN_INTERVAL_SECONDS` |
| `wake-snoozed` | `POST /v1/mailboxes/maintenance/wake-snoozed` | co minutę | przenosi z folderu `Snoozed` do Odebranych nieprzeczytane wiadomości, których termin zapisany w słowie kluczowym `$snooze-RRRRMMDDTGGMMZ` minął ([ADR-0051](../../adr/nexus-mail/0051-data-user-in-mailbox.md)) |
| `sync-accounts` | `POST /v1/mailboxes/maintenance/sync-accounts` | co godzinę | usuwa dane kont, których Nexus Home już nie zna (`konto_nieznane`), tym samym kodem co zdarzenie `konto_usuniete`; zostają tylko skrzynki pod blokadą prawną, a po jej zdjęciu znikają w kolejnym przebiegu ([ADR-0110](../../adr/nexus-mail/0110-lock-legal-at-deletion-accounts.md)); zwalnia też rezerwacje adresów po karencji |
| `collect-reports` | `POST /v1/reports/maintenance/collect` | co godzinę | zbiera raporty DMARC i TLS-RPT |
| `reseal-credentials` | `POST /v1/external-accounts/maintenance/reseal` | codziennie | zapisuje ponownie poświadczenia kont zewnętrznych zaszyfrowane starszym kluczem głównym |
| `advance-dkim` | `POST /v1/domains/maintenance/advance-dkim` | codziennie, dla wszystkich domen | kolejny krok rotacji kluczy DKIM |
| `apply-retention` | `POST /v1/organizations/maintenance/apply-retention` | codziennie | usuwa wiadomości starsze niż retencja organizacji (`PUT /v1/organizations/{id}/retention`), z pominięciem skrzynek pod blokadą prawną; paczka `RETENTION_BATCH_SIZE` (domyślnie 500); woła `Email/query` i `Email/set` na kontach użytkowników kluczem API administratora (uprawnienia `Inherit`, jak klucz ze `stalwart-init`); sprawdza to `tests/integration/retention.test.ts` na działającym Stalwarcie |
| `purge-trace`, `purge-reports` | `POST /v1/trace/maintenance/purge`, `POST /v1/reports/maintenance/purge` | codziennie | usuwa ślad wiadomości i sparsowane raporty po okresie retencji |

---

## 6. Kwarantanna, skrzynki współdzielone, raporty i dokumenty domen

| Temat | Opis |
|---|---|
| Kwarantanna ([ADR-0029](../../adr/nexus-mail/0029-quarantine.md)) | spam trafia do folderu Junk skrzynki; `GET /v1/organizations/{id}/quarantine?limit=` zwraca z folderów Junk skrzynek domen organizacji tylko nagłówki (nadawca, temat, `receivedAt`, wynik z `X-Spam-Score`, które Stalwart 0.16 dopisuje obok `X-Spam-Status: Yes\|No`; `X-Spam-Status` ze `score=` jako zapasowe), nigdy treści; `POST …/quarantine/{mailboxId}/{emailId}/release` przenosi wiadomość do Inbox (`$junk` zdjęte, `$notjunk` ustawione); `DELETE …/quarantine/{mailboxId}/{emailId}` ją usuwa, a w skrzynce pod blokadą prawną kończy się 409; każda operacja, także odczyt, trafia do audytu; test `tests/integration/quarantine.test.ts` sprawdza to na działającym Stalwarcie (filtr deweloperski nie oznacza GTUBE od zaufanej domeny lokalnej jako spamu, więc test umieszcza wiadomości w Junk przez IMAP APPEND) |
| Skrzynki współdzielone ([ADR-0030](../../adr/nexus-mail/0030-mailboxes-shared.md)) | `POST /v1/organizations/{id}/shared-mailboxes` zakłada w zweryfikowanej domenie organizacji konto grupowe Stalwarta (bez hasła i właściciela; nazwy ról typu `biuro` są dozwolone w domenach klienta); `PUT …/shared-mailboxes/{mailboxId}/members` z `{ address, rights: "read" \| "read-send" }` nadaje skrzynce użytkownika tej samej organizacji prawa JMAP `shareWith` (RFC 4314 w Stalwarcie) do każdego folderu skrzynki współdzielonej; `read-send` dodaje `mayAddItems`, `mayRemoveItems` i `maySubmit` oraz członkostwo w koncie grupowym (`memberGroupIds`), bez którego Stalwart 0.16.24 nie pozwala wysłać jako skrzynka; `DELETE …/members/{memberId}` odbiera prawa i członkostwo, `DELETE …/shared-mailboxes/{mailboxId}` usuwa skrzynkę (409 pod blokadą prawną); nadania są w tabeli `shared_mailbox_grants`, każda zmiana trafia do audytu; test integracyjny `tests/integration/shared-mailbox.test.ts` |
| Raporty zbiorcze ([ADR-0039](../../adr/nexus-mail/0039-reports-dmarc-and-tls-rpt.md)) | `collect-reports` czyta przez JMAP skrzynki `dmarc@` i `tlsrpt@` domeny `REPORT_DOMAIN`, rozpakowuje załączniki (gzip, ZIP, XML; limit rozmiaru po rozpakowaniu), parsuje je ścisłym parserem XML bez DOCTYPE i encji (RFC 7489, RFC 8460), zapisuje zestawienia i oznacza wiadomość kluczem `$processed`; raport nieparsowalny zostaje nieoznaczony i trafia do dziennika zadania |
| Dokumenty domen klientów ([ADR-0035](../../adr/nexus-mail/0035-mta-sts-and-autoconfiguration-domains-clients.md)) | `mta-sts.`, `autoconfig.` i `autodiscover.` domeny zweryfikowanej wskazują CNAME-em na host usługi; serwer Caddy (`on_demand_tls`, `ask` równe `/internal/tls-ask`) wydaje certyfikat tylko dla takich nazw, a płaszczyzna sterowania zwraca politykę lub konfigurację klienta według nagłówka `Host`; fragment produkcyjnego serwera Caddy należy do konfiguracji serwera |

---

## 7. Rotacja kluczy DKIM domen systemowych

Domena systemowa (`SYSTEM_DOMAINS`) istnieje najpierw w planie serwera z kluczami `r202609` i `e202609`. Pierwsze `POST /v1/domains` dla jej nazwy nie tworzy kluczy od nowa,
tylko przejmuje istniejące (`adoptKeys`): zapisuje je w bazie płaszczyzny sterowania z publiczną częścią odczytaną z rekordu DNS (`p=`) w Stalwarcie. Klucz, którego części publicznej
nie da się odczytać, zostaje przy serwerze; gdy nie ma żadnego aktywnego klucza, powstaje nowa para. Od tego momentu rotacja jest taka jak dla domen klientów:
`POST /v1/domains/{name}/dkim/rotate` dodaje klucze w stanie oczekującym (409 `rotation-in-progress`, gdy rotacja trwa), po publikacji rekordów DNS `…/dkim/advance`
(zadanie `advance-dkim`) uaktywnia nowe i wycofuje dotychczasowe, a wycofany klucz jest usuwany po okresie karencji.

---

## 8. Serwer poczty hosta: plan z jednego generatora

`packages/nexus-mail-stalwart-plan` generuje zarówno plan dla Compose (`--container`, zmienne środowiskowe), jak i plan serwera produkcyjnego z pliku środowiska
wskazanego zmienną `DANACO_NEXUS_1_MAIL_HOST_ENVIRONMENT` (plik należy do konfiguracji serwera). Skrypt `tools/nexus-mail-server/render-host-plan.sh [--check] <katalog>` zapisuje dwa pliki: etap pierwszy
(`--without-oidc`: konta systemowe z haseł w plikach, katalog wewnętrzny) i etap końcowy (katalog tokenów poczty domyślny, konta bez poświadczeń).
`--check` porównuje wynik z plikami w katalogu zamiast je zapisywać; pliki z `nexus/deploy/poczta` są przez to odtwarzalne ([ADR-0036](../../adr/nexus-mail/0036-plan-host-with-one-generator.md)).

Zmienne trybu `--container` poza opisanymi powyżej:

| Zmienna | Znaczenie |
|---|---|
| `SIEVE_MAX_REDIRECTS`, `SIEVE_MAX_OUT_MESSAGES` | limity interpretera Sieve (domyślnie 3 i 3) |
| `SPAM_GREYLIST_MINUTES` | 0 = wyłączone ([ADR-0033](../../adr/nexus-mail/0033-antyspam.md)) |
| `WARMUP_DAILY_LIMIT` | dobowy pułap wysyłki całego serwera na czas rozgrzewania adresu IP; bez zmiennej brak pułapu |

Plan nie ustawia limitów na konto ani progu nowych kont ([ADR-0101](../../adr/nexus-mail/0101-mail-without-limits-plan.md)). Nazwy pól Sieve i działanie pułapu bez klucza
`MtaOutboundThrottle` sprawdza `plan.py sprawdz --schemat` na działającym serwerze.

---

## 9. Polecenia

```bash
. ../env.sh
pnpm install
pnpm lint && pnpm typecheck
pnpm test:cov                 # testy jednostkowe, próg 95% linii i gałęzi
scripts/dev-stack.sh up       # lokalny stos na 127.0.0.1
pnpm test:integration         # kontrola serwera i płaszczyzna sterowania na działającym Stalwarcie
pnpm build
pnpm openapi:export           # po zmianie kontrolerów; kontrola wydania wykonuje openapi:check
```

---

## 10. Licencja i sprzątanie

Kod własny: własność Danaco, wszelkie prawa zastrzeżone ([licencja](../../../LICENSE)). Stalwart działa jako niezmodyfikowany, odrębny program na licencji AGPL-3.0-only
([ADR-0001](../../adr/nexus-mail/0001-server-mail-stalwart.md)). Zbędny plik usuwa się `git rm` razem z wpisem w wykazie katalogu; plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

---

*Koniec dokumentu. Serwer — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
