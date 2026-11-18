<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Nexus Mail — Stos etapu i wydania

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Stos etapu i wydania |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator |
| **Przeznaczenie** | Opisuje stos Docker Compose etapu Nexus Mail na danaco-nexus, wydania, instalację etapu, sekrety, wpisy w Nexus Home i kolejność uruchomienia production. |
| **Zakres** | etapy, wersja i wydania, instalacja etapu, sekrety etapu, wpisy w Nexus Home, kolejność uruchomienia production, sondy i alarmy, wykaz katalogu |
| **Poza zakresem** | pliki Compose i polecenia — [Infrastruktura](../../README.md); wdrożenie samodzielnego hosta — [Wdrożenie](../../../dokumentacja/deployment.md) |
| **Dokument nadrzędny** | [Infrastruktura](../../README.md) |
| **Dokumenty powiązane** | [Infrastruktura](../../README.md) · [Wdrożenie](../../../dokumentacja/deployment.md) · [Rejestr blokad](../../../dokumentacja/blokady.md) · [Runbook operacyjny](../../../dokumentacja/operations.md) |
| **Źródła normatywne** | `stack.sh` · `zaloz-etap.sh` · `uprawnienia-sekretow.sh` · `production.env` · `staging.env` · `../wydania/aplikacja.sh` |
| **Zasada nadrzędna** | W opisie są tylko nazwy i ścieżki sekretów, nigdy wartości. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Kto korzysta](#2-kto-korzysta)
   - [2.1 Trasy serwera Caddy etapu](#21-trasy-serwera-caddy-etapu)
3. [Wersja](#3-wersja)
4. [Instalacja etapu](#4-instalacja-etapu)
   - [4.1 Sekrety etapu produkcyjnego (`…/nexus-mail/production/`)](#41-sekrety-etapu-produkcyjnego-nexus-mailproduction)
   - [4.2 Wpisy w Nexus Home etapu produkcyjnego](#42-wpisy-w-nexus-home-etapu-produkcyjnego)
5. [Uruchomienie production — lista kontrolna](#5-uruchomienie-production--lista-kontrolna)
6. [Sondy i alarmy](#6-sondy-i-alarmy)
7. [Wykaz katalogu](#7-wykaz-katalogu)
8. [Sprzątanie](#8-sprzątanie)

---

## 1. Przeznaczenie

Jeden stos Docker Compose na etap; wydania wspólnymi skryptami `repozytorium/wydania` z konfiguracją
`nexus-mail.conf` i hakami `../wydania/aplikacja.sh` ([ADR-0032](../../../dokumentacja/adr/0032-jeden-adres-i-serwer-poczty-hosta.md)). Ten opis zawiera też komplet kroków
uruchomienia production i listę sekretów do założenia (tylko nazwy i ścieżki, nigdy wartości).

---

## 2. Kto korzysta

Administrator hosta (konto `danaco-official`, root) i skrypty wydań.

| Etap | Adres | Serwer poczty | Nakładka |
|---|---|---|---|
| production | `https://poczta.danaco-nexus.pl` (webmail), `/ustawienia`, `/admin` | Stalwart hosta `danaco-poczta` (API `127.0.0.1:8080`) | `compose.host-mail.yaml` |
| staging | `https://test-poczta.danaco-nexus.pl` (hasło stagingu) | własny Stalwart stosu, bez portów poczty | `compose.host-staging.yaml` |

Obie nakładki idą z `compose.host.yaml` (sekrety z `SECRETS_DIR`, dane w `DATA_DIR`, obrazy wersji). Porty
na 127.0.0.1: production 8910–8917, staging 8900–8908 (`<etap>.env`); porty 8917 i 8908 należą do asystenta (`PORT_ASSISTANT`).

Usługa asystenta dochodzi do etapu, gdy `<etap>.env` ma `NEXUS_API_URL` (`stack.sh` dołącza wtedy `compose.host-assistant.yaml`, na produkcji także `compose.host-mail-assistant.yaml`: asystent w sieci hosta na `127.0.0.1:PORT_ASSISTANT` jako konto `danaco-nexus-mail`, bo webmail produkcji w sieci hosta nie rozwiązuje nazwy usługi `assistant`; test dymny sprawdza jej `/health`):
production `https://danaco-nexus.pl`, staging `https://test.danaco-nexus.pl`. Serwer Caddy na obu etapach przekazuje `/api/conversations` i `/api/runs` z tokenem Bearer do aplikacji Nexus.

### 2.1 Trasy serwera Caddy etapu

Serwer Caddy (`repozytorium/platforma/caddy`, fragment `(danaco-nexus-mail)`) musi kierować publiczne ścieżki hosta poczty do tych usług; wzorem jest `compose/caddy/Caddyfile`.
Ścieżki spoza tabeli trafiają do webmaila.

| Ścieżka | Usługa | Port production | Port stagingu |
|---|---|---|---|
| `/jmap*`, `/.well-known/jmap`, `/dav/*`, `/.well-known/caldav`, `/.well-known/carddav` | serwer poczty (Stalwart) | 8080 (host) | 8907 |
| `/v1/me/mail-token`, `/v1/auth/backchannel-logout`, `/v1/me/push-devices*`, `/v1/push/receive/*`, `/v1/me/proxy/*`, `/v1/me/openpgp-keys*`, `/desktop-releases/*` | płaszczyzna sterowania | 8913 | 8903 |
| `/v1/assistant/*` | asystent | 8917 | 8908 |
| `/ustawienia*` | ustawienia (Account Center) | 8911 | 8901 |
| `/admin*` | portal administratora | 8912 | 8902 |
| pozostałe | webmail | 8910 | 8900 |

Staging chroni hasło, ale ruch z tokenem Bearer na `/v1/*` i `/jmap*` ma przechodzić bez niego (decyzja właściciela z 12.10.2026; klienci natywni nie mogą wysłać dwóch nagłówków `Authorization`). Sprawdzenie: `curl -sI -H 'Authorization: Bearer x' https://test-poczta.danaco-nexus.pl/jmap/session` nie może zwracać `www-authenticate: Basic`.

---

## 3. Wersja

Obrazy `nexus-mail/<usługa>:<znacznik>` (control-plane, admin-api, web, account-center, admin, stalwart-init, assistant)
oraz `nexus-mail/wersje/<znacznik>` z plikami Compose, ustawieniami etapów, `obrazy.env` i `obrazy.id`.
Jednostka `danaco-nexus-mail@<etap>` uruchamia `stack.sh` z wersji, na którą wskazuje etap.

Projekt Compose etapu: `nexus-mail-<staging|production>` (`staging` → `staging`, `production` → `production`), kontenery `nexus-mail-<staging|production>-<usługa>-1`, sieć `nexus-mail-<staging|production>_internal`.
Pliki ustawień etapów to `staging.env` i `production.env`; `stack.sh`, `zaloz-etap.sh` i `uprawnienia-sekretow.sh` przyjmują etap także w dawnej pisowni (`przedsionek`\|`staging`, `produkcja`\|`production`).
Dawny projekt `nexus-mail-<przedsionek|produkcja>` zajmowałby porty hosta, więc `up` najpierw likwiduje go jednorazowo (`docker compose -p <stary> down --remove-orphans`, bez `-v`; dane leżą w montowaniach bind `DATA_DIR`
i zostają) i wypisuje na stderr „migrating compose project <stary> -> <nowy>”. `stop` i `down` obejmują także dawny projekt, jeśli ma kontenery.

```bash
W=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania
$W/zbuduj.sh nexus-mail                        # kontrola (lint, typy, testy z pokryciem, make check, integracyjne, dym Compose) i obrazy; ostatni wiersz: znacznik
sudo $W/wypchnij.sh nexus-mail staging     # test dymny stagingu, potem E2E
sudo $W/wypchnij.sh nexus-mail production
sudo $W/cofnij.sh nexus-mail 1
```

Kontrola lokalna zastępuje CI (nie ma GitHub Actions, repozytorium nie ma zdalnego): `zbuduj.sh` uruchamia
`test:cov` w `aplikacja`, `serwer` i `administracja` (próg 95% linii i gałęzi z `vitest.config.ts`), `make -C infrastruktura check`,
testy integracyjne serwera na stosie lokalnym (pomija je `NEXUS_MAIL_BEZ_INTEGRACYJNYCH=1`) i test dymny Compose na obrazach
wersji (pomija go `NEXUS_MAIL_BEZ_DYMU_COMPOSE=1`). Kontrola ma też przygotowane skany gitleaks, osv-scanner i trivy (źródła, zależności, obrazy wersji; ADR-0095);
pomija je `NEXUS_MAIL_BEZ_SKANOW=1`, a żaden etap realizacji ich nie uruchamia.

---

## 4. Instalacja etapu

| Co | Gdzie |
|---|---|
| jednostka | `/etc/systemd/system/danaco-nexus-mail@.service`: jedynym źródłem jest szablon `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/danaco-nexus-mail@.service.szablon` (decyzja D7), renderowany `platforma/jednostki/renderuj.py` do repozytorium konfiguracji serwera i instalowany `danaco-config-deploy`; włączenie `danaco-nexus-mail@<etap>` przez wiersz `enabled.tsv` tego repozytorium (bez `systemctl enable`) |
| sekrety | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-mail/<production|staging>/` (`root:root 0700`; pliki `root:root 0640` z wpisem ACL `u:<uid>:r` tylko dla kont kontenerów, które je czytają: 1000 `node` — płaszczyzna sterowania, admin-api, web, account-center, admin (staging); 2000 `stalwart` — `stalwart-init`, `stalwart`; 999 `postgres`; 100 `curl_user` — `maintenance` (staging); 1076 `danaco-nexus-mail` — na produkcji wszystkie usługi w sieci hosta (płaszczyzna sterowania, admin-api, web, account-center, admin, `maintenance`); Compose montuje plik razem z jego właścicielem, trybem i ACL, więc nic nie jest czytelne dla wszystkich); zakłada je `zaloz-etap.sh`, uprawnienia ustawia `uprawnienia-sekretow.sh` (też przy każdym `stack.sh … up` jako root) |
| klucz API Stalwarta (staging) | `…/staging/stalwart-credentials/stalwart_api_key` — zapisuje `stalwart-init` (uid 2000, tryb 0640 przez `API_KEY_FILE_MODE`), czyta płaszczyzna sterowania (uid 1000); katalog `2000:2000 0750` z ACL `u:1000:r-x` i domyślnym ACL `u:1000:r`, więc plik nie jest czytelny dla pozostałych kont hosta |
| klucz API Stalwarta (production) | `…/production/stalwart/stalwart_api_key` — klucz konta `administrator@danaco-nexus.pl` serwera `danaco-poczta`, tworzy go `nexus/deploy/poczta/zastosuj.sh --recovery`; katalog `root:root 0750` z ACL `u:1076:r-x`, plik z `u:1076:r` |
| konto procesów produkcji | usługi produkcji w sieci hosta (`compose.host-mail.yaml`) działają jako konto hosta `danaco-nexus-mail` (UID i GID 1076; `user: '1076:1076'`, decyzja D32), nie jako `node` obrazu: w sieci hosta UID procesu kontenera jest UID hosta, a UID 1000 (`danaco-breakglass`) ma wyjątek reguły nftables `danaco_api_egress`. Konto zakłada `danaco-accounts create danaco-nexus-mail` (wiersz w `/danaco-nexus/danaco-config/danaco-users-config/accounts.tsv`); proxy ruchu wychodzącego przyjmuje je z listy `clients` w `egress.json` bramy |
| ruch wychodzący | płaszczyzna sterowania łączy się z FCM i z dostawcami kont zewnętrznych przez proxy `danaco-api-gateway egress`: produkcja `HTTPS_PROXY=http://127.0.0.1:18482` (`compose.host-mail.yaml`), staging `HTTPS_PROXY=http://172.20.0.1:18482` z nasłuchu proxy w sieci `internal` o stałej podsieci `172.20.0.0/16` (`compose.host-staging.yaml`, reguła ufw z decyzji D31); opis ścieżek: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/OUTBOUND-TRAFFIC.md` |
| staging: TLS i DKIM serwera stosu | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-mail/staging/tls/{mail.crt,mail.key,ca.crt}`, `dkim/<domena>/{rsa.key,ed25519.key}` |
| dane | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/<production|staging>/nexus-mail/data/{postgres,valkey,desktop-releases}` (staging także `stalwart`; poświadczenia `stalwart-credentials` są sekretem i leżą w katalogu sekretów); w `desktop-releases` leży `latest.json` aktualizacji desktopu (ADR-0079) |
| Nexus Home etapu | `NEXUS_HOME_KLUCZE_APLIKACJI` z `nexus-mail` i `NEXUS_HOME_OIDC_ADRESY_KLIENTOW` — wpisy niżej |
| serwer Caddy | `repozytorium/platforma/caddy` (`poczta.`, `test-poczta.`); domeny klientów: `caddy-domeny-klientow.caddy` |
| domeny poczty w płaszczyźnie sterowania | po pierwszym starcie etapu każda domena z `MAIL_DOMAINS` raz: `POST http://127.0.0.1:<PORT_CONTROL_PLANE>/v1/domains` z `{"name": "<domena>"}` i tokenem `control_plane_service_token`; domenę, którą serwer poczty już ma z planu, płaszczyzna przejmuje razem z jej kluczami DKIM. Bez tego zakładanie skrzynek kończy się 404 `domain-not-found` |

### 4.1 Sekrety etapu produkcyjnego (`…/nexus-mail/production/`)

| Plik | Treść | Skąd |
|---|---|---|
| `postgres_password` | hasło PostgreSQL stosu | `zaloz-etap.sh` (losowe) |
| `control_plane_database_url`, `admin_database_url` | adresy baz `control` i `admin` (`postgres://nexus:<hasło>@127.0.0.1:8915/<baza>`) | `zaloz-etap.sh` (razem z hasłem) |
| `home_app_key` | klucz aplikacji `nexus-mail` w Nexus Home (`nxa_…`) | `nexus-home-cli klucz-aplikacji nexus-mail` (Home trzyma tylko skrót) |
| `mail_token_signing_key` | klucz ES256 (PKCS#8) tokenów serwera poczty | `zaloz-etap.sh` (`openssl genpkey`) |
| `control_plane_service_token` | token usługowy płaszczyzny sterowania (admin-api, zadania, operator) | `zaloz-etap.sh` |
| `booking_service_token` | token usługowy webmaila dla tokenów poczty stron rezerwacji (ADR-0076): ta sama wartość jako `BOOKING_SERVICE_TOKENS` płaszczyzny sterowania i `BOOKING_SERVICE_TOKEN` webmaila; otwiera wyłącznie trasę `/v1/booking-grants/{sub}/mail-token` | `zaloz-etap.sh` (losowy) |
| `valkey_password` | hasło Valkey etapu (ADR-0092); trafia do pliku konfiguracyjnego kontenera, nie do argumentów procesu | `zaloz-etap.sh` (losowe) |
| `web_valkey_url`, `center_valkey_url`, `admin_valkey_url` | adresy baz Valkey 2, 3 i 4 z hasłem (`redis://:<hasło>@<host>:<port>/<n>`; produkcja `127.0.0.1:8916`, przedsionek `valkey:6379`) dla `VALKEY_URL_FILE` aplikacji web | `zaloz-etap.sh` (razem z hasłem) |
| `home_service_token` | token Nexus Home dla trasy skrzynki `POST /v1/service/accounts/{sub}/mailbox` (ADR-0100): ta sama wartość jako `HOME_SERVICE_TOKENS` płaszczyzny sterowania i plik `sekrety/nexus-mail-sekret-usluga` w Home; otwiera wyłącznie tę trasę, a serwer Caddy jej nie wystawia | `zaloz-etap.sh` (losowy) |
| `home_event_secret` | sekret zdarzeń konta Home (`konto_usuniete`, `dane_ponad_plan_do_usuniecia`) w nagłówku `X-Nexus-Sekret` trasy `/wewnetrzne/zdarzenia-konta` (ADR-0102): ta sama wartość jako `HOME_EVENT_SECRETS` i plik `sekrety/zdarzenia-mail` w Home; serwer Caddy trasy nie wystawia | `zaloz-etap.sh` (losowy) |
| `webhook_secret` | klucz podpisu webhooków Stalwarta; ta sama wartość jako `NEXUS_WEBHOOK_KEY` w `/etc/danaco/secrets/danaco-mail/stalwart.env` | `zaloz-etap.sh` zapisuje oba |
| `web_session_key`, `center_session_key`, `admin_session_key` | klucze sesji aplikacji Next.js | `zaloz-etap.sh` |
| `platform-owners.env` | `PLATFORM_OWNERS=<sub>[,<sub>…]` — konta Home, które pierwsze otwierają portal | `zaloz-etap.sh --wlasciciele …` |
| `stalwart/stalwart_api_key` | klucz API konta `administrator` serwera poczty hosta | `zastosuj.sh --recovery` (nexus) |
| `connector_kek` (opcjonalny) | klucz nadrzędny poświadczeń kont zewnętrznych: 32 bajty base64, kilka po przecinku przy rotacji (pierwszy szyfruje); jego obecność włącza `compose.external-accounts.yaml` (ADR-0070) | `openssl rand -base64 32`, ręcznie |
| `google_oauth_client_secret`, `microsoft_oauth_client_secret` (z `connector_kek`) | sekrety aplikacji OAuth; pusty plik = dostawca niedostępny. Identyfikatory klientów: `GOOGLE_OAUTH_CLIENT_ID`, `MICROSOFT_OAUTH_CLIENT_ID` (i `MICROSOFT_OAUTH_TENANT`) w `<etap>.env`; adres powrotu aplikacji: `https://<host poczty>/auth/external/callback` | konsola Google Cloud, Azure (właściciel) |
| `fcm_service_account`, `apns_key` (opcjonalne, razem) | broker powiadomień push (ADR-0074): plik JSON konta usługi projektu Firebase (FCM HTTP v1) i klucz `.p8` uwierzytelniania Apple (APNs); obecność obu plików włącza `compose.push.yaml`, pusty plik = ta platforma wyłączona (log `push-disabled`). Identyfikatory: `PUSH_APNS_KEY_ID`, `PUSH_APNS_TEAM_ID` (i `PUSH_APNS_TOPIC`, `PUSH_APNS_ENVIRONMENT`) w `<etap>.env` | konsola Firebase, Apple Developer (właściciel) |
| `/etc/danaco/secrets/danaco-nexus-1.0/nexus-mail/e2e-konto.json` | `{"adres": "…", "haslo": "…"}` — hasło aplikacji skrzynki próbnej do obiegu w `scenariusz_poczty.py` (opcjonalny) | ręcznie, po założeniu skrzynki |

`zaloz-etap.sh production --sprawdz` wypisuje, co zostałoby założone i czego brakuje; niczego nie zmienia (kod 1, gdy czegoś brakuje).

### 4.2 Wpisy w Nexus Home etapu produkcyjnego

Plik `/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/production/nexus-home.env` (sekrety stosu Home; wartości poza repozytorium):

| Zmienna | Dopisać |
|---|---|
| `NEXUS_HOME_KLUCZE_APLIKACJI` | skrót SHA-256 klucza `nexus-mail` obok wpisów `nexus` i `nexus-one` |
| `NEXUS_HOME_OIDC_ADRESY_KLIENTOW` | JSON niżej |

```json
{
  "nexus-mail-web": {
    "powrot": ["https://poczta.danaco-nexus.pl/auth/callback"],
    "wylogowanie": ["https://poczta.danaco-nexus.pl/"]
  },
  "nexus-mail-account-center": {
    "powrot": ["https://poczta.danaco-nexus.pl/ustawienia/auth/callback"],
    "wylogowanie": ["https://poczta.danaco-nexus.pl/ustawienia/"]
  },
  "nexus-mail-admin": {
    "powrot": ["https://poczta.danaco-nexus.pl/admin/auth/callback"],
    "wylogowanie": ["https://poczta.danaco-nexus.pl/admin/"]
  },
  "nexus-mail-mobile": {
    "powrot": ["pl.danaco-core.nexus-mail://callback"],
    "wylogowanie": []
  },
  "nexus-mail-desktop": {
    "powrot": ["pl.danaco-core.nexus-mail://callback"],
    "wylogowanie": []
  }
}
```

Adres powrotu klientów mobilnego i desktopowego (RFC 8252, schemat własny w odwróconej domenie) musi być identyczny z tym, który buduje
`makeRedirectUri({ scheme: 'pl.danaco-core.nexus-mail', path: 'callback' })` w `aplikacja/apps/mobile/App.tsx`. Ten sam wpis
(z adresami `https://test-poczta.danaco-nexus.pl/…` dla klientów web) trzeba dopisać w `…/nexus-home/staging/` — staging też
nie ma klienta `nexus-mail-mobile`. Po zmianie restart `danaco-nexus-home.service` (i instancji stagingu). Wylogowanie
jednokrotne: po wdrożeniu odbiorcy w Home klient dostaje `backchannel_logout_uri`
`https://poczta.danaco-nexus.pl/v1/auth/backchannel-logout` (trasa serwera Caddy: `compose/caddy/Caddyfile` oraz fragment `(danaco-nexus-mail)` serwera Caddy platformy; odbiorca w płaszczyźnie
sterowania już działa, nadawcą jest Home — zadanie bezpieczeństwa). Do chwili, gdy Home je wyśle, unieważnienie konta dociera do
Nexus Mail przy najbliższej wymianie tokenu albo pętli `sync-accounts`.

---

## 5. Uruchomienie production — lista kontrolna

Wszystko poniżej wykonuje administrator; nic z tego nie jest uruchamiane przez repozytorium. production nie zatrzymuje żaden
element zewnętrzny poza pozycjami z [rejestru blokad](../../../dokumentacja/blokady.md). Skróty ścieżek:
`MONO=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0`,
`STOS=$MONO/nexus-mail/infrastruktura/deploy/stos`, `POCZTA=$MONO/nexus/deploy/poczta`,
`SEK=/etc/danaco/secrets/danaco-nexus-1.0/nexus-mail/production`. Jednostek nie włącza się poleceniem `systemctl enable`:
stan włączenia prowadzi `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/enabled.tsv`, a pliki wdraża
`danaco-config-deploy --deploy --area systemd`.

| Nr | Krok | Polecenia (w tej kolejności) | Kontrola przed przejściem dalej |
|---|---|---|---|
| 1 | Decyzje przed pracą | POP3S 995, ManageSieve 4190 i IMAP 143 są w planie hosta (Definicja Ukończenia); antywirus (decyzja D19, fail-open): milter `127.0.0.1:7357` jest w planie hosta, a na hoście potrzebne są usługi `clamav-milter` (`MilterSocket inet:7357@127.0.0.1`, `OnInfected Reject`, `OnFail Accept`) i `clamav-freshclam` (wiersze `enabled.tsv` i plik ustawień w repozytorium konfiguracji serwera); drugi składnik logowania, klucze dostępu i captcha należą do Nexus Home | wpisy [rejestru blokad](../../../dokumentacja/blokady.md) rozstrzygnięte albo przyjęte jako ograniczenie |
| 2 | Nexus Home produkcyjny | `sudo -u danaco-nexus nexus-home-cli klucz-aplikacji nexus-mail` (klucz drukowany raz → plik `$SEK/home_app_key`, skrót do `NEXUS_HOME_KLUCZE_APLIKACJI`); w pliku środowiska Home (rozdz. 4.2) `NEXUS_HOME_OIDC_ADRESY_KLIENTOW` i `NEXUS_HOME_OIDC_WYLOGOWANIE_ZAPLECZA` (`{"nexus-mail-web": "https://poczta.danaco-nexus.pl/v1/auth/backchannel-logout", …}`); `sudo systemctl restart danaco-nexus-home.service` | `curl -s -o /dev/null -w '%{http_code}\n' 'https://danaco-nexus.pl/oauth/authorize?client_id=nexus-mail-web&response_type=code&scope=openid&redirect_uri=https%3A%2F%2Fpoczta.danaco-nexus.pl%2Fauth%2Fcallback'` ≠ `400`; `curl -s https://danaco-nexus.pl/.well-known/openid-configuration` ma `"backchannel_logout_session_supported": true` |
| 3 | Sekrety i dane | `sudo $STOS/zaloz-etap.sh production --sprawdz`, potem `sudo $STOS/zaloz-etap.sh production --wlasciciele <sub>[,<sub>…]` (lista plików: rozdz. 4.1) | `sudo $STOS/zaloz-etap.sh production --sprawdz` wypisuje tylko `present:` i `later: …/stalwart/stalwart_api_key` |
| 4 | Serwer poczty hosta, etap pierwszy | `$MONO/nexus-mail/serwer/scripts/render-host-plan.sh --check $POCZTA`; `sudo $POCZTA/instaluj.sh`; `sudo $POCZTA/zastosuj.sh --sprawdz --start`; `sudo $POCZTA/zastosuj.sh --recovery --start` (tryb recovery kończy restart usługi; klucz API konta `administrator` w `$SEK/stalwart/stalwart_api_key`; webhook, uwierzytelnianie nadawców, nasłuchy 143/995/4190, limity Sieve); `sudo ufw allow 143/tcp`, `sudo ufw allow 995/tcp`, `sudo ufw allow 4190/tcp` | `render-host-plan.sh --check` kod 0; `zastosuj.sh --sprawdz --start` kod 0; `ss -ltn` pokazuje 143, 995 i 4190; `sudo test -s $SEK/stalwart/stalwart_api_key` kod 0 |
| 5 | Hasła aplikacji kont systemowych | hasła aplikacji dla `noreply@danaco-nexus.pl` (poczta systemowa Nexusa, `poczta-systemowa.json`) i pozostałych używanych kont systemowych — przed krokiem 8, po nim hasła kont przestają działać | wysyłka poczty systemowej Nexusa hasłem aplikacji `noreply@` |
| 6 | Wydanie | `$MONO/wydania/zbuduj.sh nexus-mail`; `$MONO/wydania/wypchnij.sh nexus-mail staging`; `$MONO/wydania/e2e.sh staging`; `$MONO/wydania/wypchnij.sh nexus-mail production`; wiersz `multi-user.target.wants/danaco-nexus-mail@production.service` z celem `/etc/systemd/system/danaco-nexus-mail@.service` w `enabled.tsv` (gałąź repozytorium konfiguracji serwera), `sudo danaco-config-deploy --deploy --area systemd` | `systemctl is-enabled danaco-nexus-mail@production` → `enabled`; `systemctl is-active danaco-nexus-mail@production` → `active`; `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8913/health/ready` → `200` |
| 7 | Domeny w płaszczyźnie sterowania | `POST http://127.0.0.1:8913/v1/domains` z `{"name": "danaco-nexus.pl"}` i `{"name": "nexus.mail.pl"}` (token `control_plane_service_token`; przejęcie domen z kluczami DKIM `r202609` i `e202609`); pierwsza organizacja z portalu (`PLATFORM_OWNERS`) | `GET http://127.0.0.1:8913/v1/domains` zwraca obie domeny |
| 8 | Serwer poczty hosta, etap końcowy | `sudo $POCZTA/zastosuj.sh --sprawdz`; `sudo $POCZTA/zastosuj.sh --recovery` (katalog tokenów poczty jako domyślny, konta bez poświadczeń). Przed tym krokiem skrzynki `@nexus.mail.pl` zakłada wyłącznie płaszczyzna sterowania na wywołanie Nexus Home, bo potem Stalwart odmawia ustawiania poświadczeń | `zastosuj.sh --sprawdz` kod 0; logowanie IMAP tokenem poczty z webmaila |
| 9 | Serwer Caddy | vhost `poczta.danaco-nexus.pl` z `$MONO/platforma/caddy/danaco-nexus-produkty.caddy` (zamiast przekierowania) i `caddy-domeny-klientow.caddy` przez repozytorium konfiguracji serwera i `danaco-config-deploy`; `sudo -u caddy /danaco-nexus/danaco-services/caddy/caddy validate --config /etc/caddy/Caddyfile`; `sudo systemctl reload danaco-caddy` | `validate` → `Valid configuration`; `curl -sI https://poczta.danaco-nexus.pl/` → `200` z nagłówkami bezpieczeństwa |
| 10 | DNS | `$MONO/platforma/domeny/ustaw-dns.py --sprawdz --strefa danaco-nexus.pl --strefa nexus.mail.pl`, potem to samo bez `--sprawdz` (rekordy hosta i obu domen według [wdrożenia](../../../dokumentacja/deployment.md)); rekordy autoryzacji raportów dla domen klientów (`GET /v1/domains/report-authorizations`); PTR: `ustaw-dns.py --ptr 5.39.69.152 mail.danaco-nexus.pl.` | `ustaw-dns.py --sprawdz` bez różnic; `dig +short -x 5.39.69.152` → `mail.danaco-nexus.pl.` |
| 11 | Weryfikacja | `python3 $MONO/nexus-mail/infrastruktura/deploy/wydania/scenariusz_poczty.py --host mail.danaco-nexus.pl` (porty, przekaźnik, klienci Home, obieg kontem próbnym z `e2e-konto.json`); `testssl.sh mail.danaco-nexus.pl:465`; EICAR i GTUBE po włączeniu antywirusa; ślad wiadomości w portalu; zadania `maintenance` w dzienniku | `scenariusz_poczty.py` kod 0 (żadnego wiersza `BLAD`) |
| 12 | Rozgrzewanie IP | opcjonalny pułap dzienny całego serwera (`limits.warmupMessagesPerDay` w `serwer/stalwart/environments/host-production.json`, `render-host-plan.sh $POCZTA`, potem krok 8 bez zmian w poleceniu); harmonogram w `dokumentacja/deployment.md` | `render-host-plan.sh --check $POCZTA` kod 0 po zmianie środowiska hosta |

---

## 6. Sondy i alarmy

Host poczty: `danaco-poczta-sondy.timer` (porty, TLS, kolejka, dysk, co 15 minut) i `danaco-poczta-listy.timer` (DNSBL, raz na
dobę), z powiadomieniem przez `OnFailure=` (`nexus/deploy/poczta`). Na hoście są dziś tylko jednostki certyfikatu i dzienników (`systemctl list-unit-files 'danaco-poczta*'`); jednostki sond i list dodaje `sudo deploy/poczta/instaluj.sh` w repozytorium Nexusa, alarmy idą na `support@danaco-nexus.pl`. Stos: widok monitoringu w portalu administratora
(`GET /v1/platform/monitoring`), a w pełnym Compose reguły `compose/observability/alerts.yml`.

Antywirus (decyzja D19): przy niedostępnym `clamd` albo milterze poczta przechodzi bez skanowania (fail-open), zdarzenia
`milter.*` trafiają do śladu wiadomości, a alarm daje reguła `AntivirusDown` (sondy `clamd:3310` `PING` i `clamd:7357` TCP)
oraz na hoście `danaco-poczta-sondy --stan` (milter `127.0.0.1:7357`, `clamdscan --ping 1`).

Próby na API zarządzania Stalwarta etapu (decyzja D20): `stalwart-trials.sh <etap> schema|get|set|smtp|plan-check`
(`plan-check` czyta plan ze stdin, np. `plan.py renderuj --atrapy konfiguracja.ndjson`, i wykonuje `stalwart-cli apply
--dry-run` w jednorazowym kontenerze obrazu serwera etapu z tym samym kontem pliku klucza). Skrypt
`stalwart-trials.mjs` działa w kontenerze `nexus-mail-<etap>-control-plane-1` z UID i GID pliku
`/credentials/stalwart_api_key` (2000:2000), sam czyta klucz i go nie wypisuje; pola o nazwach z `secret`, `password`,
`private`, `token` albo końcówką `key` są w wynikach zastępowane `<pominięte>`. Przykład kontroli planu hosta wobec
schematu działającego serwera: `stalwart-trials.sh staging schema > $TMPDIR/schemat.json`, potem
`python3 -I $MONO/nexus/deploy/poczta/plan.py sprawdz --schemat $TMPDIR/schemat.json $MONO/nexus/deploy/poczta/konfiguracja.ndjson`.

Serwer poczty hosta (production): katalog tokenów poczty jako domyślny katalog `danaco-poczta`, konta systemowe
na hasłach aplikacji — `nexus/deploy/poczta` i ADR-0032.

---

## 7. Wykaz katalogu

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `stack.sh` | uruchomienie stosu z wersji; etap w obu pisowniach, projekt `nexus-mail-<staging|production>` | zespół (git) | tak |
| `test_stack.py` | testy `stack.sh` z atrapą `docker` (nazwa projektu, migracja starego projektu, kod 2 dla nieznanego etapu); `pytest -q test_stack.py` | zespół (git) | tak |
| `production.env`, `staging.env` | jawne ustawienia etapów (bez sekretów) | zespół (git) | tak |
| `zaloz-etap.sh` | zakładanie sekretów i katalogów danych etapu (`--sprawdz` tylko raportuje) | zespół (git) | tak |
| `test_create_stage.py` | testy `zaloz-etap.sh --sprawdz` w katalogu tymczasowym (obie pisownie etapu, raport braków, brak zmian na dysku); `pytest -q test_create_stage.py` | zespół (git) | tak |
| `uprawnienia-sekretow.sh` | właściciel, tryb i ACL plików sekretów oraz katalogu poświadczeń serwera poczty (`--sprawdz` tylko raportuje) | zespół (git) | tak |
| `stalwart-trials.sh`, `stalwart-trials.mjs` | próby na API zarządzania Stalwarta etapu bez odczytu klucza przez wywołującego (D20, rozdz. 6) | zespół (git) | tak |
| `caddy-domeny-klientow.caddy` | fragment produkcyjnego serwera Caddy dla nazw usługowych domen klientów | zespół (git) | tak |
| `obrazy.env`, `obrazy.id` | znaczniki i identyfikatory obrazów wersji | skrypt budowy wydania | nie (tylko w wersji) |

---

## 8. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się z wpisem w tym wykazie.

---

*Koniec dokumentu. Stos etapu i wydania — Stan wdrożenia, wersja Nexus 1.0, 2026-11-15.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
