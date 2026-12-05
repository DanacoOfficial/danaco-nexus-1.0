<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Narzędzia Nexusa

## Cel

Narzędzia zespołu uruchamiane ręcznie, w kontroli wydań albo z wydania nexus: kontrole repozytorium, polecenia administracyjne, occ Nextcloud, generator poczty, pomiar koszyka, schemat zdarzeń SSE, SEO.

## Kto korzysta

Zespół Nexusa i kontrola wydań.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `nexus-cli.sh` | polecenia administracyjne Nexusa z kontem usługi i konfiguracją etapu; w wydaniu `deploy/nexus-cli.sh` | zespół (git) | tak |
| `nextcloud/occ.sh` | polecenie occ Nextcloud z kontem usługi chmury; w wydaniu `deploy/chmura/occ.sh` | zespół (git) | tak |
| `agent-config/` | konfiguracja agenta Nexusa | zespół (git) | tak |
| `release-checks/` | kontrole wydania: zgodność, izolacja, klienci | zespół (git) | tak |
| `seo/` | materiały i kontrole SEO portalu | zespół (git) | tak |
| `check/` | kontrole wydań: dryf node_modules, komentarze z historią | zespół (git) | tak |
| `mail/` | generator szablonów korespondencji i wysyłka próbna | zespół (git) | tak |
| `measurement/` | pomiar kosztu koszyka zadań wzorcowych | zespół (git) | tak |
| `events-sse/` | schemat zdarzeń SSE i generator typów dla serwera, WWW i Androida | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
