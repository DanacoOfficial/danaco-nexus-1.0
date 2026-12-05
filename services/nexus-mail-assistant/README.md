<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-mail-assistant/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Usługa asystenta

## Cel

Usługa NestJS (127.0.0.1:13003) pośrednicząca między klientami Nexus Mail a asystentem Nexusa: weryfikacja tokenu Home, limity, budowa promptów z treścią poczty jako danymi, filtr proponowanych akcji. Zasady działania: [README asystenta](../../docs/architecture/nexus-mail/assistant-overview.md).

## Kto korzysta

Webmail i aplikacja mobilna (przez BFF i klienta natywnego), zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | kod i testy (kontroler, klient asystenta Nexusa, prompty, filtr akcji, limity) | zespół (git) | tak |
| `fixtures/` | korpusy prób prompt injection | zespół (git) | tak |
| `openapi.json` | kontrakt OpenAPI 3.1 | zespół (git) | tak |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | konfiguracja pakietu | zespół (git) | tak |
| `node_modules/`, `dist/` | zawartość zarządzana przez pnpm i kompilator | narzędzia | nie |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
