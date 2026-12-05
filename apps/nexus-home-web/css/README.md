<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/css/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# css

## Cel

Arkusze stylów strony `danaco-nexus.pl`: zmienne marki i układ wspólny, strony konta, dokumenty, cennik, karty produktów i strona Nexus One. Style komponentów leżą przy komponentach (`../components/`).

## Kto korzysta

Strony z `strona/` (HTML ładuje arkusze przez `<link>`), testy dostępności i układu w `e2e/`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `page.css` | zmienne marki i krojów w `:root`, układ, nagłówek, stopka, formularze i komunikaty wspólne | zespół (git) | tak |
| `account.css` | strony konta: logowanie, zakładanie konta, układ panelu, listy i stany | zespół (git) | tak |
| `panel-account.css` | dane nabywcy (do faktury) w profilu panelu | zespół (git) | tak |
| `documents.css` | strony dokumentów platformy (regulamin, polityka prywatności, pliki cookie, kontakt) | zespół (git) | tak |
| `pricing.css` | cennik na stronie głównej i na stronie planów; przedrostek klas `cennik-` | zespół (git) | tak |
| `product-card.css` | karty produktów strony głównej; przedrostek `produkt-karta` | zespół (git) | tak |
| `nexus-one.css` | strona produktu Nexus One; przedrostek `nexus-one-` | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny arkusz usuwa się poleceniem `git rm` razem z wpisem w wykazie. Kolory i odstępy tylko ze zmiennych `:root` z `page.css`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
