# Pomiary SEO

Pliki `RRRR-MM-DD-render-*.json` to wynik `deploy/seo/render_kontrola.py` na produkcji: strony
renderowane tak, jak robi to robot przestrzegający `robots.txt`.

| Strona | 28.09.2026 przed (`…-render-przed.json`) | 28.09.2026 po wydaniu `20260928-191833-3b70121` (`…-render-po.json`) |
|---|---|---|
| `/portal/blog/plany-nexusa` | H1 „Nie znaleziono treści”, `noindex, follow`, bez kanonicznego, 20 słów | H1 „Trzy plany Nexusa i co je różni”, `index`, kanoniczny na siebie, 686 słów |
| `/portal/wiedza/skany-na-dane` | jak wyżej | `index`, tytuł „Skany faktur do arkusza: OCR po polsku — Danaco Nexus” |
| `/portal/cennik` | bez kwot (cennik z `/api/` zablokowany) | z kwotami |
| `/` (FAQ o cenie) | „Ceny podamy przed startem sprzedaży.” | kwoty z cennika serwera |

Kolejny pomiar: po zgłoszeniu mapy witryny w Search Console (test adresu na żywo) i po 6 tygodniach
tymi samymi poleceniami — plan wdrożenia SEO, rozdział 7.
