# strona

## Cel
Statyczna strona główna `danaco-nexus.pl` (marka Danaco Nexus, produkty, konto, plany, pytania). HTML, CSS i JavaScript bez zależności zewnętrznych, kroje lokalnie, jeden jasny motyw.

## Kto korzysta
Wydanie strony (koordynator, Caddy serwuje katalog jako pliki statyczne), autorzy treści i interfejsu Nexus Home.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `index.html` | cała strona; produkt to jeden element `li.produkt` na liście `ul.produkty` | ręcznie | tak |
| `css/strona.css` | style strony, kolory i kroje jako zmienne w `:root` | ręcznie | tak |
| `js/strona.js` | menu, okno logowania, walidacja formularzy, pokazywanie hasła | ręcznie | tak |
| `zasoby/znaki.svg` | znaki produktów (`nexus`, `nexus-one`) — jedyne miejsce zmiany znaków produktów; Nexus Mail do czasu wyboru znaku ma w nagłówku produktu samą nazwę (`produkt__nazwa--sama`), po wyborze znaku: symbol `nexus-mail` w tym pliku i `span.kafel` przed nazwą w `index.html` | ręcznie | tak |
| `zasoby/logo-horizontal-on-light.svg`, `zasoby/logo-horizontal-on-dark.svg`, `zasoby/favicon-32.svg`, `zasoby/apple-touch-icon.png`, `zasoby/og-1200x630.png` | logotyp, ikona i obraz udostępniania z repozytorium marki (`nexus/kod/marka`, `nexus/kod/witryna/public`) | kopia z marki | tak |
| `kroje/` | Figtree i Inter (woff2) z licencją OFL | kopia z `nexus/kod/marka/landing/strona/kroje` | tak |

## Sprzątanie
Brak plików tymczasowych. Formularze logowania i zakładania konta niczego nie wysyłają, dopóki dostawca OIDC Nexus Home nie jest podłączony (`js/strona.js`, atrybut `data-komunikat` formularzy). Strona nie ustawia nagłówków: CSP (`default-src 'self'`, bez `unsafe-inline`) i pozostałe nagłówki ustawia serwer.
