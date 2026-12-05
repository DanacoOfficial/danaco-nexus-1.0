<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kod webmaila

## Cel

Kod aplikacji `@nexus-mail/web`: trasy Next.js, logika po stronie przeglądarki, komponenty, teksty i serwer aplikacji (BFF).

## Kto korzysta

Programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `proxy.ts` | oprogramowanie pośredniczące Next.js: `nonce` na żądanie i ścisła polityka treści (CSP) dla każdej strony | zespół (git) | tak |
| `app/` | trasy i strony; opis w [app/README.md](app/README.md) | zespół (git) | tak |
| `client/` | logika przeglądarki; opis w [client/README.md](client/README.md) | zespół (git) | tak |
| `components/` | komponenty interfejsu; opis w [components/README.md](components/README.md) | zespół (git) | tak |
| `i18n/` | teksty interfejsu; opis w [i18n/README.md](i18n/README.md) | zespół (git) | tak |
| `server/` | serwer aplikacji (BFF); opis w [server/README.md](server/README.md) | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
