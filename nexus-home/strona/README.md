<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# strona

## Cel
Statyczna strona `danaco-nexus.pl`: strona główna (marka Danaco Nexus, produkty, konto, plany, pytania), strony konta: logowanie, zakładanie konta i panel konta, oraz dokumenty platformy: regulamin, polityka prywatności, pliki cookie i kontakt. HTML, CSS i JavaScript (moduły ES) bez zależności zewnętrznych, kroje lokalnie, jeden jasny motyw.

## Kto korzysta
Wydanie strony (koordynator, Caddy serwuje katalog jako pliki statyczne), autorzy treści i interfejsu Nexus Home.

### Podział serwowania
Strony są plikami statycznymi, a zaplecze (`backend/`) obsługuje wyłącznie `/api/*` i `/oauth/*`. Adresy bez rozszerzenia (`/zaloguj`, `/zaloz-konto`, `/konto`) wymagają w Caddy `try_files {path} {path}.html {path}/index.html`; `/api/*` i `/oauth/*` idą do zaplecza przez `reverse_proxy`. Wzorzec konfiguracji: `e2e/Caddyfile`. Strony działają tylko na tej samej domenie co API (ciasteczko sesji, nagłówek `X-Nexus-Request`). `/oauth/authorize` przekierowuje niezalogowanych na `/zaloguj?next=…`; adres powrotu zatwierdza zaplecze (`konta.bezpieczny_adres`, `GET /api/konto/sesja?next=`).

### Plany, cennik i płatności
Cennik na stronie głównej (`#plany`) i na stronie planów konta (`konto/plany.html`, `/konto/plany`) renderuje ten sam moduł `js/cennik.js` z `GET /api/konto/platnosci/cennik`: nazwy, opisy, zawartość, kwoty netto, brutto i VAT pochodzą z katalogu planów zaplecza (`platnosci/plany.py`), a strona niczego o planach nie dopisuje. Strona główna dodaje do każdego planu odnośnik do założenia konta albo (zalogowanemu) do planów konta. Strona planów (`js/plany.js`) podaje przyciski zakupu, plan obecny z `GET /api/konto/platnosci/plany`, wykorzystanie dostępu i doładowanie, kod rabatowy, faktury i portal rozliczeń Stripe oraz zbiera dwie zgody przed kasą (`zgoda_regulamin`, `zgoda_natychmiastowe`), które zaplecze zapisuje w rejestrze z wersjami dokumentów. Sekcja `#plan` w `konto.html` pokazuje nazwę planu z subskrypcji (`nazwa_planu` w `GET /api/konto/ja`) i prowadzi na stronę planów. Adres `/konto#plan` (odsyłacze z aplikacji) przechodzi na `/konto/plany`.

### Aplikacje
Sekcja `#aplikacje` panelu bierze stan z konfiguracji etapu: `GET /api/konto/aplikacje` zwraca aplikację jako dostępną tylko wtedy, gdy `NEXUS_HOME_APLIKACJE_WEJSCIA` (a dla Nexusa `NEXUS_HOME_ADRESY_APLIKACJI`) podaje adres jej wejścia. Nexus One i Nexus Mail są „W przygotowaniu”, dopóki koordynator nie dopisze adresów przy wydaniu; panel nie ma wpisanych na stałe odsyłaczy do wejść tych aplikacji. Jedynym stałym odsyłaczem jest „Strona produktu Nexus Mail” (`/nexus-mail`), a strona produktu czyta ten sam stan z `GET /api/konto/aplikacje` i pokazuje „Otwórz Nexus Mail” oraz „Załóż skrzynkę” dopiero z adresem https. Karty produktów na stronie głównej (`.produkt-karta`) są tekstem statycznym (asystent z cennika); stan „W przygotowaniu” kart Nexus One i Nexus Mail zmienia się razem z wydaniem aplikacji, w tym samym wydaniu strony.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `index.html` | cała strona; produkt to jeden element `li.produkt` na liście `ul.produkty` | ręcznie | tak |
| `css/strona.css` | style strony, kolory i kroje jako zmienne w `:root` | ręcznie | tak |
| `konto.html`, `zaloguj.html`, `zaloz-konto.html` | panel konta (profil z danymi do faktury i adresem kontaktowym, plan, bezpieczeństwo ze zmianą hasła, aplikacje, pobranie danych), logowanie, zakładanie konta: pole „Nazwa adresu” (`@nexus.mail.pl`), opcjonalny adres kontaktowy, wybór planu i okresu, zgody, captcha | ręcznie | tak |
| `administracja.html`, `js/administracja.js`, `komponenty/panel-lejek/` | administracja Home (`/administracja`, bez indeksu): panel „Lejek” z rejestracjami, aktywacjami, zakupami planów, rezygnacjami i przejściami między planami; dostęp mają konta z `NEXUS_HOME_ADMINISTRATORZY`, dane z `GET /api/konto/administracja/lejek` | ręcznie | tak |
| `regulamin.html`, `prywatnosc.html`, `cookies.html`, `kontakt.html`, `css/dokumenty.css` | dokumenty platformy pod `/regulamin`, `/prywatnosc`, `/cookies`, `/kontakt` (Nexus Home, Nexus, Nexus One, Nexus Mail); strony generowane z `deploy/dokumenty/tresc.json` poleceniem `deploy/dokumenty/generuj.py`, nie edytuje się ich ręcznie | generator | tak |
| `css/konto.css` | style stron konta (układ panelu, listy, stany); wspólne formularze i komunikaty są w `css/strona.css` | ręcznie | tak |
| `js/strona.js` | menu, okno logowania, przejście do konta dla zalogowanego; formularze logowania i zakładania konta strony głównej | ręcznie | tak |
| `js/api.js` | żądania do `/api/konto/*` z nagłówkiem `X-Nexus-Request`, komunikaty błędów, bezpieczne przejście na adres powrotu | ręcznie | tak |
| `js/formularz.js` | walidacja pól, stan „w toku”, komunikaty formularza, pokazywanie hasła | ręcznie | tak |
| `js/konto-formularze.js` | obsługa formularzy logowania i zakładania konta (strona główna, `/zaloguj`, `/zaloz-konto`) | ręcznie | tak |
| `js/zaloguj.js`, `js/zaloz-konto.js`, `js/panel.js` | skrypty stron `/zaloguj`, `/zaloz-konto`, `/konto` (panel: także ponowne wysłanie odsyłacza potwierdzającego i usunięcie konta) | ręcznie | tak |
| `odzyskaj-haslo.html`, `nowe-haslo.html`, `potwierdz-adres.html` | prośba o odsyłacz do nowego hasła, ustawienie hasła i potwierdzenie adresu z odsyłacza w wiadomości (`#token=…`) | ręcznie | tak |
| `js/odzyskaj-haslo.js`, `js/nowe-haslo.js`, `js/potwierdz-adres.js`, `js/token-odsylacza.js` | skrypty tych stron; `token-odsylacza.js` czyta token z fragmentu adresu i usuwa go z paska adresu | ręcznie | tak |
| `konto/plany.html`, `js/plany.js` | plan i płatności (`/konto/plany`): plan, doładowanie, zmiana planu, kod rabatowy, zgody przed kasą, faktury; parametry `?plan=…&okres=…` z rejestracji podświetlają wybrany plan | ręcznie | tak |
| `js/cennik.js`, `css/cennik.css` | wspólny moduł cennika (strona główna i `/konto/plany`): karty planów z katalogu serwera, przełącznik okresu, netto i brutto, opis planów z asystentem; przedrostek klas `cennik-` | ręcznie | tak |
| `js/produkt-karta.js`, `css/produkt-karta.css` | karty produktów strony głównej (kroki rozpoczęcia) z informacją o asystencie z cennika; przedrostek `produkt-karta` | ręcznie | tak |
| `nexus-mail.html`, `komponenty/nexus-mail/` | strona produktu Nexus Mail (`/nexus-mail`; `poczta.` ma po uruchomieniu production wskazywać webmail): możliwości, konta zewnętrzne, aplikacje, limity planów z cennika, pytania; stan wejścia z konfiguracji etapu; klasy z przedrostkiem `nexus-mail-`; bez znaku produktu (decyzja właściciela czeka) | ręcznie | tak |
| `komponenty/panel-rodzina/`, `komponenty/panel-organizacja/`, `komponenty/panel-dane-sync/` | sekcje „Rodzina”, „Organizacja” i „Synchronizacja Nexus One” panelu konta: każda z własnym arkuszem, modułem i opisem, klasy z przedrostkiem nazwy komponentu; montuje je `js/panel.js` w kontenerach `[data-komponent]` strony `konto.html` (`dokumentacja/rodzina-firma.md`) | ręcznie | tak |
| `komponenty/panel-drugi-skladnik/`, `komponenty/panel-klucze-dostepu/`, `komponenty/panel-sesje/`, `komponenty/panel-polaczenia/`, `komponenty/panel-dziennik/`, `komponenty/panel-saml/` | sekcje bezpieczeństwa panelu konta: aplikacja uwierzytelniająca z kodami zapasowymi, klucze dostępu, zalogowane przeglądarki, konta zewnętrzne (Google, Microsoft), dziennik bezpieczeństwa i konfiguracja SAML administratora organizacji (ukryta dla pozostałych kont); każda z własnym arkuszem, modułem i opisem, montuje je `js/panel.js` | ręcznie | tak |
| `komponenty/pole-adresu/`, `komponenty/wybor-planu/` | pola formularza `/zaloz-konto`: nazwa adresu z podglądem i sprawdzaniem dostępności (`GET /api/konto/adres/dostepnosc`) oraz wybór planu i okresu z cennika serwera; montuje je `js/zaloz-konto.js` | ręcznie | tak |
| `komponenty/logowanie-drugi-skladnik/`, `komponenty/logowanie-kluczem/`, `komponenty/logowanie-zewnetrzne/`, `komponenty/captcha-turnstile/` | kroki i przyciski na stronach `/zaloguj` i `/zaloz-konto`: kod drugiego składnika, logowanie kluczem dostępu, logowanie kontem Google lub Microsoft, widżet captcha Turnstile (tylko z kluczem witryny w `GET /api/konto/stan`) | ręcznie | tak |
| `js/webauthn.js` | konwersja danych WebAuthn między przeglądarką a API kluczy dostępu | ręcznie | tak |
| `js/elementy.js` | pomocnik budowy elementów DOM, odmiana, potwierdzenie dwuklikiem i formaty czasu dla komponentów panelu | ręcznie | tak |
| `js/panel-aplikacje.js`, `css/panel-konto.css` | sekcja „Aplikacje” panelu (stan z konfiguracji etapu) i dane do faktury w profilu | ręcznie | tak |
| `potwierdz-zmiane-adresu.html`, `js/potwierdz-zmiane-adresu.js` | potwierdzenie nowego adresu e-mail odsyłaczem z wiadomości (`#token=…`) | ręcznie | tak |
| `js/kontakt.js` | formularz kontaktowy na stronie `/kontakt` (strona generowana z `deploy/dokumenty/tresc.json`) | ręcznie | tak |
| `nexus-one.html`, `css/nexus-one.css`, `js/nexus-one.js` | strona produktu Nexus One (`/nexus-one`, adres `one.` ma na nią wskazywać): wybór systemu (pierwsze wydanie: Windows x64 i Android; Linux, ARM64 i macOS jako „Wkrótce” bez odnośników), pobieranie, instrukcja instalacji, wymagania, historia wersji; klasy z przedrostkiem `nexus-one-`; gradient „Laguna” (zmienne `--laguna*` w `css/strona.css`) tylko w znaku produktu | ręcznie | tak |
| `pobieranie/nexus-one.json` | wykaz pobrań Nexus One (wersje, sumy SHA-256, adresy, zmiany); leży poza `/nexus-one/*`, bo serwer Caddy stagingu odpowiada tam 404; pusty, dopóki nie ma wydania, wtedy strona pokazuje pobieranie jako niedostępne, a etykieta produktu na stronie głównej zostaje „W przygotowaniu”; po wydaniu kopia `repo/wydania.json` z repozytorium nexus-one (`infrastruktura/deploy/stos/README.md`) | skrypty wydań Nexus One | tak |
| `js/nexus-one-wykaz.js`, `js/nexus-one-stan.js` | odczyt wykazu pobrań (wspólny ze stroną produktu) i etykieta „Dostępny” przy Nexus One na stronie głównej, gdy wykaz ma wydanie | ręcznie | tak |
| `js/menu-sesja.js` | menu nawigacji i przełączenie „Zaloguj się” na „Twoje konto” dla zalogowanego; używają go `js/strona.js` i `js/nexus-one.js` | ręcznie | tak |
| `komponenty/` | komponenty interfejsu: katalog na podkatalogi z arkuszem, modułem i opisem każdego komponentu | ręcznie | tak |
| `zasoby/znaki.svg` | znaki produktów (`nexus`, `nexus-one`, `nexus-mail`) — jedyne miejsce zmiany znaków produktów w kafelkach (strona główna, sekcja „Aplikacje” panelu); znak Nexus Mail „Wysyłka” w palecie „Głębia” | ręcznie | tak |
| `zasoby/nexus-mail/` | logo poziome, ikony karty i obraz udostępniania strony Nexus Mail; kopia zestawu `wysylka-glebia` z wpisem pochodzenia w `README.md` katalogu | kopia z repozytorium nexus-mail | tak |
| `zasoby/logo-horizontal-on-light.svg`, `zasoby/logo-horizontal-on-dark.svg`, `zasoby/favicon-32.svg`, `zasoby/apple-touch-icon.png`, `zasoby/og-1200x630.png` | logotyp, ikona i obraz udostępniania z repozytorium marki (`nexus/kod/marka`) | kopia z marki | tak |
| `kroje/` | Figtree i Inter (woff2) z licencją OFL | kopia z `nexus/kod/marka/landing/strona/kroje` | tak |
| `marka/e-mail/v1/` | obrazy i kroje wiadomości poczty systemowej Home (sygnet, monogram, obraz powitalny, Figtree i Inter z licencją OFL); katalog wersjonowany i niezmienny, bo wiadomości już wysłane wskazują jego adresy (`/marka/e-mail/v1`, stała `ZASOBY` w `backend/nexus_accounts/mail/wiadomosci.py`); zmiana obrazu to nowy katalog `v2/`; proxy `/marka/e-mail` w konfiguracji serwera Caddy jest poza tą gałęzią | kopia z marki | tak |

## Sprzątanie
Brak plików tymczasowych. Formularze wysyłają dane do `/api/konto/*`. Strona nie ustawia nagłówków: CSP (`default-src 'self'`, bez `unsafe-inline`) i pozostałe nagłówki ustawia serwer.
