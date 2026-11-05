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
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Stos etapu i wydania |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator |
| **Przeznaczenie** | Opisuje stos Docker Compose etapu Nexus Mail na danaco-nexus, wydania, instalację etapu, sekrety, wpisy w Nexus Home i kolejność uruchomienia produkcji. |
| **Zakres** | etapy, wersja i wydania, instalacja etapu, sekrety etapu, wpisy w Nexus Home, kolejność uruchomienia produkcji, sondy i alarmy, wykaz katalogu |
| **Poza zakresem** | pliki Compose i polecenia — [Infrastruktura](../../README.md); wdrożenie samodzielnego hosta — [Wdrożenie](../../../dokumentacja/deployment.md) |
| **Dokument nadrzędny** | [Infrastruktura](../../README.md) |
| **Dokumenty powiązane** | [Infrastruktura](../../README.md) · [Wdrożenie](../../../dokumentacja/deployment.md) · [Rejestr blokad](../../../dokumentacja/blokady.md) · [Runbook operacyjny](../../../dokumentacja/operations.md) |
| **Źródła normatywne** | `stack.sh` · `zaloz-etap.sh` · `uprawnienia-sekretow.sh` · `produkcja.env` · `przedsionek.env` · `../wydania/aplikacja.sh` |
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
5. [Uruchomienie produkcji — kolejność](#5-uruchomienie-produkcji--kolejność)
6. [Sondy i alarmy](#6-sondy-i-alarmy)
7. [Wykaz katalogu](#7-wykaz-katalogu)
8. [Sprzątanie](#8-sprzątanie)

---

## 1. Przeznaczenie

Jeden stos Docker Compose na etap; wydania wspólnymi skryptami `repozytorium/wydania` z konfiguracją
`nexus-mail.conf` i hakami `../wydania/aplikacja.sh` ([ADR-0032](../../../dokumentacja/adr/0032-jeden-adres-i-serwer-poczty-hosta.md)). Ten opis zawiera też komplet kroków
uruchomienia produkcji i listę sekretów do założenia (tylko nazwy i ścieżki, nigdy wartości).

---

## 2. Kto korzysta

Administrator hosta (konto `admin`, root) i skrypty wydań.

| Etap | Adres | Serwer poczty | Nakładka |
|---|---|---|---|
| produkcja | `https://poczta.danaco-nexus.pl` (webmail), `/ustawienia`, `/admin` | Stalwart hosta `danaco-poczta` (API `127.0.0.1:8080`) | `compose.host-mail.yaml` |
| przedsionek | `https://test-poczta.danaco-nexus.pl` (hasło przedsionka) | własny Stalwart stosu, bez portów poczty | `compose.host-staging.yaml` |

Obie nakładki idą z `compose.host.yaml` (sekrety z `SECRETS_DIR`, dane w `DATA_DIR`, obrazy wersji). Porty
na 127.0.0.1: produkcja 8910–8917, przedsionek 8900–8908 (`<etap>.env`); porty 8917 i 8908 należą do asystenta (`PORT_ASSISTANT`).

Usługa asystenta dochodzi do etapu, gdy `<etap>.env` ma `NEXUS_API_URL` (`stack.sh` dołącza wtedy `compose.host-assistant.yaml`, a test dymny sprawdza jej `/health`):
produkcja `https://danaco-nexus.pl`, przedsionek `https://test.danaco-nexus.pl`. Serwer Caddy na obu etapach przekazuje `/api/conversations` i `/api/runs` z tokenem Bearer do aplikacji Nexus.

### 2.1 Trasy serwera Caddy etapu

Serwer Caddy (`repozytorium/platforma/caddy`, fragment `(danaco-nexus-mail)`) musi kierować publiczne ścieżki hosta poczty do tych usług; wzorem jest `compose/caddy/Caddyfile`.
Ścieżki spoza tabeli trafiają do webmaila.

| Ścieżka | Usługa | Port produkcji | Port przedsionka |
|---|---|---|---|
| `/jmap*`, `/.well-known/jmap`, `/dav/*`, `/.well-known/caldav`, `/.well-known/carddav` | serwer poczty (Stalwart) | 8080 (host) | 8907 |
| `/v1/me/mail-token`, `/v1/auth/backchannel-logout`, `/v1/me/push-devices*`, `/v1/push/receive/*`, `/v1/me/proxy/*`, `/v1/me/openpgp-keys*`, `/desktop-releases/*` | płaszczyzna sterowania | 8913 | 8903 |
| `/v1/assistant/*` | asystent | 8917 | 8908 |
| `/ustawienia*` | ustawienia (Account Center) | 8911 | 8901 |
| `/admin*` | portal administratora | 8912 | 8902 |
| pozostałe | webmail | 8910 | 8900 |

Przedsionek chroni hasło, ale ruch z tokenem Bearer na `/v1/*` i `/jmap*` ma przechodzić bez niego (decyzja właściciela z 12.10.2026; klienci natywni nie mogą wysłać dwóch nagłówków `Authorization`). Sprawdzenie: `curl -sI -H 'Authorization: Bearer x' https://test-poczta.danaco-nexus.pl/jmap/session` nie może zwracać `www-authenticate: Basic`.

---

## 3. Wersja

Obrazy `nexus-mail/<usługa>:<znacznik>` (control-plane, admin-api, web, account-center, admin, stalwart-init, assistant)
oraz `nexus-mail/wersje/<znacznik>` z plikami Compose, ustawieniami etapów, `obrazy.env` i `obrazy.id`.
Jednostka `danaco-nexus-mail@<etap>` uruchamia `stack.sh` z wersji, na którą wskazuje etap.

Projekt Compose etapu: `nexus-mail-<staging|production>` (`przedsionek` → `staging`, `produkcja` → `production`), kontenery `nexus-mail-<staging|production>-<usługa>-1`, sieć `nexus-mail-<staging|production>_internal`.
Nazwa etapu w plikach (`przedsionek.env`, `produkcja.env`, nakładki Compose) zostaje polska, a `stack.sh` przyjmuje etap w obu pisowniach (`przedsionek`\|`staging`, `produkcja`\|`production`).
Dawny projekt `nexus-mail-<przedsionek|produkcja>` zajmowałby porty hosta, więc `up` najpierw likwiduje go jednorazowo (`docker compose -p <stary> down --remove-orphans`, bez `-v`; dane leżą w montowaniach bind `DATA_DIR`
i zostają) i wypisuje na stderr „migrating compose project <stary> -> <nowy>”. `stop` i `down` obejmują także dawny projekt, jeśli ma kontenery.

```bash
W=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania
$W/zbuduj.sh nexus-mail                        # kontrola (lint, typy, testy z pokryciem, make check, integracyjne, dym Compose) i obrazy; ostatni wiersz: znacznik
sudo $W/wypchnij.sh nexus-mail przedsionek     # test dymny przedsionka, potem E2E
sudo $W/wypchnij.sh nexus-mail produkcja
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
| jednostka | `danaco-nexus-mail@.service` z tego katalogu w `/etc/systemd/system`, włączona `danaco-nexus-mail@<etap>` |
| sekrety | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-mail/<production|staging>/` (`root:root 0700`; pliki `root:root 0640` z wpisem ACL `u:<uid>:r` tylko dla kont kontenerów, które je czytają: 1000 `node` — płaszczyzna sterowania, admin-api, web, account-center, admin; 2000 `stalwart` — `stalwart-init`, `stalwart`; 999 `postgres`; 100 `curl_user` — `maintenance`; Compose montuje plik razem z jego właścicielem, trybem i ACL, więc nic nie jest czytelne dla wszystkich); zakłada je `zaloz-etap.sh`, uprawnienia ustawia `uprawnienia-sekretow.sh` (też przy każdym `stack.sh … up` jako root) |
| klucz API Stalwarta (przedsionek) | `…/staging/stalwart-credentials/stalwart_api_key` — zapisuje `stalwart-init` (uid 2000, tryb 0640 przez `API_KEY_FILE_MODE`), czyta płaszczyzna sterowania (uid 1000); katalog `2000:2000 0750` z ACL `u:1000:r-x` i domyślnym ACL `u:1000:r`, więc plik nie jest czytelny dla pozostałych kont hosta |
| klucz API Stalwarta (produkcja) | `…/production/stalwart/stalwart_api_key` — klucz konta `administrator@danaco-nexus.pl` serwera `danaco-poczta`, tworzy go `nexus/deploy/poczta/zastosuj.sh --recovery` |
| przedsionek: TLS i DKIM serwera stosu | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-mail/staging/tls/{mail.crt,mail.key,ca.crt}`, `dkim/<domena>/{rsa.key,ed25519.key}` |
| dane | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/<production|staging>/nexus-mail/data/{postgres,valkey,desktop-releases}` (przedsionek także `stalwart`; poświadczenia `stalwart-credentials` są sekretem i leżą w katalogu sekretów); w `desktop-releases` leży `latest.json` aktualizacji desktopu (ADR-0079) |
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

`zaloz-etap.sh produkcja --sprawdz` wypisuje, co zostałoby założone i czego brakuje; niczego nie zmienia.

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
(z adresami `https://test-poczta.danaco-nexus.pl/…` dla klientów web) trzeba dopisać w `…/nexus-home/staging/` — przedsionek też
nie ma klienta `nexus-mail-mobile`. Po zmianie restart `danaco-nexus-home.service` (i instancji przedsionka). Wylogowanie
jednokrotne: po wdrożeniu odbiorcy w Home klient dostaje `backchannel_logout_uri`
`https://poczta.danaco-nexus.pl/v1/auth/backchannel-logout` (trasa serwera Caddy: `compose/caddy/Caddyfile` oraz fragment `(danaco-nexus-mail)` serwera Caddy platformy; odbiorca w płaszczyźnie
sterowania już działa, nadawcą jest Home — zadanie bezpieczeństwa). Do chwili, gdy Home je wyśle, unieważnienie konta dociera do
Nexus Mail przy najbliższej wymianie tokenu albo pętli `sync-accounts`.

---

## 5. Uruchomienie produkcji — kolejność

Wszystko poniżej wykonuje administrator; nic z tego nie jest uruchamiane przez repozytorium. Produkcji nie zatrzymuje żaden
element zewnętrzny poza pozycjami z [rejestru blokad](../../../dokumentacja/blokady.md).

1. **Decyzje przed pracą**: POP3S, ManageSieve i IMAP 143 są częścią Definicji Ukończenia (włączone w planie hosta); antywirus
   wymaga zatwierdzenia pakietu `clamav-milter` przez właściciela; drugi składnik logowania, klucze dostępu i captcha należą do Nexus Home.
2. **Nexus Home produkcyjny**: klucz aplikacji i wpisy klientów z tabel wyżej, restart `danaco-nexus-home.service`; kontrola:
   `GET https://danaco-nexus.pl/oauth/authorize?client_id=nexus-mail-web…` nie może dawać 400 (sprawdza to `scenariusz_poczty.py`).
3. **Sekrety i dane**: `sudo zaloz-etap.sh produkcja --wlasciciele <sub>,…`.
4. **Serwer poczty hosta, etap pierwszy** (`nexus/deploy/poczta`): `instaluj.sh`, `zastosuj.sh --recovery --start` — webhook,
   uwierzytelnianie nadawców, nasłuchy 143/995/4190, limity Sieve i klucz API konta `administrator`; potem `ufw allow` dla
   143/tcp, 995/tcp i 4190/tcp. Plan hosta pochodzi z `serwer/stalwart/environments/host-production.json`
   (`serwer/scripts/render-host-plan.sh`).
5. **Hasła aplikacji kont systemowych**: dla `noreply@danaco-nexus.pl` (poczta systemowa Nexusa, `poczta-systemowa.json`) i
   pozostałych używanych kont — zanim katalog tokenów stanie się domyślny, hasła przestają działać.
6. **Wydanie**: `zbuduj.sh nexus-mail`, `wypchnij.sh nexus-mail przedsionek`, `wypchnij.sh nexus-mail produkcja`, potem
   `systemctl enable --now danaco-nexus-mail@produkcja` (instancji jeszcze nie ma; szablon jest zainstalowany). Instancja `danaco-nexus-mail@przedsionek` działa,
   ale nie jest włączona (`systemctl is-enabled` → `disabled`), więc po restarcie serwera przedsionek nie wstanie: `systemctl enable danaco-nexus-mail@przedsionek`.
7. **Domeny w płaszczyźnie sterowania**: `POST /v1/domains` dla `danaco-nexus.pl` i `nexus.mail.pl` (przejęcie domen razem z kluczami
   DKIM `r202609` i `e202609`), `PLATFORM_OWNERS`, pierwsza organizacja z portalu.
8. **Serwer poczty hosta, etap końcowy**: `zastosuj.sh --recovery` — katalog tokenów poczty jako domyślny, konta bez poświadczeń.
   Przed tym krokiem skrzynki `@nexus.mail.pl` zakłada wyłącznie płaszczyzna sterowania na wywołanie Nexus Home, bo potem Stalwart
   odmawia ustawiania poświadczeń.
9. **Serwer Caddy**: vhost `poczta.danaco-nexus.pl` z `repozytorium/platforma/caddy/danaco-nexus-produkty.caddy` (zamiast przekierowania)
   i `caddy-domeny-klientow.caddy`; `caddy validate`, przeładowanie; nagłówki do sprawdzenia na `poczta.danaco-nexus.pl`.
10. **DNS** (`platforma/domeny/ustaw-dns.py`, najpierw `--sprawdz`): rekordy hosta i obu domen według [wdrożenia](../../../dokumentacja/deployment.md),
    rekordy autoryzacji raportów dla domen klientów (`GET /v1/domains/report-authorizations`), PTR `5.39.69.152`.
11. **Weryfikacja**: `scenariusz_poczty.py` (porty, przekaźnik, klienci Home, obieg z kontem próbnym), `testssl.sh`, EICAR i GTUBE po
    włączeniu antywirusa, ślad wiadomości w portalu, zadania `maintenance` w dzienniku.
12. **Rozgrzewanie IP**: opcjonalny pułap dzienny całego serwera (`limits.warmupMessagesPerDay` w środowisku hosta), harmonogram w
    `dokumentacja/deployment.md`.

---

## 6. Sondy i alarmy

Host poczty: `danaco-poczta-sondy.timer` (porty, TLS, kolejka, dysk, co 15 minut) i `danaco-poczta-listy.timer` (DNSBL, raz na
dobę), z powiadomieniem przez `OnFailure=` (`nexus/deploy/poczta`). Na hoście są dziś tylko jednostki certyfikatu i dzienników (`systemctl list-unit-files 'danaco-poczta*'`); jednostki sond i list dodaje `sudo deploy/poczta/instaluj.sh` w repozytorium Nexusa, alarmy idą na `support@danaco-nexus.pl`. Stos: widok monitoringu w portalu administratora
(`GET /v1/platform/monitoring`), a w pełnym Compose reguły `compose/observability/alerts.yml`.

Serwer poczty hosta (produkcja): katalog tokenów poczty jako domyślny katalog `danaco-poczta`, konta systemowe
na hasłach aplikacji — `nexus/deploy/poczta` i ADR-0032.

---

## 7. Wykaz katalogu

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `danaco-nexus-mail@.service` | jednostka stosu etapu | zespół (git) | tak |
| `stack.sh` | uruchomienie stosu z wersji; etap w obu pisowniach, projekt `nexus-mail-<staging|production>` | zespół (git) | tak |
| `test_stack.py` | testy `stack.sh` z atrapą `docker` (nazwa projektu, migracja starego projektu, kod 2 dla nieznanego etapu); `pytest -q test_stack.py` | zespół (git) | tak |
| `produkcja.env`, `przedsionek.env` | jawne ustawienia etapów (bez sekretów) | zespół (git) | tak |
| `zaloz-etap.sh` | zakładanie sekretów i katalogów danych etapu | zespół (git) | tak |
| `uprawnienia-sekretow.sh` | właściciel, tryb i ACL plików sekretów oraz katalogu poświadczeń serwera poczty (`--sprawdz` tylko raportuje) | zespół (git) | tak |
| `caddy-domeny-klientow.caddy` | fragment produkcyjnego serwera Caddy dla nazw usługowych domen klientów | zespół (git) | tak |
| `obrazy.env`, `obrazy.id` | znaczniki i identyfikatory obrazów wersji | skrypt budowy wydania | nie (tylko w wersji) |

---

## 8. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się z wpisem w tym wykazie.

---

*Koniec dokumentu. Stos etapu i wydania — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
