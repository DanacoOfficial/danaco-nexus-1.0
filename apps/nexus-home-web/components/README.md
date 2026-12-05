<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# komponenty

## Cel

Komponenty interfejsu stron Nexus Home. Każdy ma własny katalog z arkuszem `<nazwa>.css`, modułem `<nazwa>.js` i opisem `README.md`; klasy komponentu zaczynają się od jego nazwy, a reguły dotyczą wyłącznie własnych klas.

## Kto korzysta

Strony z `strona/` (`/login`, `/create-account`, `/account`, `/nexus-mail`), moduły `js/panel.js`, `js/login.js` i `js/create-account.js`, które montują komponenty w kontenerach `[data-komponent]`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `captcha-turnstile/` | widżet Cloudflare Turnstile w formularzu zakładania konta | zespół (git) | tak |
| `login-second-factor/` | krok kodu drugiego składnika po haśle | zespół (git) | tak |
| `login-key/` | logowanie kluczem dostępu | zespół (git) | tak |
| `login-external/` | przyciski logowania kontem Google i Microsoft | zespół (git) | tak |
| `nexus-mail/` | strona produktu Nexus Mail | zespół (git) | tak |
| `panel-data-sync/` | sekcja „Synchronizacja Nexus One” panelu konta | zespół (git) | tak |
| `panel-second-factor/` | aplikacja uwierzytelniająca i kody zapasowe w panelu | zespół (git) | tak |
| `panel-log/` | dziennik bezpieczeństwa konta w panelu | zespół (git) | tak |
| `panel-access-keys/` | klucze dostępu w panelu | zespół (git) | tak |
| `panel-funnel/` | panel „Lejek” administracji Home (strona `administration.html`) | zespół (git) | tak |
| `panel-organization/` | sekcja „Organizacja” panelu konta | zespół (git) | tak |
| `panel-connections/` | konta zewnętrzne (Google, Microsoft) w panelu | zespół (git) | tak |
| `panel-family/` | sekcja „Rodzina” panelu konta | zespół (git) | tak |
| `panel-saml/` | konfiguracja SAML administratora organizacji | zespół (git) | tak |
| `panel-sessions/` | zalogowane przeglądarki w panelu | zespół (git) | tak |
| `field-address/` | pole „Nazwa adresu” z podglądem i sprawdzaniem dostępności | zespół (git) | tak |
| `plan-selection/` | wybór planu i okresu przy rejestracji | zespół (git) | tak |

## Sprzątanie

Nowy komponent dostaje katalog i wpis w tym wykazie; zbędny usuwa się poleceniem `git rm` razem z wpisem.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
