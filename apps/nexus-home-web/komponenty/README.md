<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# komponenty

## Cel

Komponenty interfejsu stron Nexus Home. Każdy ma własny katalog z arkuszem `<nazwa>.css`, modułem `<nazwa>.js` i opisem `README.md`; klasy komponentu zaczynają się od jego nazwy, a reguły dotyczą wyłącznie własnych klas.

## Kto korzysta

Strony z `strona/` (`/zaloguj`, `/zaloz-konto`, `/konto`, `/nexus-mail`), moduły `js/panel.js`, `js/zaloguj.js` i `js/zaloz-konto.js`, które montują komponenty w kontenerach `[data-komponent]`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `captcha-turnstile/` | widżet Cloudflare Turnstile w formularzu zakładania konta | zespół (git) | tak |
| `logowanie-drugi-skladnik/` | krok kodu drugiego składnika po haśle | zespół (git) | tak |
| `logowanie-kluczem/` | logowanie kluczem dostępu | zespół (git) | tak |
| `logowanie-zewnetrzne/` | przyciski logowania kontem Google i Microsoft | zespół (git) | tak |
| `nexus-mail/` | strona produktu Nexus Mail | zespół (git) | tak |
| `panel-dane-sync/` | sekcja „Synchronizacja Nexus One” panelu konta | zespół (git) | tak |
| `panel-drugi-skladnik/` | aplikacja uwierzytelniająca i kody zapasowe w panelu | zespół (git) | tak |
| `panel-dziennik/` | dziennik bezpieczeństwa konta w panelu | zespół (git) | tak |
| `panel-klucze-dostepu/` | klucze dostępu w panelu | zespół (git) | tak |
| `panel-lejek/` | panel „Lejek” administracji Home (strona `administracja.html`) | zespół (git) | tak |
| `panel-organizacja/` | sekcja „Organizacja” panelu konta | zespół (git) | tak |
| `panel-polaczenia/` | konta zewnętrzne (Google, Microsoft) w panelu | zespół (git) | tak |
| `panel-rodzina/` | sekcja „Rodzina” panelu konta | zespół (git) | tak |
| `panel-saml/` | konfiguracja SAML administratora organizacji | zespół (git) | tak |
| `panel-sesje/` | zalogowane przeglądarki w panelu | zespół (git) | tak |
| `pole-adresu/` | pole „Nazwa adresu” z podglądem i sprawdzaniem dostępności | zespół (git) | tak |
| `wybor-planu/` | wybór planu i okresu przy rejestracji | zespół (git) | tak |

## Sprzątanie

Nowy komponent dostaje katalog i wpis w tym wykazie; zbędny usuwa się poleceniem `git rm` razem z wpisem.
