# strona

## Cel
Statyczna strona `danaco-nexus.pl`: strona główna (marka Danaco Nexus, produkty, konto, plany, pytania), strony konta: logowanie, zakładanie konta i panel konta, oraz dokumenty platformy: regulamin, polityka prywatności, pliki cookie i kontakt. HTML, CSS i JavaScript (moduły ES) bez zależności zewnętrznych, kroje lokalnie, jeden jasny motyw.

## Kto korzysta
Wydanie strony (koordynator, Caddy serwuje katalog jako pliki statyczne), autorzy treści i interfejsu Nexus Home.

### Podział serwowania
Strony są plikami statycznymi, a zaplecze (`backend/`) obsługuje wyłącznie `/api/*` i `/oauth/*`. Adresy bez rozszerzenia (`/zaloguj`, `/zaloz-konto`, `/konto`) wymagają w Caddy `try_files {path} {path}.html {path}/index.html`; `/api/*` i `/oauth/*` idą do zaplecza przez `reverse_proxy`. Wzorzec konfiguracji: `e2e/Caddyfile`. Strony działają tylko na tej samej domenie co API (ciasteczko sesji, nagłówek `X-Nexus-Request`). `/oauth/authorize` przekierowuje niezalogowanych na `/zaloguj?next=…`; adres powrotu zatwierdza zaplecze (`konta.bezpieczny_adres`, `GET /api/konto/sesja?next=`).

### Miejsce na plany i płatności
Sekcja `#plan` w `konto.html` pokazuje plan z `GET /api/konto/ja` i prowadzi do strony `konto/plany.html` (`/konto/plany`, `js/plany.js`): plan, wykorzystanie dostępu i doładowanie, zmiana planu z kodem rabatowym, grupa z zaproszeniami (token we fragmencie `#zaproszenie=…`; niezalogowany zaproszony idzie na `/zaloguj?next=/konto/plany`, a token czeka w `sessionStorage` karty, żeby nie trafił do zapytania), faktury i portal rozliczeń Stripe. Adres `/konto#plan` (odsyłacze z aplikacji) przechodzi na `/konto/plany`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `index.html` | cała strona; produkt to jeden element `li.produkt` na liście `ul.produkty` | ręcznie | tak |
| `css/strona.css` | style strony, kolory i kroje jako zmienne w `:root` | ręcznie | tak |
| `konto.html`, `zaloguj.html`, `zaloz-konto.html` | panel konta (profil, plan, bezpieczeństwo, aplikacje), logowanie, zakładanie konta | ręcznie | tak |
| `regulamin.html`, `prywatnosc.html`, `cookies.html`, `kontakt.html`, `css/dokumenty.css` | dokumenty platformy pod `/regulamin`, `/prywatnosc`, `/cookies`, `/kontakt` (Nexus Home, Nexus, Nexus One, Nexus Mail); strony generowane z `deploy/dokumenty/tresc.json` poleceniem `deploy/dokumenty/generuj.py`, nie edytuje się ich ręcznie | generator | tak |
| `css/konto.css` | style stron konta (układ panelu, listy, stany); wspólne formularze i komunikaty są w `css/strona.css` | ręcznie | tak |
| `js/strona.js` | menu, okno logowania, przejście do konta dla zalogowanego; formularze logowania i zakładania konta strony głównej | ręcznie | tak |
| `js/api.js` | żądania do `/api/konto/*` z nagłówkiem `X-Nexus-Request`, komunikaty błędów, bezpieczne przejście na adres powrotu | ręcznie | tak |
| `js/formularz.js` | walidacja pól, stan „w toku”, komunikaty formularza, pokazywanie hasła | ręcznie | tak |
| `js/konto-formularze.js` | obsługa formularzy logowania i zakładania konta (strona główna, `/zaloguj`, `/zaloz-konto`) | ręcznie | tak |
| `js/zaloguj.js`, `js/zaloz-konto.js`, `js/panel.js` | skrypty stron `/zaloguj`, `/zaloz-konto`, `/konto` (panel: także ponowne wysłanie odsyłacza potwierdzającego i usunięcie konta) | ręcznie | tak |
| `odzyskaj-haslo.html`, `nowe-haslo.html`, `potwierdz-adres.html` | prośba o odsyłacz do nowego hasła, ustawienie hasła i potwierdzenie adresu z odsyłacza w wiadomości (`#token=…`) | ręcznie | tak |
| `js/odzyskaj-haslo.js`, `js/nowe-haslo.js`, `js/potwierdz-adres.js`, `js/token-odsylacza.js` | skrypty tych stron; `token-odsylacza.js` czyta token z fragmentu adresu i usuwa go z paska adresu | ręcznie | tak |
| `konto/plany.html`, `js/plany.js` | plan i płatności (`/konto/plany`): plan, doładowanie, zmiana planu, kod rabatowy, grupa i zaproszenia, faktury | ręcznie | tak |
| `nexus-one.html`, `css/nexus-one.css`, `js/nexus-one.js` | strona produktu Nexus One (`/nexus-one`, adres `one.` ma na nią wskazywać): wybór systemu, pobieranie, instrukcja apt, dnf i Windows, odcisk klucza repozytorium, wymagania, historia wersji; klasy z przedrostkiem `nexus-one-`; gradient „Laguna” (zmienne `--laguna*` w `css/strona.css`) tylko w znaku produktu | ręcznie | tak |
| `pobieranie/nexus-one.json` | wykaz pobrań Nexus One (wersje, sumy SHA-256, adresy, zmiany); leży poza `/nexus-one/*`, bo brama przedsionka odpowiada tam 404; pusty, dopóki nie ma wydania, wtedy strona pokazuje pobieranie jako niedostępne, a etykieta produktu na stronie głównej zostaje „W przygotowaniu”; po wydaniu kopia `repo/wydania.json` z repozytorium nexus-one (`infrastruktura/deploy/stos/README.md`) | skrypty wydań Nexus One | tak |
| `js/nexus-one-wykaz.js`, `js/nexus-one-stan.js` | odczyt wykazu pobrań (wspólny ze stroną produktu) i etykieta „Dostępny” przy Nexus One na stronie głównej, gdy wykaz ma wydanie | ręcznie | tak |
| `js/menu-sesja.js` | menu nawigacji i przełączenie „Zaloguj się” na „Twoje konto” dla zalogowanego; używają go `js/strona.js` i `js/nexus-one.js` | ręcznie | tak |
| `css/produkt-karta.css` | karta produktu na stronie głównej (kroki albo stan i zasady), także dla Nexus One | ręcznie | tak |
| `zasoby/znaki.svg` | znaki produktów (`nexus`, `nexus-one`) — jedyne miejsce zmiany znaków produktów; Nexus Mail do czasu wyboru znaku ma w nagłówku produktu samą nazwę (`produkt__nazwa--sama`), po wyborze znaku: symbol `nexus-mail` w tym pliku i `span.kafel` przed nazwą w `index.html` | ręcznie | tak |
| `zasoby/logo-horizontal-on-light.svg`, `zasoby/logo-horizontal-on-dark.svg`, `zasoby/favicon-32.svg`, `zasoby/apple-touch-icon.png`, `zasoby/og-1200x630.png` | logotyp, ikona i obraz udostępniania z repozytorium marki (`nexus/kod/marka`) | kopia z marki | tak |
| `kroje/` | Figtree i Inter (woff2) z licencją OFL | kopia z `nexus/kod/marka/landing/strona/kroje` | tak |

## Sprzątanie
Brak plików tymczasowych. Formularze wysyłają dane do `/api/konto/*`. Strona nie ustawia nagłówków: CSP (`default-src 'self'`, bez `unsafe-inline`) i pozostałe nagłówki ustawia serwer.
