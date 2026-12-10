<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-stalwart-plan/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Generator planu Stalwarta

## Cel

Generator deklaratywnego planu konfiguracji Stalwarta (NDJSON dla `stalwart-cli apply`): listenery, TLS, DKIM, SPF, DMARC, antyspam, ClamAV, webhooki, konta systemowe. Plan dla Compose powstaje ze zmiennych środowiska (`--container`), plan serwera produkcyjnego z pliku środowiska hosta wskazanego zmienną `DANACO_NEXUS_1_MAIL_HOST_ENVIRONMENT` (`tools/nexus-mail-server/render-host-plan.sh`; plik należy do konfiguracji serwera). Plan nie ustawia limitów na konto ani progu nowych kont ([ADR-0101](../../docs/adr/nexus-mail/0101-mail-without-limits-plan.md)).

## Kto korzysta

`tools/nexus-mail-server/docker/stalwart-init`, `tools/nexus-mail-server/render-host-plan.sh` i testy pakietu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | generator (`plan.ts`), schemat środowiska (`environment.ts`), tryb kontenerowy (`container.ts`) i testy | zespół (git) | tak |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | konfiguracja pakietu | zespół (git) | tak |
| `node_modules/`, `dist/` | zawartość zarządzana przez pnpm i kompilator | narzędzia | nie |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
