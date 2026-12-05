<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-mail-stack/compose/observability/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Monitoring stosu

## Cel

Konfiguracja monitoringu pełnego stosu Compose ([nakładka `compose.observability.yaml`](../README.md)): metryki, sondy, reguły alertów, logi, ślady i tablice Grafany.

## Kto korzysta

Plik `compose.observability.yaml`, operator i zespół Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `prometheus.yml` | zbieranie metryk | zespół (git) | tak |
| `blackbox.yml` | sondy portów, TLS i powitania SMTP | zespół (git) | tak |
| `alerts.yml` | reguły alertów (`ServiceDown`, `MailPortDown`, `CertificateExpiresSoon`, `ScrapeFailing`, `SlowHealth`) | zespół (git) | tak |
| `config.alloy` | zbieranie logów kontenerów do Lokiego | zespół (git) | tak |
| `tempo.yaml` | magazyn śladów OpenTelemetry | zespół (git) | tak |
| `grafana/` | źródła danych i tablica „Nexus Mail — stan usług” | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
