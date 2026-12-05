<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-mail-connectors/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Adaptery kont zewnętrznych

## Cel

Biblioteka adapterów poczty innych dostawców (IMAP/SMTP, Gmail API, Microsoft Graph, Exchange EWS), autokonfiguracji serwerów, OAuth 2.0 z PKCE oraz szyfrowanego magazynu poświadczeń (ADR-0070). Nie zawiera frameworka; moduł `external-accounts` płaszczyzny sterowania składa z niej usługę.

## Kto korzysta

`services/nexus-mail-control-plane` (moduł `external-accounts`) oraz testy kontraktowe.

## Wykaz

| Plik/katalog                     | Rola                  | Kto tworzy   | Trwały |
| -------------------------------- | --------------------- | ------------ | ------ |
| `README.md`                      | ten opis              | zespół (git) | tak    |
| `package.json`, `tsconfig*.json` | konfiguracja pakietu  | zespół (git) | tak    |
| `src/`                           | kod i testy adapterów | zespół (git) | tak    |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
