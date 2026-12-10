<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# strona

## Cel
Statyczna strona `danaco-nexus.pl`: strona główna (marka Danaco Nexus, produkty, konto, plany, pytania), strony konta: logowanie, zakładanie konta i panel konta, oraz dokumenty platformy: regulamin, polityka prywatności, pliki cookie i kontakt. HTML, CSS i JavaScript (moduły ES) bez zależności zewnętrznych, kroje lokalnie, jeden jasny motyw.

## Kto korzysta
Wydanie strony (koordynator, Caddy serwuje katalog jako pliki statyczne), autorzy treści i interfejsu Nexus Home.

### Podział serwowania
Strony są plikami statycznymi, a zaplecze (`services/nexus-api/`) obsługuje wyłącznie `/api/*` i `/oauth/*`. Adresy bez rozszerzenia (`/login`, `/create-account`, `/account`) wymagają w Caddy `try_files {path} {path}.html {path}/index.html`; `/api/*` i `/oauth/*` idą do zaplecza przez `reverse_proxy`. Wzorzec konfiguracji: `e2e/Caddyfile`. Strony działają tylko na tej samej domenie co API (ciasteczko sesji, nagłówek `X-Nexus-Request`). `/oauth/authorize` przekierowuje niezalogowanych na `/login?next=…`; adres powrotu zatwierdza zaplecze (`konta.bezpieczny_adres`, `GET /api/account/session?next=`).

### Plany, cennik i płatności
Cennik na stronie głównej (`#plany`) i na stronie planów konta (`account/plans.html`, `/account/plans`) renderuje ten sam moduł `js/pricing.js` z `GET /api/account/payments/pricing`: nazwy, opisy, zawartość, kwoty netto, brutto i VAT pochodzą z katalogu planów zaplecza (`payments/plans.py`), a strona niczego o planach nie dopisuje. Strona główna dodaje do każdego planu odnośnik do założenia konta albo (zalogowanemu) do planów konta. Strona planów (`js/plans.js`) podaje przyciski zakupu, plan obecny z `GET /api/account/payments/plans`, wykorzystanie dostępu i doładowanie, kod rabatowy, faktury i portal rozliczeń Stripe oraz zbiera dwie zgody przed kasą (`zgoda_regulamin`, `zgoda_natychmiastowe`), które zaplecze zapisuje w rejestrze z wersjami dokumentów. Sekcja `#plan` w `account.html` pokazuje nazwę planu z subskrypcji (`nazwa_planu` w `GET /api/account/me`) i prowadzi na stronę planów. Adres `/account#plan` (odsyłacze z aplikacji) przechodzi na `/account/plans`.

### Aplikacje
Sekcja `#aplikacje` panelu bierze stan z konfiguracji etapu: `GET /api/account/apps` zwraca aplikację jako dostępną tylko wtedy, gdy `DANACO_NEXUS_1_HOME_APPS_INPUTS` (a dla Nexusa `DANACO_NEXUS_1_HOME_ADDRESSES_APP`) podaje adres jej wejścia. Nexus One i Nexus Mail są „W przygotowaniu”, dopóki koordynator nie dopisze adresów przy wydaniu; panel nie ma wpisanych na stałe odsyłaczy do wejść tych aplikacji. Jedynym stałym odsyłaczem jest „Strona produktu Nexus Mail” (`/nexus-mail`), a strona produktu czyta ten sam stan z `GET /api/account/apps` i pokazuje „Otwórz Nexus Mail” oraz „Załóż skrzynkę” dopiero z adresem https. Karty produktów na stronie głównej (`.produkt-karta`) są tekstem statycznym (asystent z cennika); stan „W przygotowaniu” kart Nexus One i Nexus Mail zmienia się razem z wydaniem aplikacji, w tym samym wydaniu strony.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `index.html` | cała strona; produkt to jeden element `li.produkt` na liście `ul.produkty` | ręcznie | tak |
| `css/page.css` | style strony, kolory i kroje jako zmienne w `:root` | ręcznie | tak |
| `account.html`, `login.html`, `create-account.html` | panel konta (profil z danymi do faktury i adresem kontaktowym, plan, bezpieczeństwo ze zmianą hasła, aplikacje, pobranie danych), logowanie, zakładanie konta: pole „Nazwa adresu” (`@nexus.mail.pl`), opcjonalny adres kontaktowy, wybór planu i okresu, zgody, captcha | ręcznie | tak |
| `administration.html`, `js/administration.js`, `components/panel-funnel/` | administracja Home (`/administration`, bez indeksu): panel „Lejek” z rejestracjami, aktywacjami, zakupami planów, rezygnacjami i przejściami między planami; dostęp mają konta z `DANACO_NEXUS_1_HOME_ADMINISTRATORZY`, dane z `GET /api/account/administration/funnel` | ręcznie | tak |
| `terms.html`, `privacy.html`, `cookies.html`, `contact.html`, `css/documents.css` | dokumenty platformy pod `/terms`, `/privacy`, `/cookies`, `/contact` (Nexus Home, Nexus, Nexus One, Nexus Mail); strony generowane z `deploy/documents/content.json` poleceniem `deploy/documents/generate.py`, nie edytuje się ich ręcznie | generator | tak |
| `css/account.css` | style stron konta (układ panelu, listy, stany); wspólne formularze i komunikaty są w `css/page.css` | ręcznie | tak |
| `js/page.js` | menu, okno logowania, przejście do konta dla zalogowanego; formularze logowania i zakładania konta strony głównej | ręcznie | tak |
| `js/api.js` | żądania do `/api/account/*` z nagłówkiem `X-Nexus-Request`, komunikaty błędów, bezpieczne przejście na adres powrotu | ręcznie | tak |
| `js/form.js` | walidacja pól, stan „w toku”, komunikaty formularza, pokazywanie hasła | ręcznie | tak |
| `js/account-forms.js` | obsługa formularzy logowania i zakładania konta (strona główna, `/login`, `/create-account`) | ręcznie | tak |
| `js/login.js`, `js/create-account.js`, `js/panel.js` | skrypty stron `/login`, `/create-account`, `/account` (panel: także ponowne wysłanie odsyłacza potwierdzającego i usunięcie konta) | ręcznie | tak |
| `recover-password.html`, `new-password.html`, `confirm-address.html` | prośba o odsyłacz do nowego hasła, ustawienie hasła i potwierdzenie adresu z odsyłacza w wiadomości (`#token=…`) | ręcznie | tak |
| `js/recover-password.js`, `js/new-password.js`, `js/confirm-address.js`, `js/token-odsylacza.js` | skrypty tych stron; `token-odsylacza.js` czyta token z fragmentu adresu i usuwa go z paska adresu | ręcznie | tak |
| `account/plans.html`, `js/plans.js` | plan i płatności (`/account/plans`): plan, doładowanie, zmiana planu, kod rabatowy, zgody przed kasą, faktury; parametry `?plan=…&okres=…` z rejestracji podświetlają wybrany plan | ręcznie | tak |
| `js/pricing.js`, `css/pricing.css` | wspólny moduł cennika (strona główna i `/account/plans`): karty planów z katalogu serwera, przełącznik okresu, netto i brutto, opis planów z asystentem; przedrostek klas `cennik-` | ręcznie | tak |
| `js/product-card.js`, `css/product-card.css` | karty produktów strony głównej (kroki rozpoczęcia) z informacją o asystencie z cennika; przedrostek `produkt-karta` | ręcznie | tak |
| `nexus-mail.html`, `components/nexus-mail/` | strona produktu Nexus Mail (`/nexus-mail`; `poczta.` ma po uruchomieniu production wskazywać webmail): możliwości, konta zewnętrzne, aplikacje, limity planów z cennika, pytania; stan wejścia z konfiguracji etapu; klasy z przedrostkiem `nexus-mail-`; bez znaku produktu (decyzja właściciela czeka) | ręcznie | tak |
| `components/panel-family/`, `components/panel-organization/`, `components/panel-data-sync/` | sekcje „Rodzina”, „Organizacja” i „Synchronizacja Nexus One” panelu konta: każda z własnym arkuszem, modułem i opisem, klasy z przedrostkiem nazwy komponentu; montuje je `js/panel.js` w kontenerach `[data-komponent]` strony `account.html` (`docs/architecture/nexus/rodzina-firma.md`) | ręcznie | tak |
| `components/panel-second-factor/`, `components/panel-access-keys/`, `components/panel-sessions/`, `components/panel-connections/`, `components/panel-log/`, `components/panel-saml/` | sekcje bezpieczeństwa panelu konta: aplikacja uwierzytelniająca z kodami zapasowymi, klucze dostępu, zalogowane przeglądarki, konta zewnętrzne (Google, Microsoft), dziennik bezpieczeństwa i konfiguracja SAML administratora organizacji (ukryta dla pozostałych kont); każda z własnym arkuszem, modułem i opisem, montuje je `js/panel.js` | ręcznie | tak |
| `components/field-address/`, `components/plan-selection/` | pola formularza `/create-account`: nazwa adresu z podglądem i sprawdzaniem dostępności (`GET /api/account/address/availability`) oraz wybór planu i okresu z cennika serwera; montuje je `js/create-account.js` | ręcznie | tak |
| `components/login-second-factor/`, `components/login-key/`, `components/login-external/`, `components/captcha-turnstile/` | kroki i przyciski na stronach `/login` i `/create-account`: kod drugiego składnika, logowanie kluczem dostępu, logowanie kontem Google lub Microsoft, widżet captcha Turnstile (tylko z kluczem witryny w `GET /api/account/state`) | ręcznie | tak |
| `js/webauthn.js` | konwersja danych WebAuthn między przeglądarką a API kluczy dostępu | ręcznie | tak |
| `js/elements.js` | pomocnik budowy elementów DOM, odmiana, potwierdzenie dwuklikiem i formaty czasu dla komponentów panelu | ręcznie | tak |
| `js/panel-apps.js`, `css/panel-account.css` | sekcja „Aplikacje” panelu (stan z konfiguracji etapu) i dane do faktury w profilu | ręcznie | tak |
| `confirm-change-address.html`, `js/confirm-change-address.js` | potwierdzenie nowego adresu e-mail odsyłaczem z wiadomości (`#token=…`) | ręcznie | tak |
| `js/contact.js` | formularz kontaktowy na stronie `/contact` (strona generowana z `deploy/documents/content.json`) | ręcznie | tak |
| `nexus-one.html`, `css/nexus-one.css`, `js/nexus-one.js` | strona produktu Nexus One (`/nexus-one`, adres `one.` ma na nią wskazywać): wybór systemu (pierwsze wydanie: Windows x64 i Android; Linux, ARM64 i macOS jako „Wkrótce” bez odnośników), pobieranie, instrukcja instalacji, wymagania, historia wersji; klasy z przedrostkiem `nexus-one-`; gradient „Laguna” (zmienne `--laguna*` w `css/page.css`) tylko w znaku produktu | ręcznie | tak |
| `download/nexus-one.json` | wykaz pobrań Nexus One (wersje, sumy SHA-256, adresy, zmiany); leży poza `/nexus-one/*`, bo serwer Caddy stagingu odpowiada tam 404; pusty, dopóki nie ma wydania, wtedy strona pokazuje pobieranie jako niedostępne, a etykieta produktu na stronie głównej zostaje „W przygotowaniu”; po wydaniu kopia `repo/wydania.json` z repozytorium nexus-one (`infrastruktura/deploy/stos/README.md`) | skrypty wydań Nexus One | tak |
| `js/nexus-one-index.js`, `js/nexus-one-state.js` | odczyt wykazu pobrań (wspólny ze stroną produktu) i etykieta „Dostępny” przy Nexus One na stronie głównej, gdy wykaz ma wydanie | ręcznie | tak |
| `js/nexus-mail-state.js` | etykieta „Dostępna” przy Nexus Mail na stronie głównej, gdy konfiguracja etapu (`GET /api/account/apps`) podaje adres wejścia poczty | ręcznie | tak |
| `js/menu-session.js` | menu nawigacji i przełączenie „Zaloguj się” na „Twoje konto” dla zalogowanego; używają go `js/page.js` i `js/nexus-one.js` | ręcznie | tak |
| `components/` | komponenty interfejsu: katalog na podkatalogi z arkuszem, modułem i opisem każdego komponentu | ręcznie | tak |
| `assets/marks.svg` | znaki produktów (`nexus`, `nexus-one`, `nexus-mail`) — jedyne miejsce zmiany znaków produktów w kafelkach (strona główna, sekcja „Aplikacje” panelu); znak Nexus Mail „Wysyłka” w palecie „Głębia” | ręcznie | tak |
| `assets/nexus-mail/` | logo poziome, ikony karty i obraz udostępniania strony Nexus Mail; kopia zestawu `dispatch-depth` z wpisem pochodzenia w `README.md` katalogu | kopia z repozytorium nexus-mail | tak |
| `assets/logo-horizontal-on-light.svg`, `assets/logo-horizontal-on-dark.svg`, `assets/favicon-32.svg`, `assets/apple-touch-icon.png`, `assets/og-1200x630.png` | logotyp, ikona i obraz udostępniania z repozytorium marki (`nexus/kod/marka`) | kopia z marki | tak |
| `typefaces/` | Figtree i Inter (woff2) z licencją OFL | kopia z `nexus/kod/marka/landing/page/typefaces` | tak |
| `brand/e-mail/v1/` | obrazy i kroje wiadomości poczty systemowej Home (sygnet, monogram, obraz powitalny, Figtree i Inter z licencją OFL); katalog wersjonowany i niezmienny, bo wiadomości już wysłane wskazują jego adresy (`/brand/e-mail/v1`, stała `ZASOBY` w `services/nexus-api/nexus_accounts/mail/wiadomosci.py`); zmiana obrazu to nowy katalog `v2/`; proxy `/brand/e-mail` w konfiguracji serwera Caddy jest poza tą gałęzią | kopia z marki | tak |

## Sprzątanie
Brak plików tymczasowych. Formularze wysyłają dane do `/api/account/*`. Strona nie ustawia nagłówków: CSP (`default-src 'self'`, bez `unsafe-inline`) i pozostałe nagłówki ustawia serwer.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
