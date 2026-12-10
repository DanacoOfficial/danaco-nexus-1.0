<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-mail-stack/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Infrastruktura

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
| **Tytuł** | Infrastruktura |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator · deweloper |
| **Przeznaczenie** | Opisuje wdrożenie Nexus Mail na jednym hoście: polecenia, kolejność startu, zadania okresowe, nakładki Compose, pliki do przygotowania i monitoring. |
| **Zakres** | wykaz katalogu, polecenia, kolejność startu usług, zadania okresowe, pliki do przygotowania, nakładki Compose, stos deweloperski, monitoring, obrazy przypięte do skrótu |
| **Poza zakresem** | kolejność kroków na serwerze produkcyjnym — [Stos etapu](README.md); wdrożenie samodzielnego hosta — [Wdrożenie](../../docs/architecture/nexus-mail/deployment.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](../../docs/architecture/nexus-mail/README.md) |
| **Dokumenty powiązane** | [Stos etapu](README.md) · [Wdrożenie](../../docs/architecture/nexus-mail/deployment.md) · [Runbook operacyjny](../../docs/architecture/nexus-mail/operations.md) · [Serwer](../../docs/architecture/nexus-mail/server-overview.md) |
| **Źródła normatywne** | `Makefile` · `compose/` · `stack.sh` · `docker/` · `scripts/maintenance.sh` · `deploy/steps/build-mail` |
| **Zasada nadrzędna** | Gdy opis i pliki Compose lub skrypty różnią się, rozstrzygają pliki Compose i skrypty. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Wykaz katalogu](#2-wykaz-katalogu)
3. [Polecenia](#3-polecenia)
4. [Kolejność startu](#4-kolejność-startu)
5. [Zadania okresowe](#5-zadania-okresowe)
6. [Pliki do przygotowania](#6-pliki-do-przygotowania)
7. [Nakładki Compose](#7-nakładki-compose)
8. [Stos deweloperski na hoście produkcyjnym](#8-stos-deweloperski-na-hoście-produkcyjnym)
9. [Monitoring](#9-monitoring)
10. [Obrazy przypięte do skrótu](#10-obrazy-przypięte-do-skrótu)
11. [Sprzątanie](#11-sprzątanie)

---

## 1. Przeznaczenie

Wdrożenie Nexus Mail na jednym hoście: Docker Compose (`compose/`), sterowanie stosem wydania (`stack.sh`), pliki Dockerfile obrazów (`docker/`), skrypty kontrolne i konserwacyjne (`scripts/`), pomiary (`perf/`). Obrazy wydania buduje krok `deploy/steps/build-mail` w katalogu głównym repozytorium.
Kto korzysta: administrator hosta, skrypty wydań (`wydania` w repozytorium platformy) i programiści stosu lokalnego.

Nie ma i nie jest obiecywane: Helm i Terraform ([ADR-0034](../../docs/adr/nexus-mail/0034-without-helm-terraform-and-backup.md)), kopii zapasowych (decyzja właściciela z 11.10.2026),
GitHub Actions ani CI zdalnego; wydania i kontrole wykonuje lokalna kontrola wydań (`tools/run-tests.sh` w katalogu głównym repozytorium i `make check`, [ADR-0038](../../docs/adr/nexus-mail/0038-check-local-instead-ci.md)).

---

## 2. Wykaz katalogu

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `Makefile` | sekrety, obrazy, kontrole statyczne | zespół (git) | tak |
| `compose/` | modele Compose, Caddy, monitoring, TLS i klucze deweloperskie | zespół (git) | tak |
| `stack.sh`, `secrets-permissions.sh` | sterowanie stosem wydania i prawa plików sekretów (kopiowane do wydania) | zespół (git) | tak |
| `docker/` | pliki Dockerfile obrazów control-plane, admin-api, assistant i klientów | zespół (git) | tak |
| `scripts/` | konserwacja, klucze deweloperskie, test dymny | zespół (git) | tak |
| `perf/` | generatory obciążenia i procedura pomiarów | zespół (git) | tak |
| `stalwart-trials.sh`, `stalwart-trials.mjs` | próby API zarządzania Stalwarta etapu | zespół (git) | tak |
| `.env.example` | wzór zmiennych Compose | zespół (git) | tak |

---

## 3. Polecenia

| Cel | Polecenie |
|---|---|
| Sekrety (losowe, `compose/secrets`, 0600; istniejące zostają) | `make secrets` |
| Obrazy z plików znanych gitowi, tymi samymi plikami Dockerfile co wydanie (bez BuildKit; kontekst w `.run/nexus-mail-images` katalogu głównego, usuwany po budowie) | `make images` (`REGISTRY`, `TAG`) |
| Kontrole statyczne: modele Compose, shellcheck skryptów, konfiguracja Prometheusa | `make check` |
| Uruchomienie produkcyjne | `cp compose/.env.example compose/.env`, uzupełnić, `docker compose -f compose/compose.yaml up -d` |
| Uruchomienie deweloperskie (porty 127.0.0.1 z tabeli w `CLAUDE.md`, bez Caddy) | `docker compose -f compose/compose.yaml -f compose/compose.dev.yaml up -d` |
| Test dymny: start stosu do zdrowia na izolowanym projekcie | `scripts/smoke.sh` |
| Etap na serwerze produkcyjnym (production, staging) | [stos etapu](README.md) |

---

## 4. Kolejność startu

| Krok | Usługi | Uwagi |
|---|---|---|
| 1 | `postgres` (bazy `control`, `admin` z `postgres/init.sql`), `valkey`, `clamd` (z milterem na 7357) | — |
| 2 | `control-plane` | wystawca tokenów serwera poczty (`/mail-tokens`, [ADR-0031](../../docs/adr/nexus-mail/0031-accounts-nexus-home.md)) musi odpowiadać, zanim Stalwart zbuduje katalog OIDC; klucz API Stalwarta czyta z wolumenu przy pierwszym użyciu (`STALWART_API_KEY_PATH`) |
| 3 | `stalwart-init` | jednorazowo: Stalwart w trybie recovery na wolumenie danych, nałożenie planu (`stalwart-plan --container`), nowy klucz API płaszczyzny sterowania w wolumenie `stalwart-credentials` |
| 4 | `stalwart`, `admin-api`, aplikacje Next.js, `caddy` | — |

Konta są wyłącznie w Nexus Home (`HOME_URL`): aplikacje logują klientami OIDC Home (`nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`, `nexus-mail-mobile`, `nexus-mail-desktop`),
których adresy powrotu i wylogowania (`https://mail.<domena>/auth/callback`, `https://mail.<domena>/` itd.) wpisuje się w konfiguracji etapu Home (`DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS`).
Skrzynkę osobistą zakłada Home trasą usługową control-plane (token `home_service_token`), a usunięcie konta zgłasza zdarzeniem (sekret `home_event_secret`); domena adresów to `PERSONAL_MAIL_DOMAIN`.

---

## 5. Zadania okresowe

`scripts/maintenance.sh` wywołuje zadania płaszczyzny sterowania tokenem usługowym (`control_plane_service_token`). W Compose robi to usługa `maintenance`
(`maintenance.sh loop`, godzina retencji UTC w `RETENTION_HOUR`, domyślnie 3).

| Częstotliwość | Zadania |
|---|---|
| co minutę | `flush-push` (powiadomienia wstrzymane odstępem między wysyłkami), `wake-snoozed` (odłożone wiadomości, którym minął termin, wracają do Odebranych) |
| co godzinę | `sync-accounts` (dane kont usuniętych z Nexus Home), `collect-reports` (raporty DMARC i TLS-RPT ze skrzynek `dmarc@` i `tlsrpt@`) |
| raz na dobę | `apply-retention` (retencja poczty organizacji), `purge-trace` (ślad wiadomości starszy niż `TRACE_RETENTION_DAYS`, [ADR-0019](../../docs/adr/nexus-mail/0019-trace-messages-and-organizations.md)), `purge-reports` (sparsowane raporty starsze niż `REPORT_DATA_RETENTION_DAYS`), `advance-dkim` (kolejny krok rotacji kluczy DKIM domen), `reseal-credentials` (poświadczenia kont zewnętrznych zaszyfrowane starszym kluczem głównym) |

---

## 6. Pliki do przygotowania

| Plik | Treść |
|---|---|
| `compose/tls/mail.crt`, `mail.key`, `ca.crt` | certyfikat serwera poczty (SMTP i IMAP; HTTPS robi Caddy) |
| `compose/dkim/<domena>/rsa.key` i `ed25519.key` | klucze DKIM; rekordy DNS podaje płaszczyzna sterowania |
| `compose/secrets/home_app_key` | klucz aplikacji Nexus Mail w Nexus Home (`nexus-home-cli klucz-aplikacji nexus-mail`; Home trzyma tylko jego skrót w `DANACO_NEXUS_1_HOME_KEYS_APP`); `make secrets` go nie tworzy |
| `compose/secrets/mail_token_signing_key` | klucz ES256 tokenów serwera poczty; tworzy go `make secrets` |
| `compose/secrets/home_service_token`, `home_event_secret` | token trasy skrzynki i sekret zdarzeń konta dla Nexus Home; tworzy je `make secrets`, te same wartości musi mieć Home |

Sekrety trafiają do usług wyłącznie jako pliki (`*_FILE`, `/run/secrets`); `.env` nie zawiera sekretów.

---

## 7. Nakładki Compose

| Plik | Cel |
|---|---|
| `compose.dev.yaml` | porty na 127.0.0.1 (tabela w `CLAUDE.md`), bez Caddy |
| `compose.test.yaml` | bez portów i bez Caddy — test dymny obok innych usług hosta |
| `compose.assistant.yaml` | asystent (wyłącznie asystent Nexusa, `DANACO_NEXUS_1_API_URL`); ustawia `ASSISTANT_URL` webmaila |
| `compose.host-assistant.yaml` | asystent w etapie na serwerze produkcyjnym ([ADR-0073](../../docs/adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md)); włącza go `DANACO_NEXUS_1_API_URL` w `<etap>.env` |
| `compose.external-accounts.yaml` | konta zewnętrzne ([ADR-0070](../../docs/adr/nexus-mail/0070-accounts-external-in-plane-control.md)): klucz nadrzędny i aplikacje OAuth; włącza je plik `connector_kek` w sekretach etapu |
| `compose.push.yaml` | broker powiadomień push ([ADR-0074](../../docs/adr/nexus-mail/0074-broker-notifications-push.md)): ścieżki sekretów FCM i APNs; włączają ją pliki `fcm_service_account` i `apns_key` w sekretach etapu |
| `compose.observability.yaml` | Prometheus, blackbox, alerty, Loki, Alloy, Grafana (`grafana.<domena>` w Caddy) |
| `compose.host.yaml` | wspólna część etapów na serwerze produkcyjnym: sekrety z `SECRETS_DIR`, dane w `DATA_DIR`, obrazy wydania |
| `compose.host-mail.yaml` | production na serwerze produkcyjnym ([ADR-0032](../../docs/adr/nexus-mail/0032-one-address-and-server-mail-host.md)): bez Stalwarta, milteru i Caddy, usługi na 127.0.0.1, serwer poczty hosta `danaco-poczta` |
| `compose.host-staging.yaml` | staging na serwerze produkcyjnym: własny Stalwart bez portów poczty |

---

## 8. Stos deweloperski na hoście produkcyjnym

Host serwer produkcyjny jest produkcyjny dla innych usług, ale stos deweloperski wolno na nim uruchomić, bo słucha wyłącznie na 127.0.0.1 (tabela portów w `CLAUDE.md`).
Po pracy należy go zatrzymać: `tools/nexus-mail-server/dev-stack.sh down`, a kontenery `nexus-mail-postgres` (127.0.0.1:15432) i `nexus-mail-valkey` (127.0.0.1:16379) przez
`docker compose -f compose/compose.yaml -f compose/compose.dev.yaml down`. Sprawdzenie, czy nic nie zostało: `docker ps --filter name=nexus-mail`
(poza kontenerami etapów `nexus-mail-staging` i `nexus-mail-production`).

---

## 9. Monitoring

Pełny stos Compose ma Prometheusa, Grafanę, Lokiego i alerty (`compose.observability.yaml`). Etapy na serwerze produkcyjnym monitoruje host: sondy i alarmy serwera poczty
(`nexus/deploy/poczta`, `danaco-poczta-sondy`), widok monitoringu w portalu administratora oraz `mail-scenario.py` w teście dymnym wydania.
Alarmy o awariach trafiają na adres `support@danaco-nexus.pl`.

---

## 10. Obrazy przypięte do skrótu

Każdy `FROM` w `Dockerfile` składników i każdy `image:` w plikach Compose ma skrót `@sha256:…` ([ADR-0092](../../docs/adr/nexus-mail/0092-password-valkey-and-images-after-shortcut.md)). Aktualizacja: pobrać nowy obraz,
odczytać jego skrót (`docker buildx imagetools inspect <obraz>:<tag>`), zmienić wiersz w jednym commicie z powodem zmiany; kontrola wydania budując obrazy sprawdza, że skróty są dostępne.

---

## 11. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się z wpisem w wykazie katalogu. Plików roboczych, zrzutów i wyników uruchomień tu się nie zostawia.

---

*Koniec dokumentu. Infrastruktura — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
