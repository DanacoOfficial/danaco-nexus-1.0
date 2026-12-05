<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus/seo/measurement/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Pomiary SEO

Pliki `RRRR-MM-DD-render-*.json` to wynik `tools/nexus/seo/render_check.py` na production: strony
renderowane tak, jak robi to robot przestrzegający `robots.txt`.

| Strona | 28.09.2026 przed (`…-render-przed.json`) | 28.09.2026 po wydaniu `20260928-191833-3b70121` (`…-render-po.json`) |
|---|---|---|
| `/portal/blog/plany-nexusa` | H1 „Nie znaleziono treści”, `noindex, follow`, bez kanonicznego, 20 słów | H1 „Trzy plany Nexusa i co je różni”, `index`, kanoniczny na siebie, 686 słów |
| `/portal/wiedza/skany-na-dane` | jak wyżej | `index`, tytuł „Skany faktur do arkusza: OCR po polsku — Danaco Nexus” |
| `/portal/cennik` | bez kwot (cennik z `/api/` zablokowany) | z kwotami |
| `/` (FAQ o cenie) | „Ceny podamy przed startem sprzedaży.” | kwoty z cennika serwera |

Kolejny pomiar: po zgłoszeniu mapy witryny w Search Console (test adresu na żywo) i po 6 tygodniach
tymi samymi poleceniami — plan wdrożenia SEO, rozdział 7.

## Cel

Wyniki pomiarów SEO z 28.09.2026 (przed i po wydaniu zmian): strony renderowane tak, jak robi to robot przestrzegający robots.txt.

## Kto korzysta

Zespół Nexusa; pomiar powtarza się poleceniem render_check.py.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `RRRR-MM-DD-render-*.json` | wyniki kontroli renderowania z production; leżą tylko na serwerze, poza gitem | `tools/nexus/seo/render_check.py` | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
