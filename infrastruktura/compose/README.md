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
| `compose.assistant.yaml` | The assistant ("Copilot", ADR-0024) with a local model: docker compose -f compose.yaml -f compose.assistant.yaml up -d | zespół (git) | tak |
| `compose.external-accounts.yaml` | Accounts at other providers (ADR-0070): the sealing key of their credentials and the OAuth applications registered with Google and Microsoft. Optional: without this file the control plane | zespół (git) | tak |
| `compose.host-assistant.yaml` | The assistant ("Copilot") in a stage on the danaco-nexus host (ADR-0071): it asks the Nexus assistant with the | zespół (git) | tak |
| `compose.dev.yaml` | Development override: no public ports, everything on 127.0.0.1 with the port table of CLAUDE.md | zespół (git) | tak |
| `compose.host-mail.yaml` | Nexus Mail next to the mail server of the host (danaco-nexus: the Stalwart unit danaco-poczta, ADR-0032) | zespół (git) | tak |
| `compose.host-staging.yaml` | Staging of Nexus Mail on the danaco-nexus host (with compose.host.yaml): its own mail server, as in | zespół (git) | tak |
| `compose.host.yaml` | Stages of Nexus Mail on the danaco-nexus host (przedsionek, produkcja), shared by compose.host-mail.yaml | zespół (git) | tak |
| `compose.observability.yaml` | Monitoring: docker compose -f compose.yaml -f compose.observability.yaml up -d | zespół (git) | tak |
| `compose.test.yaml` | Isolated test installation (scripts/smoke.sh): no published ports at all and no edge proxy, so it runs | zespół (git) | tak |
| `compose.yaml` | Nexus Mail on one host: `make secrets && make images && docker compose up -d` (README) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
