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
| `compose.assistant.yaml` | asystent (wyłącznie asystent Nexusa, [ADR-0073](../../dokumentacja/adr/0073-asystent-wylacznie-przez-asystenta-nexusa.md)): `docker compose -f compose.yaml -f compose.assistant.yaml up -d` | zespół (git) | tak |
| `compose.external-accounts.yaml` | konta u innych dostawców ([ADR-0070](../../dokumentacja/adr/0070-konta-zewnetrzne-w-plaszczyznie-sterowania.md)): klucz nadrzędny poświadczeń i aplikacje OAuth zarejestrowane u Google i Microsoft; bez tego pliku funkcja jest wyłączona | zespół (git) | tak |
| `compose.push.yaml` | pośrednik powiadomień push ([ADR-0074](../../dokumentacja/adr/0074-posrednik-powiadomien-push.md)): ścieżki sekretów FCM i APNs; włączają ją pliki `fcm_service_account` i `apns_key` w sekretach etapu | zespół (git) | tak |
| `compose.host-assistant.yaml` | asystent w etapie na danaco-nexus ([ADR-0073](../../dokumentacja/adr/0073-asystent-wylacznie-przez-asystenta-nexusa.md)): pyta asystenta Nexusa tokenem osoby | zespół (git) | tak |
| `compose.dev.yaml` | nakładka deweloperska: bez portów publicznych, wszystko na 127.0.0.1 według tabeli portów w `CLAUDE.md` | zespół (git) | tak |
| `compose.host-mail.yaml` | Nexus Mail obok serwera poczty hosta (danaco-nexus: jednostka Stalwarta `danaco-poczta`, [ADR-0032](../../dokumentacja/adr/0032-jeden-adres-i-serwer-poczty-hosta.md)) | zespół (git) | tak |
| `compose.host-staging.yaml` | przedsionek Nexus Mail na danaco-nexus (z `compose.host.yaml`): własny serwer poczty, jak w stosie deweloperskim | zespół (git) | tak |
| `compose.host.yaml` | etapy Nexus Mail na danaco-nexus (przedsionek, produkcja), wspólna część `compose.host-mail.yaml` | zespół (git) | tak |
| `compose.observability.yaml` | monitoring: `docker compose -f compose.yaml -f compose.observability.yaml up -d` | zespół (git) | tak |
| `compose.test.yaml` | izolowana instalacja testowa (`scripts/smoke.sh`): bez publikowanych portów i bez Caddy, więc działa obok innych usług hosta | zespół (git) | tak |
| `compose.yaml` | Nexus Mail na jednym hoście: `make secrets && make images && docker compose up -d` ([README infrastruktury](../README.md)) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
