<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-mail-control-plane/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Płaszczyzna sterowania

## Cel

Usługa NestJS (127.0.0.1:13002) zarządzająca serwerem poczty: domeny, klucze DKIM, skrzynki, aliasy, listy, ślad wiadomości, organizacje, tokeny serwera poczty, trasy dla Nexus Home. Trasy i konfiguracja: [README serwera](../../docs/architecture/nexus-mail/server-overview.md).

## Kto korzysta

Zespół Nexus Mail (programiści i agenci), usługi Nexus Mail (admin-api, aplikacje web, zadania okresowe), Nexus Home oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | kod i testy modułów (domeny, skrzynki, listy, ślad, organizacje, tokeny poczty, konta zewnętrzne, powiadomienia, trasy dla Nexus Home) | zespół (git) | tak |
| `openapi.json` | kontrakt OpenAPI 3.1, generowany poleceniem `pnpm openapi:export` | skrypt eksportu | tak |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | konfiguracja pakietu | zespół (git) | tak |
| `node_modules/`, `dist/` | zawartość zarządzana przez pnpm i kompilator | narzędzia | nie |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
