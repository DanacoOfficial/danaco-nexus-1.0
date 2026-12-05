<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/content/portal/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Portal produktowy Nexusa (`nexus.danaco-nexus.pl`)

Witryna firmowa `danaco-nexus.pl` jest stroną Nexus Home; portal opisany tutaj działa pod `nexus.danaco-nexus.pl`. Portal to publiczna, wielosekcyjna witryna produktowa z własnym zapleczem treści (CMS na bazie
aplikacji) i kanałami dla wyszukiwarek. Działa w tej samej aplikacji co Danaco Nexus, ale jest od niej
oddzielony: własne trasy i własna nawigacja. **Konta klientów, logowanie, rejestracja, odzyskiwanie hasła,
zgody i dokumenty prawne prowadzi Nexus Home** — portal w Nexusie nie ma kont klientów ani ich sesji
(stan po przeniesieniu z 11.10.2026); zalogowanie i założenie konta prowadzą do Home
(`/api/auth/home/…`, `apps/nexus-web/src/account-home.ts`).

## Cel

Opis portalu produktowego Nexusa: zaplecze treści (blog, centrum wiedzy, dokumentacja, strony), kanały dla wyszukiwarek, formularz kontaktowy, poczta portalu i wczytywanie materiałów z plików Markdown. Konta, logowanie i dokumenty prawne prowadzi Nexus Home.

## Kto korzysta

Zespół Nexusa i administrator treści; polecenie materialy-portalu wczytuje pliki z katalogów tresci-*.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `content-starter/` | materiały dokumentacji portalu (ekrany i moduły), wczytywane poleceniem `materialy-portalu` | zespół (git) | tak |
| `content-knowledge/` | materiały centrum wiedzy | zespół (git) | tak |
| `content-blog/` | materiały bloga | zespół (git) | tak |
| `content-pages/` | treści stron zastosowań i strony „O Danaco Nexus” | zespół (git) | tak |

## Architektura

| Warstwa | Pliki | Zadanie |
|---|---|---|
| Model danych | `services/nexus-api/nexus/models/portal.py` | Tabele treści i wiadomości z formularza kontaktowego |
| Logika treści | `services/nexus-api/nexus/portal/content.py`, `repository.py` | Adresy, zajawki, indeks wyszukiwania, zapis i odczyt |
| Materiały | `services/nexus-api/nexus/portal/materials.py` | Wczytywanie plików Markdown do bazy (`nexus-cli materialy-portalu`) |
| Poczta | `services/nexus-api/nexus/portal/mail_portal.py`, `queue_mail.py`, `korespondencja.py`, `formats_mail.py`, `zgloszenia.py` | Nadawca, kolejka, szablony i treści wiadomości portalu |
| Kanały SEO | `services/nexus-api/nexus/portal/kanaly.py`, `prerender.py` | Atom 1.0, RSS, `sitemap.xml`, `robots.txt`, `llms.txt`, strony wstępnie wyrenderowane |
| Konfiguracja | `services/nexus-api/nexus/portal/settings.py` | Zmienne `DANACO_NEXUS_1_PORTAL_*` |
| API | `services/nexus-api/nexus/api/modules/portal.py` | Routery: publiczny, kanały, administrator |
| Interfejs | `apps/nexus-web/src/portal/**` | Strony portalu, trasowanie, metadane |

Tabele portalu (`portal_content`, `portal_messages`) są w `nexus/models/portal.py`; schemat zakłada rewizja Alembic
(`services/nexus-api/nexus/migrations`), a procesy usług sprawdzają tylko jego rewizję.

## Model danych

### `portal_content` — treść portalu

Jedna tabela obsługuje cztery rodzaje treści (`kind`): `blog`, `wiedza`, `dokumentacja`, `strona`.
Wszystkie mają ten sam zestaw pól, więc osobne tabele powielałyby zapytania listujące i wyszukiwanie.

| Kolumna | Typ | Opis |
|---|---|---|
| `id` | UUID | Klucz główny |
| `kind` | tekst(20) | Rodzaj treści |
| `slug` | tekst(120) | Adres pozycji, unikalny w obrębie rodzaju |
| `title` | tekst(200) | Tytuł |
| `excerpt` | tekst | Zajawka; pusta powstaje z początku treści |
| `body` | tekst | Treść w Markdown |
| `author` | tekst(120) | Autor |
| `tags` | JSON | Znaczniki (do 12, po 40 znaków) |
| `status` | tekst(20) | `szkic` albo `opublikowany` |
| `seo` | JSON | `meta_title`, `meta_description`, `og_image`, `canonical`, `noindex` |
| `position` | liczba | Kolejność w spisie dokumentacji |
| `search_text` | tekst | Tytuł, zajawka, znaczniki i treść bez znaków diakrytycznych |
| `created_at`, `updated_at`, `published_at` | znacznik czasu | Daty; `published_at` puste dla szkicu |

### Pozostałe tabele

- `portal_messages` — wiadomość z formularza kontaktowego (treść, nadawca, stan obsługi, odpowiedź).
- `poczta_kolejka` — kolejka wiadomości wychodzących portalu (sekcja „Wysyłka poczty”).

## Wyszukiwanie pełnotekstowe

Zapytanie jest dzielone na słowa (bez znaków diakrytycznych, małymi literami); wszystkie muszą
wystąpić w kolumnie `search_text`. Kolejność wyników ustala ocena liczona po stronie aplikacji:
trafienie w tytule waży 8, w zajawce i znacznikach 3, w treści 1. Rozwiązanie jest przenośne —
działa tak samo w PostgreSQL production i w SQLite testów, bez rozszerzeń bazy. Przy bardzo dużej
liczbie pozycji warto przejść na `tsvector` z indeksem GIN; interfejs repozytorium tego nie zmienia.

## Trasy API

### Publiczne (bez logowania)

| Metoda | Adres | Opis |
|---|---|---|
| GET | `/api/portal/contents?typ=&tag=&q=&strona=&na_stronie=` | Lista opublikowanych treści |
| GET | `/api/portal/contents/{rodzaj}/{slug}` | Pozycja treści z metadanymi SEO i pozycjami powiązanymi |
| GET | `/api/portal/tags?typ=` | Znaczniki z liczbą pozycji |
| GET | `/api/portal/search?q=&typ=&limit=` | Wyszukiwanie pełnotekstowe |
| GET | `/api/portal/state` | `admin` (czy trwa sesja administratora instalacji) i `poczta_dziala` (czy wiadomości portalu naprawdę wychodzą) |
| POST | `/api/portal/contact` | Formularz kontaktowy (nagłówek `X-Nexus-Request`, limit tempa) |
| GET | `/portal/atom.xml`, `/portal/rss.xml` | Kanał Atom 1.0 i RSS z wpisami bloga |
| GET | `/sitemap.xml`, `/robots.txt`, `/llms.txt` | Mapa witryny i reguły dla robotów |

### Administrator (`/api/portal/admin`, wymaga sesji administratora)

`GET /tresci`, `POST /tresci`, `GET /tresci/{id}`, `PATCH /tresci/{id}`,
`POST /tresci/{id}/publikacja`, `DELETE /tresci/{id}`, `GET /wiadomosci`, `PATCH /wiadomosci/{id}`.

## Uwierzytelnianie

Redakcję treści obsługuje wyłącznie sesja administratora instalacji: ciasteczko `nexus_session`,
zależność `nexus.api.auth.require_admin`, nagłówek `X-Nexus-Request` przy zmianach stanu. Panel
administratora w interfejsie odsyła do zwykłego logowania aplikacji (`/zaloguj?next=/portal/admin`).
Konto klienta, nawet z ważną sesją aplikacji, panelu redakcyjnego nie dostaje.

Formularz kontaktowy ma ograniczenie tempa (`DANACO_NEXUS_1_PORTAL_CONTACT_ATTEMPTS_15MIN`, okno 15 minut, osobne
dla adresu klienta): nieudane próby liczy Valkey (`services/nexus-api/nexus/counter_attempts.py`, klucz
`nexus:proby:kontakt:<adres>`, okno 15 minut), więc licznik przeżywa restart i jest wspólny dla replik. Bez
Valkey formularz liczy w pamięci procesu (`auth.LoginThrottle`) — wtedy limit mnoży się przez liczbę replik,
a restart zeruje zliczenia.

### Adres klienta w liczniku prób

`auth.client_ip` ufa nagłówkowi `X-Forwarded-For` tylko w żądaniu z pętli zwrotnej (od własnego proxy)
i bierze jego **ostatni** wpis — ten dopisuje Caddy z adresu, który sam zobaczył; wcześniejsze wpisy
przysyła klient. Usługa API startuje z `--proxy-headers --forwarded-allow-ips 127.0.0.1`
(definicja procesu należy do konfiguracji środowiska).
Warunek wdrożeniowy: API stoi za Caddy na `127.0.0.1:8930` i nie jest wystawione innym portem; przed
Caddy nie może stanąć proxy, które dopisuje zamiast nadpisywać `X-Forwarded-For`.
Test: `services/nexus-api/tests/test_security.py`.

## Konta klientów — poza Nexusem

Rejestrację, logowanie, odzyskiwanie i zmianę hasła, potwierdzenie adresu, usunięcie konta i dokumenty
prawne (regulamin, polityka prywatności, cookies) prowadzi Nexus Home; adresy `/portal/regulamin` i pokrewne
przekierowują do Home (301). Usunięcie konta w Home wysyła do Nexusa zdarzenie, po którym Nexus od razu kasuje dane
aplikacji tego konta (`services/nexus-api/nexus/deletion_accounts.py`: rozmowy z przebiegami, pliki, baza wiedzy z indeksem
wektorowym, strony, projekty modułu Kod, zadania modułów twórczych, konfiguracja poczty, kalendarze, pliki w chmurze,
sesje i klucze urządzeń, wpisy dziennika audytowego); brak opłaty przez 30 dni usuwa tylko dane funkcji płatnych
Opis: [zdarzenia Home o koncie](../../../../docs/architecture/nexus/integrations/nexus-home-events-accounts.md). Zostają dokumenty rozliczeniowe w Home.

## Wysyłka poczty

Wiadomości, które Nexus wysyła sam (korespondencja stała portalu), mają jeden system. Każda wiadomość to
szablon HTML i tekstowy w `services/nexus-api/nexus/portal/mail_templates/` z tematem w `wiadomosci.json`;
katalog jest wynikiem generatora `tools/nexus/mail/build.py` (oprawa `system.py`, treści `content.py`),
więc zmienia się źródła generatora, a test pilnuje, że pakiet się z nimi nie rozjechał.
`nexus.portal.korespondencja` składa wiadomość rendererem Jinja2 (`autoescape` w HTML,
`StrictUndefined` — brak zmiennej albo zmienna spoza zestawu to błąd, a nie pusty tekst),
`nexus.portal.formaty_poczty` formatuje wartości (daty w czasie polskim, kwoty). Obrazy i kroje wiadomości
leżą pod `/brand/e-mail/v1/` (`apps/nexus-web/public`).

| Droga | Wiadomości |
|---|---|
| kolejka `poczta_kolejka` prowadzi do proces roboczy (`nexus.portal.kolejka_poczty`) | formularz kontaktowy (`nexus.portal.zgloszenia`): `kontakt-zespol` na adres `DANACO_NEXUS_1_PORTAL_CONTACT_TEAM` (pusty = adres pomocy) z Reply-To nadawcy, `kontakt-potwierdzenie` na adres z formularza; `strony-wycofanie` — zapowiedź wycofania publikacji stron ponad limit planu |
| Nexus Home (`nexus_home/poczta`) | wiadomości kont, płatności i dokumentów; stan w `docs/architecture/nexus/mail/list-control.md` |

Kolejka ma klucz jednoznaczności (dwa zdarzenia o tym samym fakcie dają jedną wiadomość),
ponowienia co 1, 5, 15, 60, 180, 360 i 720 minut (osiem prób, potem stan `blad`) i paczki po 20
wiadomości co 10 sekund. Zmienne wiadomości znikają z wiersza po wysyłce. Bez skonfigurowanej
poczty wiadomość trafia do dziennika i dostaje stan `dziennik`: nie czeka, bo włączenie wysyłki
po miesiącach wypuściłoby naraz stare przypomnienia. Obsłużone wiersze (bez treści) kasuje sprzątanie
procesu roboczego po 400 dniach. Zaległości i nieudane wysyłki pokazuje `nexus-cli.sh doctor`
(kontrola „korespondencja”, ostrzeżenie).

`nexus.portal.poczta_portalu` definiuje interfejs `NadawcaPoczty` i dwie implementacje:

- `NadawcaDoDziennika` (domyślna) — zapisuje w dzienniku aplikacji odbiorcę, kod i temat wiadomości
  (`nexus.portal.poczta` na poziomie INFO), bez treści, bo treść może nieść jednorazowy odsyłacz.
- `NadawcaSmtp` — wysyła przez konto SMTP (`nexus.mail`): konto systemowe `DANACO_NEXUS_1_PORTAL_MAIL_ACCOUNT`
  z osobnego pliku (`DANACO_NEXUS_1_PORTAL_MAIL_ACCOUNT_FILE`), a bez tego ustawienia — domyślną skrzynkę
  administratora z pliku `DANACO_NEXUS_1_MAIL_CONFIG_FILE`. Wiadomość to `multipart/alternative` (tekst i HTML)
  z nagłówkami: From z nazwą „Danaco Nexus” (gdy `DANACO_NEXUS_1_PORTAL_MAIL_FROM` podaje sam adres), Reply-To
  z `DANACO_NEXUS_1_PORTAL_MAIL_REPLY_TO`, Message-ID z domeny nadawcy, `Content-Language: pl`,
  `Auto-Submitted: auto-generated` i `X-Auto-Response-Suppress: All`. Bez `List-Unsubscribe` — to
  wiadomości o sprawach klienta, nie handlowe.

Funkcja `poczta_portalu.wyslij` jest jedynym wejściem nadawcy: przy błędzie wysyłki zapisuje w dzienniku
ostrzeżenie z przyczyną oraz odbiorcę i temat (bez treści), więc żadna wiadomość nie ginie po cichu.
Wysyłka jest synchroniczna (`smtplib`, limit `DANACO_NEXUS_1_MAIL_TIMEOUT_S`), dlatego punkty API wołają ją przez
`asyncio.to_thread` — niedostępny serwer poczty spowalnia jedno żądanie, nie zatrzymuje pętli zdarzeń.

**Do podłączenia przed uruchomieniem produkcyjnym:** ustaw `DANACO_NEXUS_1_PORTAL_MAIL_SENDER=smtp`,
skonfiguruj konto pocztowe i podaj adres nadawcy w `DANACO_NEXUS_1_PORTAL_MAIL_FROM` (pusty = adres konta,
którym idzie wysyłka). Bez tego zgłoszenia z formularza kontaktowego są zapisywane w panelu, ale zespół
nie dostaje powiadomienia pocztą.

### Konto systemowe na własnym serwerze poczty

Na serwerze z własną pocztą (Stalwart, `mail.danaco-nexus.pl`) wiadomości portalu wychodzą z konta
`noreply@danaco-nexus.pl`, a nie ze skrzynki właściciela:

```
DANACO_NEXUS_1_PORTAL_MAIL_SENDER=smtp
DANACO_NEXUS_1_PORTAL_MAIL_ACCOUNT=noreply@danaco-nexus.pl
DANACO_NEXUS_1_PORTAL_MAIL_FROM=noreply@danaco-nexus.pl
DANACO_NEXUS_1_PORTAL_MAIL_ACCOUNT_FILE=<katalog konfiguracji>/poczta-systemowa.json
```

- Plik konta (prawa 600, konto usługi) ma format pliku `DANACO_NEXUS_1_MAIL_CONFIG_FILE` — jedno konto albo
  lista `{"default": …, "accounts": […]}`:
  `{"login": "noreply@danaco-nexus.pl", "password": "…", "imap_host": "mail.danaco-nexus.pl",
  "smtp_host": "mail.danaco-nexus.pl", "smtp_port": 465, "smtp_security": "ssl"}`.
  Pusty `DANACO_NEXUS_1_PORTAL_MAIL_ACCOUNT_FILE` oznacza `poczta-systemowa.json` obok pliku skrzynek administratora.
- Serwer podaje się nazwą `mail.danaco-nexus.pl`, nie `127.0.0.1`: `nexus.mail` sprawdza nazwę
  w certyfikacie i łączy się wyłącznie z adresami publicznymi (`sprawdz_serwer`).
- Konto systemowe jest osobno od skrzynek modułu Poczta — właściciel go tam nie widzi, a jego
  skrzynka domyślna się nie zmienia. Bez pliku konta poczta systemowa trafia do dziennika (z ostrzeżeniem).
- Kopertę wyznacza adres konta, nagłówek From — `DANACO_NEXUS_1_PORTAL_MAIL_FROM`. Oba w tej samej domenie,
  inaczej DMARC odbiorcy nie przepuści wiadomości; `nexus-cli.sh doctor` zgłasza taki rozjazd.

## Strony interfejsu

Wszystkie ścieżki mają prefiks `/portal`. Wybór jest świadomy: aplikacja użytkownika zajmuje `/`,
`/c/<rozmowa>`, `/m/<moduł>`, `/zaloguj` i `/start`, a strony publikowane przez Twórcę stron `/s/…`.
Prefiks gwarantuje, że żaden adres portalu nie przesłoni adresu aplikacji, a `robots.txt` może
otworzyć część produktową i zamknąć aplikację jedną regułą.

| Ścieżka | Strona |
|---|---|
| `/portal` | Strona główna portalu |
| `/portal/oferta` | Oferta |
| `/portal/funkcje` | Funkcje |
| `/portal/narzedzia` | Narzędzia agenta (dane z `apps/nexus-web/src/data/tools.ts`) |
| `/portal/zastosowania` | Zastosowania |
| `/portal/cennik` | Cennik (kwoty netto z Home) i najczęstsze pytania |
| `/portal/dokumentacja`, `/portal/dokumentacja/<slug>` | Dokumentacja ze spisem treści |
| `/portal/blog`, `/portal/blog/<slug>` | Blog: lista i wpis |
| `/portal/wiedza`, `/portal/wiedza/<slug>` | Centrum wiedzy |
| `/portal/s/<slug>` | Strona statyczna z bazy treści |
| `/portal/szukaj?q=` | Wyszukiwanie |
| `/portal/admin` | Panel administratora (redagowanie treści i odczyt wiadomości z formularza) |

Trasowanie portalu jest wewnętrzne (`apps/nexus-web/src/portal/routes.ts`). W trasowaniu aplikacji
(`apps/nexus-web/src/shell/route.ts`) dopisana jest jedna trasa `portal`, a `apps/nexus-web/src/app.tsx` podpina
ekran przez `React.lazy`. Każda strona portalu jest osobnym pakietem ładowanym na żądanie. Konto, rejestracja
i panel klienta leżą w Nexus Home.

## Pozycjonowanie i wydajność

- `apps/nexus-web/src/portal/seo.ts` ustawia na każdej stronie tytuł, opis, Open Graph, adres kanoniczny,
  `robots: noindex` tam, gdzie treść nie należy do indeksu (panel administratora, wyszukiwarka) oraz dane
  strukturalne schema.org: `Organization` i `WebSite` na stronie głównej, `BlogPosting`, `Article`
  i `TechArticle` w pozycjach treści, `BreadcrumbList` w ścieżce nawigacji, `FAQPage` w cenniku.
- Redaktor może nadpisać tytuł, opis, obraz i adres kanoniczny w metadanych SEO pozycji. Adresy są
  sprawdzane: dozwolona jest ścieżka tej witryny albo pełny adres `http(s)`.
- Strony ładują się przez `React.lazy`. Listy i artykuły mają zastępniki o wysokości docelowej
  treści, więc pobranie danych nie przesuwa układu.
- Kanały i mapa witryny są serwowane z nagłówkiem `Cache-Control: public, max-age=300`.
- `robots.txt` zamyka `/api/`, ale otwiera trzy źródła treści stron (`kanaly.OTWARTE_API`:
  `/api/portal/contents`, `/api/portal/tags`, `/api/payments/pricing`) — renderer wyszukiwarki
  respektuje `robots.txt` także przy pobieraniu danych skryptem, więc bez nich artykuły renderowały
  się jako „nie znaleziono” z „noindex”, a cennik bez kwot. Odpowiedzi `/api/*` mają
  `X-Robots-Tag: noindex`. Strony artykułów deklarują „noindex” wyłącznie po 404 z serwera
  (`useZasob().brak`), nie w trakcie ładowania ani po błędzie sieci.
- `/wyprobuj` jest poza mapą witryny i ma „noindex” (otwarcie adresu prowadzi do założenia konta próbnego
  w Nexus Home: `services/nexus-api/nexus/portal/kanaly.py`), ale nie jest zamknięty w `robots.txt` — robot ma odczytać regułę.
- Host samej aplikacji (`app.…`, `test-app.…`) dostaje `X-Robots-Tag: noindex` na każdej odpowiedzi
  i `robots.txt` bez `Sitemap`; adresy kanoniczne wskazują stronę produktu `https://nexus.danaco-nexus.pl`
  (`DANACO_NEXUS_1_PORTAL_PUBLIC_URL`, domyślnie `ADRES_STRONY` w `services/nexus-api/nexus/portal/settings.py`).

## Dostępność (WCAG 2.2 AA)

- Odsyłacz „Przejdź do treści” na początku strony, jeden nagłówek `h1` na stronę, nagłówki sekcji
  w kolejności, obszary `header`, `nav`, `main`, `footer` z etykietami.
- Po zmianie trasy uwaga przenosi się na nagłówek strony, a widok wraca na górę.
- Każde pole formularza ma etykietę `label` powiązaną identyfikatorem, komunikat błędu wskazany
  przez `aria-describedby` i `aria-invalid`; komunikaty błędów mają rolę `alert`, potwierdzenia `status`.
- Bieżąca pozycja nawigacji i okruszków jest oznaczona `aria-current`, przyciski filtrów mają
  `aria-pressed`, menu na telefonie `aria-expanded` i `aria-controls`.
- Barwy pochodzą wyłącznie z ról semantycznych arkusza aplikacji (`apps/nexus-web/src/styles.css`),
  które spełniają progi kontrastu w obu motywach. Widoczny pierścień fokusu na wszystkich kontrolkach.

## Konfiguracja wdrożenia

Zmienne środowiskowe (sekcja „moduł portal” w `.env.example`):

| Zmienna | Domyślnie | Opis |
|---|---|---|
| `DANACO_NEXUS_1_PORTAL_PUBLIC_URL` | `https://nexus.danaco-nexus.pl` | Adres bazowy w mapie witryny i kanale Atom; odsyłacze do modułów i panelu w wiadomościach portalu idą na adres aplikacji z `DANACO_NEXUS_1_PUBLIC_URL` (domyślnie `https://app.danaco-nexus.pl`) |
| `DANACO_NEXUS_1_PORTAL_MAIL_SENDER` | `dziennik` | `dziennik` albo `smtp` |
| `DANACO_NEXUS_1_PORTAL_MAIL_FROM` | pusty | Adres nadawcy; pusty = adres konta, którym idzie wysyłka |
| `DANACO_NEXUS_1_PORTAL_MAIL_ACCOUNT` | pusty | Konto systemowe (na przykład `noreply@danaco-nexus.pl`); pusty = domyślna skrzynka administratora |
| `DANACO_NEXUS_1_PORTAL_MAIL_ACCOUNT_FILE` | `poczta-systemowa.json` obok `DANACO_NEXUS_1_MAIL_CONFIG_FILE` | Plik konta systemowego (600) |
| `DANACO_NEXUS_1_PORTAL_MAIL_REPLY_TO` | `Pomoc Danaco Nexus <support@danaco-nexus.pl>` | Reply-To wiadomości i adres pomocy w ich treści; pusty = bez nagłówka |
| `DANACO_NEXUS_1_PORTAL_COMPANY_NAME` | `Danaco Holding Group Sp. z o.o.` | Firma w stopce wiadomości |
| `DANACO_NEXUS_1_PORTAL_COMPANY_ADDRESS` | pusty | Siedziba i adres spółki w stopce; pusty = bez adresu (`doctor` ostrzega) |
| `DANACO_NEXUS_1_PORTAL_COMPANY_REGISTRY` | pusty | Sąd rejestrowy, KRS, NIP, kapitał zakładowy; pusty = wiersz pominięty (`doctor` ostrzega) |
| `DANACO_NEXUS_1_PORTAL_CONTACT_TEAM` | pusty | Adres powiadomień o zgłoszeniach; pusty = adres pomocy |
| `DANACO_NEXUS_1_PORTAL_CONTACT_TIME_REPLIES` | pusty | Termin odpowiedzi w potwierdzeniu zgłoszenia; pusty = bez terminu |
| `DANACO_NEXUS_1_PORTAL_CONTACT_ATTEMPTS_15MIN` | `5` | Limit zgłoszeń z formularza kontaktowego z jednego adresu |
| `DANACO_NEXUS_1_PORTAL_CONTACT_RETENTION_DAYS` | `0` | Po ilu dniach od odpowiedzi zgłoszenie znika z bazy; 0 = zostaje (bez decyzji niczego się nie kasuje) |

Wartości w konfiguracji production i stagingu mają być takie same jak dane sprzedawcy w interfejsie
(`apps/nexus-web/src/portal/seller.ts`: stopki strony produktu i portalu, strona kontaktu). Czas sesji,
odzyskiwanie hasła, rejestrację, zgody i limity logowania ustawia Nexus Home.

Kroki wdrożeniowe:

1. Ustaw `DANACO_NEXUS_1_PORTAL_PUBLIC_URL` na rzeczywisty adres witryny — bez niego mapa witryny i kanał
   Atom wskazują adres domyślny.
2. Podłącz wysyłkę poczty (sekcja „Wysyłka poczty”).
3. Zaloguj się kontem administratora aplikacji i wejdź na `/portal/admin`. Załóż strony
   dokumentacji (`position` ustala kolejność w spisie) i pierwsze wpisy bloga, a następnie je opublikuj.
4. Zgłoś `https://<adres>/sitemap.xml` w narzędziach dla webmasterów. Mapa obejmuje strony stałe
   i opublikowane treści bez znacznika `noindex`.

## Testy

- `services/nexus-api/tests/test_portal.py` — przetwarzanie treści, ochrona punktów edycyjnych (sesja i CSRF),
  publikacja, unikalność adresów, wyszukiwanie, kanały SEO, formularz kontaktowy, limity tempa,
  wysyłka poczty poza pętlą zdarzeń oraz awaryjny zapis wiadomości w dzienniku.
- `apps/nexus-web/src/portal/portal.test.tsx` — trasowanie portalu i aplikacji, metadane head, dane
  strukturalne, dostępność pól formularza i okruszków.
- `apps/nexus-web/src/portal/pages/panel-admin.test.tsx` — panel administratora.

## Sprawy otwarte

- Wyszukiwanie działa na `LIKE` **od początku wyrazu**. Dopasowanie jest po rdzeniu, nie po formie:
  „moduły” nie znajdzie tekstu, w którym stoi tylko „modułów”. Przy większej bibliotece treści warto
  dodać indeks pełnotekstowy PostgreSQL.
- **Poczta portalu dochodzi do zespołu dopiero po ustawieniu** `DANACO_NEXUS_1_PORTAL_MAIL_SENDER=smtp`; do tego
  czasu powiadomienia o zgłoszeniach trafiają do dziennika. Włączenie wysyłki: `deploy/zapisz-poczte.sh`
  (poświadczenia skrzynki), potem `DANACO_NEXUS_1_PORTAL_MAIL_SENDER=smtp`. Stan sprawdza kontrola „poczta portalu”
  w `deploy/nexus-cli.sh doctor`.
- Wiadomości z formularza kontaktowego są odczytywane w panelu i oznaczane jako obsłużone; powiadomienie
  zespołu idzie pocztą (kolejka) po podłączeniu wysyłki.

## Pierwsze materiały

Materiały mieszkają w trzech katalogach repozytorium: `services/nexus-api/content/portal/content-starter`
(dokumentacja), `services/nexus-api/content/portal/content-knowledge` (centrum wiedzy) i `services/nexus-api/content/portal/content-blog`
(blog). Treść docelowo mieszka w bazie — adres, zajawkę i indeks wyszukiwania tworzy
dopiero zapis — a pliki są jej wersją źródłową, którą widać w historii zmian. Wczytuje
je polecenie:

```
deploy/nexus-cli.sh materialy-portalu --katalog services/nexus-api/content/portal/content-starter
```

Domyślnie powstają szkice; publikacja zostaje osobną decyzją (`--opublikuj` albo panel
administratora). Powtórne wczytanie nadpisuje pozycję o tym samym adresie, więc poprawiony
plik wystarczy podać ponownie. Pozycja, której treść się nie zmieniła, zostaje „bez zmian”
i zachowuje datę zmiany — `lastmod` w mapie witryny mówi o zmianie treści, nie o imporcie.

Plik może zaczynać się blokiem metadanych (`services/nexus-api/nexus/portal/materials.py`,
`POLA_METADANYCH`); nieznane pole przerywa wczytanie z nazwą pliku:

```
---
seo_tytul: Skany faktur do arkusza: OCR po polsku — Danaco Nexus
seo_opis: Jak zamienić stos skanów lub zdjęć faktur w arkusz z datami i kwotami … (120–155 znaków)
zajawka: Krótki opis na listach portalu.
znaczniki: OCR, skany, faktury
autor: Imię Nazwisko
---
# Tytuł pozycji
```

Tytuł SEO z marką „— Danaco Nexus” nie dostaje jej drugi raz: serwer (`znaczniki.z_marka`)
i przeglądarka (`portal/seo.ts`) dopisują markę tylko do tytułu, który jej nie ma. Odnośniki
wewnętrzne w treści (`[wypróbuj Nexusa bez rejestracji](/wyprobuj)`) otwierają się w tej samej
karcie, zewnętrzne — w nowej (`components/markdown.tsx`).

Z `--synchronizuj` katalog jest jedynym źródłem prawdy dla swojego rodzaju: pozycje,
których nie ma wśród plików, znikają z portalu. Bez tej opcji wycofany materiał zostaje
w bazie, choć w repozytorium już go nie ma.

## Szerokość na telefonie

`apps/nexus-web/scripts/width.mjs` przechodzi publiczne trasy w oknie 390 px i wskazuje
strony, które da się przewinąć w bok, wraz z elementem, który je rozpycha:

```
node apps/nexus-web/scripts/width.mjs http://127.0.0.1:8992
```

Kod wyjścia 1 oznacza, że któraś trasa się przelewa. Pomiar wymaga wystawionego
`apps/nexus-web/dist` (dowolny serwer plików) i przeglądarki z `playwright` — dlatego nie
wchodzi do kontroli wydania, a uruchamia się po zmianach w układzie stron.

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
