<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-mail-stack/compose/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Stos Docker Compose

## Cel

Pliki Docker Compose stosu Nexus Mail dla etapów, testów i obserwowalności.

## Kto korzysta

Jednostka `danaco-nexus-mail@` i zespół Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `caddy/` | konfiguracja Caddy stosu | zespół (git) | tak |
| `clamav/` | konfiguracja ClamAV milter | zespół (git) | tak |
| `observability/` | Prometheus, Grafana, Tempo, alerty | zespół (git) | tak |
| `postgres/` | skrypt startowy bazy | zespół (git) | tak |
| `stalwart/` | konfiguracja serwera Stalwart | zespół (git) | tak |
| `.env.example` | wzór zmiennych środowiskowych bez sekretów | zespół (git) | tak |
| `compose.assistant.yaml` | asystent (wyłącznie asystent Nexusa, [ADR-0073](../../../docs/adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md)): `docker compose -f compose.yaml -f compose.assistant.yaml up -d` | zespół (git) | tak |
| `compose.external-accounts.yaml` | konta u innych dostawców ([ADR-0070](../../../docs/adr/nexus-mail/0070-accounts-external-in-plane-control.md)): klucz nadrzędny poświadczeń i aplikacje OAuth zarejestrowane u Google i Microsoft; bez tego pliku funkcja jest wyłączona | zespół (git) | tak |
| `compose.push.yaml` | broker powiadomień push ([ADR-0074](../../../docs/adr/nexus-mail/0074-broker-notifications-push.md)): ścieżki sekretów FCM i APNs; włączają ją pliki `fcm_service_account` i `apns_key` w sekretach etapu | zespół (git) | tak |
| `compose.host-assistant.yaml` | asystent w etapie na serwerze produkcyjnym ([ADR-0073](../../../docs/adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md)): pyta asystenta Nexusa tokenem osoby | zespół (git) | tak |
| `compose.dev.yaml` | nakładka deweloperska: bez portów publicznych, wszystko na 127.0.0.1 według tabeli portów w `CLAUDE.md` | zespół (git) | tak |
| `compose.host-mail.yaml` | Nexus Mail obok serwera poczty hosta (serwer produkcyjny: jednostka Stalwarta `danaco-poczta`, [ADR-0032](../../../docs/adr/nexus-mail/0032-one-address-and-server-mail-host.md)); usługi w sieci hosta jako konto `danaco-nexus-mail` (UID 1076, decyzja D32), płaszczyzna sterowania przez proxy ruchu wychodzącego `127.0.0.1:18482` | zespół (git) | tak |
| `compose.host-mail-assistant.yaml` | asystent produkcji w sieci hosta (`127.0.0.1:PORT_ASSISTANT`, konto `danaco-nexus-mail`); webmail produkcji w sieci hosta nie rozwiązuje nazwy usługi `assistant`; `stack.sh` dołącza plik po `compose.host-assistant.yaml` | zespół (git) | tak |
| `compose.host-staging.yaml` | staging Nexus Mail na serwerze produkcyjnym (z `compose.host.yaml`): własny serwer poczty, jak w stosie deweloperskim; płaszczyzna sterowania przez nasłuch proxy `172.20.0.1:18482` w sieci `internal` o stałej podsieci `172.20.0.0/16` (decyzje D29, D31) | zespół (git) | tak |
| `compose.host.yaml` | etapy Nexus Mail na serwerze produkcyjnym (przedsionek, produkcja), wspólna część `compose.host-mail.yaml` | zespół (git) | tak |
| `compose.observability.yaml` | monitoring: `docker compose -f compose.yaml -f compose.observability.yaml up -d` | zespół (git) | tak |
| `compose.test.yaml` | izolowana instalacja testowa (`scripts/smoke.sh`): bez publikowanych portów i bez Caddy, więc działa obok innych usług hosta | zespół (git) | tak |
| `compose.yaml` | Nexus Mail na jednym hoście: `make secrets && make images && docker compose up -d` ([README infrastruktury](../README.md)) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
