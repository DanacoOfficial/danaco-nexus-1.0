# Portal produktowy danaco-nexus.pl

Portal to publiczna, wielosekcyjna witryna produktowa z własnym zapleczem treści (CMS na bazie
aplikacji), kontami klientów i kanałami dla wyszukiwarek. Działa w tej samej aplikacji co Danaco
Nexus, ale jest od niej oddzielony: własne trasy, własna nawigacja, własna sesja klienta.

## Architektura

| Warstwa | Pliki | Zadanie |
|---|---|---|
| Model danych | `backend/nexus/models/portal.py` | Tabele treści, kont, sesji, tokenów i wiadomości |
| Logika treści | `backend/nexus/portal/tresc.py`, `repozytorium.py` | Adresy, zajawki, indeks wyszukiwania, zapis i odczyt |
| Konta klientów | `backend/nexus/portal/konta.py` | Rejestracja, sesje, profil, potwierdzenie adresu, odzyskiwanie hasła, usunięcie konta |
| Poczta | `backend/nexus/portal/poczta_portalu.py` | Interfejs nadawcy, dwie implementacje i treści wiadomości |
| Kanały SEO | `backend/nexus/portal/kanaly.py` | Atom 1.0, `sitemap.xml`, `robots.txt` |
| Konfiguracja | `backend/nexus/portal/ustawienia.py` | Zmienne `NEXUS_PORTAL_*` |
| API | `backend/nexus/api/modules/portal.py` | Routery: publiczny, kanały, administrator, konto |
| Interfejs | `frontend/src/portal/**` | Strony portalu, trasowanie, metadane, formularze |

Tabele są rejestrowane tak jak w pozostałych modułach: plik `nexus/models/portal.py` jest
importowany przez `nexus.models.extra_columns()`, więc `Database.create_schema()` tworzy je przy
starcie API i procesu roboczego. Jedyna zmiana w istniejącej tabeli to kolumna
`portal_users.email_confirmed_at` zgłoszona w `COLUMNS`; `create_schema()` dopisuje ją przy starcie,
więc migracja nie ma kroku ręcznego.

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

- `portal_users` — konto klienta: adres e-mail (unikalny), skrót hasła Argon2, nazwa, firma, plan,
  znacznik aktywności, data potwierdzenia adresu (`email_confirmed_at`, pusta = niepotwierdzony),
  daty, ostatnie logowanie.
- `portal_sessions` — sesja klienta: skrót tokenu (klucz główny), konto, daty, adres IP, przeglądarka.
- `portal_password_resets` — token odzyskiwania hasła: skrót tokenu, konto, data wygaśnięcia, data użycia.
- `portal_email_confirmations` — token potwierdzenia adresu: te same pola co token odzyskiwania.
- `portal_messages` — wiadomość z formularza kontaktowego.

## Wyszukiwanie pełnotekstowe

Zapytanie jest dzielone na słowa (bez znaków diakrytycznych, małymi literami); wszystkie muszą
wystąpić w kolumnie `search_text`. Kolejność wyników ustala ocena liczona po stronie aplikacji:
trafienie w tytule waży 8, w zajawce i znacznikach 3, w treści 1. Rozwiązanie jest przenośne —
działa tak samo w PostgreSQL produkcji i w SQLite testów, bez rozszerzeń bazy. Przy bardzo dużej
liczbie pozycji warto przejść na `tsvector` z indeksem GIN; interfejs repozytorium tego nie zmienia.

## Trasy API

### Publiczne (bez logowania)

| Metoda | Adres | Opis |
|---|---|---|
| GET | `/api/portal/tresci?typ=&tag=&q=&strona=&na_stronie=` | Lista opublikowanych treści |
| GET | `/api/portal/tresci/{rodzaj}/{slug}` | Pozycja treści z metadanymi SEO i pozycjami powiązanymi |
| GET | `/api/portal/znaczniki?typ=` | Znaczniki z liczbą pozycji |
| GET | `/api/portal/szukaj?q=&typ=&limit=` | Wyszukiwanie pełnotekstowe |
| GET | `/api/portal/stan` | Czy rejestracja jest otwarta, czy trwa sesja administratora, czy poczta portalu wychodzi (`poczta_dziala`) i czy formularz rejestracji wymaga akceptacji regulaminu (`zgoda_regulaminu`: `wymagana`, `wersja`, `data`, `tresc` — brzmienie pola, które trafia do rejestru zgód) |
| POST | `/api/portal/kontakt` | Formularz kontaktowy (nagłówek `X-Nexus-Request`, limit tempa) |
| GET | `/portal/atom.xml`, `/portal/rss.xml` | Kanał Atom 1.0 z wpisami bloga |
| GET | `/sitemap.xml` | Mapa witryny |
| GET | `/robots.txt` | Reguły dla robotów |

### Konto klienta (`/api/portal/konto`)

| Metoda | Adres | Opis |
|---|---|---|
| POST | `/rejestracja` | Zakłada konto i loguje je od razu — wydaje sesję portalu i sesję aplikacji (jej ciasteczko zastępuje w przeglądarce sesję konta próbnego), limit tempa, można wyłączyć. Pola dodatkowe: `akceptacja_regulaminu` (wymagane przy `NEXUS_PORTAL_ZGODA_REGULAMINU=1`, inaczej 422; zaznaczone zostawia wpis w `portal_zgody`) i `next` (adres powrotu); odpowiedź ma `dalej` — `next`, gdy jest ścieżką tej witryny, inaczej pusty |
| POST | `/logowanie` | Logowanie klienta (limit tempa nieudanych prób) |
| POST | `/wylogowanie` | Kończy bieżącą sesję i kasuje ciasteczko |
| GET | `/ja` | Profil zalogowanego klienta |
| PATCH | `/profil` | Zmiana nazwy i firmy |
| POST | `/haslo` | Zmiana hasła (wymaga obecnego, limit tempa, kończy wszystkie sesje) |
| POST | `/odzyskiwanie` | Prośba o jednorazowy odsyłacz; odpowiedź nie zdradza, czy konto istnieje |
| POST | `/odzyskiwanie/potwierdz` | Ustawienie hasła tokenem (limit tempa) |
| POST | `/potwierdzenie` | Potwierdzenie adresu tokenem z wiadomości; działa bez logowania (limit tempa) |
| POST | `/potwierdzenie/wyslij` | Nowy odsyłacz potwierdzający dla zalogowanego konta (limit tempa) |
| POST | `/usuniecie` | Nieodwracalne usunięcie konta (hasło i słowo `USUWAM`, limit tempa) |

Wszystkie punkty zmieniające stan wymagają nagłówka `X-Nexus-Request`. Usunięcie konta kasuje
rekord klienta razem z jego sesjami, tokenami odzyskiwania i tokenami potwierdzenia adresu, kasuje
ciasteczko sesji i zwalnia adres e-mail — tego samego adresu można użyć do założenia nowego konta.
Razem z kontem znikają dane aplikacji (`backend/nexus/usuwanie_konta.py`): rozmowy z przebiegami,
pliki z dysku, katalogi plików, baza wiedzy z indeksem wektorowym, strony, projekty modułu Kod,
konfiguracja poczty, kalendarze, pliki w chmurze (folder w koncie technicznym albo własne
konto Nextcloud) oraz sesje aplikacji i tokeny urządzeń. Zostają dokumenty rozliczeniowe.
Konta z opłacanym planem (aktywna subskrypcja Stripe bez rezygnacji) nie da się usunąć — `409`.
Wygasłe konta próbne (starsze niż `GOSC_DNI`, bez ważnej sesji) sprząta tak samo proces roboczy,
raz na godzinę.

### Administrator (`/api/portal/admin`, wymaga sesji administratora)

`GET /tresci`, `POST /tresci`, `GET /tresci/{id}`, `PATCH /tresci/{id}`,
`POST /tresci/{id}/publikacja`, `DELETE /tresci/{id}`, `GET /wiadomosci`, `GET /klienci`.

## Uwierzytelnianie

Portal ma dwa rozłączne poziomy dostępu:

1. **Administrator (redakcja treści)** — istniejąca sesja aplikacji: ciasteczko `nexus_session`,
   zależność `nexus.api.auth.require_session`, nagłówek `X-Nexus-Request` przy zmianach stanu.
   Portal nie zmienia ani nie osłabia tego mechanizmu; panel administratora w interfejsie odsyła
   do zwykłego logowania aplikacji (`/zaloguj?next=/portal/admin`).
2. **Klient portalu** — osobne konto i osobne ciasteczko `nexus_portal`, zbudowane na tych samych
   podstawach: hasła haszuje Argon2 (`auth.hasher`), w bazie leży wyłącznie skrót tokenu SHA-256
   (`auth.token_hash`), ciasteczko jest `HttpOnly`, `SameSite=Lax` i `Secure` zgodnie z ustawieniem
   aplikacji, a żądania zmieniające stan wymagają nagłówka `X-Nexus-Request`.

Sesja administratora nie daje dostępu do panelu klienta ani odwrotnie.

Ograniczenie tempa (licznik `auth.LoginThrottle`, okno 15 minut, osobny dla każdej operacji i adresu
IP) obejmuje logowanie klienta, rejestrację, zmianę hasła, odzyskiwanie hasła, potwierdzenie
odzyskiwania, usunięcie konta i formularz kontaktowy. Zmiana hasła — także przez token odzyskiwania
— kończy wszystkie sesje konta i unieważnia pozostałe tokeny.

Licznik żyje w pamięci jednego procesu roboczego API (`nexus.api.auth.LoginThrottle` trzyma zwykły
słownik w instancji, a instancje siedzą w `app.state.portal_throttles`). Wynikają z tego trzy
następstwa, o których wdrażający musi wiedzieć: przy `N` procesach roboczych rzeczywisty limit jest
`N` razy wyższy od wartości ze zmiennej, restart procesu zeruje zliczenia, a zmiana zmiennej
`NEXUS_PORTAL_*_PROBY_15MIN` zakłada nowy licznik (dotychczasowe zliczenia przepadają, ale limit
obowiązuje od następnego żądania — bez restartu).

Zmiana hasła kasuje też ciasteczko `nexus_portal` w odpowiedzi, więc przeglądarka nie nosi
unieważnionego tokenu do końca jego ważności. Nowe hasło musi się różnić od obecnego — sprawdza to
`konta.sprawdz_nowe_haslo` po stronie serwera, nie tylko formularz.

### Adres klienta w liczniku prób

We wdrożeniu adres klienta wyznacza **uvicorn**, zanim żądanie dojdzie do aplikacji. Usługa startuje
z `--proxy-headers --forwarded-allow-ips 127.0.0.1`
(`repozytorium/platforma/jednostki/szablony/danaco-nexus-api.service.szablon`), więc `ProxyHeadersMiddleware` przyjmuje
`X-Forwarded-For` tylko od Caddy z pętli zwrotnej, bierze z listy ostatni wpis spoza zaufanych
adresów i **podmienia nim `request.client`**. Do licznika trafia zatem adres wyliczony przez
uvicorn, a nie odczytany z nagłówka przez kod portalu.

Klucz licznika ustala `konta.adres_klienta` (`backend/nexus/portal/konta.py`), nie `auth.client_ip`.
Funkcja jest drugą linią obrony — liczy się, gdy API uruchomiono bez powyższych przełączników:

- jeżeli adres gniazda nie należy do `SIECI_PROXY` (`127.0.0.0/8`, `::1/128`), nagłówek jest
  pomijany i liczy się sam adres gniazda; tak wygląda każde żądanie w bieżącym wdrożeniu, bo
  uvicorn wstawił tam już adres klienta;
- jeżeli adres gniazda jest z pętli zwrotnej, brany jest **ostatni** wpis nagłówka — ten dopisuje
  proxy z adresu, który samo zobaczyło; wpisy wcześniejsze przysyła klient i nie wolno im wierzyć.

Zakres zaufania obejmuje wyłącznie pętlę zwrotną, bo odwrotne proxy stoi na tej samej maszynie.
Szersze zakresy prywatne (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`) obejmowałyby
hosty, które pośrednikiem nie są, a każdy taki host mógłby podstawić do licznika dowolny adres.
Proxy w innym miejscu sieci wymaga zmiany `SIECI_PROXY` razem z `--forwarded-allow-ips`.

`auth.client_ip` bierze **pierwszy** wpis nagłówka i robi to niezależnie od tego, co ustalił
uvicorn, więc jednym nagłówkiem da się rozsypać licznik nieudanych logowań administratora na
dowolnie wiele kluczy. Dziś `client_ip` jest już odporny na podszycie (ufa nagłówkowi tylko od
własnego proxy i bierze ostatni wpis), więc `/api/auth/login` liczy próby po prawdziwym adresie.

Warunek wdrożeniowy: API stoi za Caddy na `127.0.0.1:8930` i nie jest wystawione na świat innym
portem. Jeżeli przed Caddy stanie kolejne proxy (CDN), ostatni wpis nagłówka przestanie być adresem
klienta — wtedy proxy brzegowe musi nadpisywać `X-Forwarded-For`, a nie dopisywać do niego.

### Wygaszanie sesji

Sesja klienta gaśnie z dwóch niezależnych powodów; rozstrzyga ten, który wypada wcześniej:

1. **Czas życia** — `NEXUS_PORTAL_SESSION_DAYS` od zalogowania (kolumna `expires_at`, zarazem czas
   życia ciasteczka).
2. **Bezczynność** — `konta.BEZCZYNNOSC` (7 dni) od ostatniego żądania (kolumna `last_seen_at`,
   odświeżana nie częściej niż co pięć minut, żeby nie zapisywać przy każdym żądaniu).

Wygasłe i bezczynne sesje są usuwane z bazy przy najbliższym logowaniu (`konta.usun_wygasle`).

### Odzyskiwanie hasła

Prośba o odzyskanie zawsze kończy się odpowiedzią `{"ok": true}` — niezależnie od tego, czy adres
jest zarejestrowany, czy konto jest aktywne. Komunikat w interfejsie jest jeden („jeżeli konto
istnieje, wysłaliśmy odsyłacz”), a każda prośba liczy się do limitu tempa, więc odpowiedzi nie da
się użyć do sprawdzania, kto ma konto. Token jest losowy (32 bajty), w bazie leży wyłącznie jego
skrót SHA-256, działa raz (kolumna `used_at`) i wygasa po `NEXUS_PORTAL_RESET_TTL_MINUTES`.
Wydanie nowego tokenu unieważnia wcześniejsze tokeny tego konta.

### Potwierdzenie adresu poczty

Rejestracja zakłada konto, loguje je od razu i wydaje jednorazowy token potwierdzenia adresu
(`konta.token_potwierdzenia`, ważność `konta.POTWIERDZENIE_WAZNE` = 24 godziny, w bazie wyłącznie
skrót SHA-256). Odsyłacz prowadzi na `{base_url}/portal/konto?potwierdzenie={token}`.

Potwierdzenie **niczego nie blokuje**: konto działa od pierwszej sekundy, także wtedy, gdy wysyłka
nie jest skonfigurowana i wiadomość trafiła wyłącznie do dziennika. Brak potwierdzenia jest stanem
widocznym, nie karą — profil zwraca `email_confirmed`, a strona konta pokazuje kartę „Adres e-mail
bez potwierdzenia” z przyciskiem „Wyślij odsyłacz ponownie”. Wybrano to zamiast warunku
„potwierdzenie tylko przy nadawcy SMTP”, bo instalacja bez poczty nie wysyła też odsyłaczy do
zmiany hasła, a klient i tak musi wiedzieć, że jego adres jest niesprawdzony.

`POST /api/portal/konto/potwierdzenie` przyjmuje token bez logowania (klient klika w wiadomości,
niekoniecznie w tej samej przeglądarce). Token działa raz; zużyty albo przeterminowany daje `422`
z komunikatem „Odsyłacz wygasł albo został już użyty”. `POST /api/portal/konto/potwierdzenie/wyslij`
wymaga sesji klienta, unieważnia poprzedni token konta i ma ograniczone tempo
(`NEXUS_PORTAL_RESET_PROBY_15MIN`) — każda prośba liczy się do limitu, więc jednym kontem nie da
się zasypać skrzynki. Adres już potwierdzony daje `{"ok": true}` bez nowej wiadomości.

## Wysyłka poczty

Wiadomości, które Nexus wysyła sam (korespondencja stała), mają jeden system. Każda wiadomość to
szablon HTML i tekstowy w `backend/nexus/portal/szablony_poczty/` z tematem w `wiadomosci.json`;
katalog jest wynikiem generatora `narzedzia/poczta/build.py` (oprawa `system.py`, treści `tresci.py`),
więc zmienia się źródła generatora, a test pilnuje, że pakiet się z nimi nie rozjechał.
`nexus.portal.korespondencja` składa wiadomość rendererem Jinja2 (`autoescape` w HTML,
`StrictUndefined` — brak zmiennej albo zmienna spoza zestawu to błąd, a nie pusty tekst),
`nexus.portal.formaty_poczty` formatuje wartości (daty w czasie polskim, kwoty, urządzenie
z User-Agent). Obrazy i kroje wiadomości leżą pod `/marka/e-mail/v1/` (`frontend/public`).

| Droga | Wiadomości |
|---|---|
| od razu, w wątku żądania (`poczta_portalu.wyslij_teraz`) | `potwierdzenie-adresu`, `reset-hasla`, `haslo-zmienione` (portal, odzyskanie i aplikacja), `konto-usuniete` |
| kolejka `poczta_kolejka` → proces roboczy (`nexus.portal.kolejka_poczty`) | `nowe-logowanie`; zdarzenia Stripe (`nexus.platnosci.powiadomienia`): `okres-probny-start`, `okres-probny-konczy-sie`, `plan-aktywny`, `platnosc-przyjeta`, `odnowienie-wkrotce`, `plan-zmieniony`, `rezygnacja-przyjeta`, `plan-wznowiony`, `plan-zakonczony`, `platnosc-nieudana`, `platnosc-wymaga-potwierdzenia`, `dostep-przedluzony`; zużycie dostępu: `dostep-konczy-sie`, `dostep-wyczerpany`; grupa: `zaproszenie-do-grupy`, `grupa-opuszczona`, `grupa-nowy-zalozyciel`; `zmiana-dokumentow` (polecenie `nexus-cli.sh zmiana-dokumentow`); pierwsze kroki: `pierwsze-zadanie` (pętla procesu roboczego, za przełącznikiem — niżej); formularz kontaktowy (`nexus.portal.zgloszenia`): `kontakt-zespol` na adres `NEXUS_PORTAL_KONTAKT_ZESPOL` (pusty = adres pomocy) z Reply-To nadawcy, `kontakt-potwierdzenie` na adres z formularza; publikacja stron ponad limit planu (`nexus.platnosci.publikacja`, pętla produkcyjna): `strony-wycofanie` |

**Wiadomości aktywacyjne** (`nexus.portal.cykl_zycia`, przełącznik `NEXUS_PORTAL_POCZTA_AKTYWACYJNA`,
domyślnie wyłączony). Po włączeniu: powitanie po rejestracji (`potwierdzenie-adresu`) dostaje blok
„Pierwsze zadanie na próbę” z odsyłaczem do aplikacji z wpisanym przykładowym poleceniem
(`/czat?tekst=…` — nowa rozmowa z poleceniem w polu wiadomości; ponowne wysłanie odsyłacza tego bloku nie
ma); pętla procesu roboczego co godzinę kolejkuje `pierwsze-zadanie` 24 i 72 godziny po rejestracji dla
kont z potwierdzonym adresem, które nie mają żadnego zadania (przebiegu w swojej rozmowie ani wpisu
„przebieg” w księdze), z kluczem `pierwsze-zadanie:<konto>:24h|72h` i oknem 24 godzin (włączenie
przełącznika nie wypuści przypomnień do starych kont); `okres-probny-konczy-sie` mówi, ile zadań Nexus
wykonał w okresie próbnym, a przy zerze daje odsyłacz do przykładu. Pętla jest „tylko dla produkcji”
(`NEXUS_PETLE_PRODUKCYJNE=1`), bo przedsionek dzieli bazę z produkcją. Przy wyłączonym przełączniku
obie istniejące wiadomości są znak w znak takie jak dotąd (bloki `jesli(…, scisle=True)` w `narzedzia/poczta`).

Kolejka ma klucz jednoznaczności (dwa zdarzenia o tym samym fakcie dają jedną wiadomość),
ponowienia co 1, 5, 15, 60, 180, 360 i 720 minut (osiem prób, potem stan `blad`) i paczki po 20
wiadomości co 10 sekund. Zmienne wiadomości — w tym odsyłacz zaproszenia z tokenem — znikają
z wiersza po wysyłce. Bez skonfigurowanej poczty wiadomość trafia do dziennika i dostaje stan
`dziennik`: nie czeka, bo włączenie wysyłki po miesiącach wypuściłoby naraz stare przypomnienia.
Obsłużone wiersze (bez treści) kasuje sprzątanie procesu roboczego po 400 dniach. Zaległości
i nieudane wysyłki pokazuje `nexus-cli.sh doctor` (kontrola „korespondencja”, ostrzeżenie).

Nowe logowanie to brak wpisu z tą samą rodziną przeglądarki, systemem i siecią /24 w ostatnich
90 dniach (`nexus.portal.logowania`, tabela `logowania_urzadzenia` ze skrótami, bez adresu IP).
Sesje się do tego nie nadają — znikają przy wylogowaniu i po tygodniu bezczynności. Pierwsze
logowanie konta bez znanych urządzeń wiadomości nie wywołuje, a rejestracja zapisuje urządzenie.

`nexus.portal.poczta_portalu` definiuje interfejs `NadawcaPoczty` i dwie implementacje:

- `NadawcaDoDziennika` (domyślna) — zapisuje w dzienniku aplikacji odbiorcę, kod i temat wiadomości
  (`nexus.portal.poczta` na poziomie INFO), bez treści. Treść niesie jednorazowy odsyłacz (token
  odzyskania hasła albo potwierdzenia adresu), a kto czyta dziennik, przejąłby nim konto.
- `NadawcaSmtp` — wysyła przez konto SMTP (`nexus.mail`): konto systemowe `NEXUS_PORTAL_MAIL_KONTO`
  z osobnego pliku (`NEXUS_PORTAL_MAIL_KONTO_PLIK`), a bez tego ustawienia — domyślną skrzynkę
  administratora z pliku `NEXUS_POCZTA_CONFIG_FILE`, jak przed własnym serwerem poczty. Wiadomość
  to `multipart/alternative` (tekst i HTML) z nagłówkami: From z nazwą „Danaco Nexus” (gdy
  `NEXUS_PORTAL_MAIL_FROM` podaje sam adres), Reply-To z `NEXUS_PORTAL_MAIL_REPLY_TO`, Message-ID
  z domeny nadawcy, `Content-Language: pl`, `Auto-Submitted: auto-generated`
  i `X-Auto-Response-Suppress: All`. Bez `List-Unsubscribe` — to wiadomości o koncie, nie handlowe.

Funkcja `poczta_portalu.wyslij` jest jedynym wejściem nadawcy: przy błędzie wysyłki
zapisuje w dzienniku ostrzeżenie z przyczyną oraz odbiorcę i temat — także bez treści — więc żadna
wiadomość nie ginie po cichu, a klient prosi o nowy odsyłacz. Wysyłka jest synchroniczna
(`smtplib`, limit `NEXUS_POCZTA_TIMEOUT_S`), dlatego punkty API wołają ją przez `asyncio.to_thread` —
niedostępny serwer poczty spowalnia jedno żądanie, nie zatrzymuje pętli zdarzeń całego procesu.
Powiadomienie o zmianie hasła idzie także po odzyskaniu hasła i po zmianie w aplikacji (Ustawienia →
Konto), żeby klient zauważył zmianę, której nie zlecił.

**Do podłączenia przed uruchomieniem produkcyjnym:** ustaw `NEXUS_PORTAL_MAIL_NADAWCA=smtp`,
skonfiguruj konto pocztowe i podaj adres nadawcy w `NEXUS_PORTAL_MAIL_FROM` (pusty = adres konta,
którym idzie wysyłka). Bez tego rejestracja, potwierdzenie adresu i odzyskiwanie hasła działają, ale
użytkownik nie otrzyma odsyłacza — jeżeli konto SMTP jest niedostępne, wysyłka wraca do dziennika,
a w dzienniku pojawia się ostrzeżenie.

### Konto systemowe na własnym serwerze poczty

Na serwerze z własną pocztą (Stalwart, `mail.danaco-nexus.pl`) wiadomości portalu wychodzą z konta
`noreply@danaco-nexus.pl`, a nie ze skrzynki właściciela:

```
NEXUS_PORTAL_MAIL_NADAWCA=smtp
NEXUS_PORTAL_MAIL_KONTO=noreply@danaco-nexus.pl
NEXUS_PORTAL_MAIL_FROM=noreply@danaco-nexus.pl
NEXUS_PORTAL_MAIL_KONTO_PLIK=<katalog konfiguracji>/poczta-systemowa.json
```

- Plik konta (prawa 600, konto usługi) ma format pliku `NEXUS_POCZTA_CONFIG_FILE` — jedno konto albo
  lista `{"default": …, "accounts": […]}`:
  `{"login": "noreply@danaco-nexus.pl", "password": "…", "imap_host": "mail.danaco-nexus.pl",
  "smtp_host": "mail.danaco-nexus.pl", "smtp_port": 465, "smtp_security": "ssl"}`.
  Pusty `NEXUS_PORTAL_MAIL_KONTO_PLIK` oznacza `poczta-systemowa.json` obok pliku skrzynek administratora.
- Serwer podaje się nazwą `mail.danaco-nexus.pl`, nie `127.0.0.1`: `nexus.mail` sprawdza nazwę
  w certyfikacie i łączy się wyłącznie z adresami publicznymi (`sprawdz_serwer`).
- Konto systemowe jest osobno od skrzynek modułu Poczta — właściciel go tam nie widzi, a jego
  skrzynka domyślna się nie zmienia. Bez pliku konta poczta systemowa trafia do dziennika (z ostrzeżeniem),
  a nie do skrzynki właściciela.
- Kopertę wyznacza adres konta, nagłówek From — `NEXUS_PORTAL_MAIL_FROM`. Oba w tej samej domenie,
  inaczej DMARC odbiorcy nie przepuści wiadomości; `nexus-cli.sh doctor` zgłasza taki rozjazd.
- Bez `NEXUS_PORTAL_MAIL_KONTO` zachowanie jest takie jak dotąd (stary serwer bez własnej poczty).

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
| `/portal/cennik` | Cennik i najczęstsze pytania |
| `/portal/dokumentacja`, `/portal/dokumentacja/<slug>` | Dokumentacja ze spisem treści |
| `/portal/blog`, `/portal/blog/<slug>` | Blog: lista i wpis |
| `/portal/wiedza`, `/portal/wiedza/<slug>` | Centrum wiedzy |
| `/portal/s/<slug>` | Strona statyczna z bazy treści |
| `/portal/szukaj?q=` | Wyszukiwanie |
| `/portal/konto` | Konto: logowanie, rejestracja, odzyskiwanie i zmiana hasła, profil, wylogowanie, usunięcie konta |
| `/portal/panel` | Panel klienta (subskrypcja, dane konta) |
| `/portal/admin` | Panel administratora (redagowanie treści) |

Trasowanie portalu jest wewnętrzne (`frontend/src/portal/trasy.ts`). W trasowaniu aplikacji
(`frontend/src/shell/route.ts`) dopisana jest jedna trasa `portal`, a `frontend/src/App.tsx` podpina
ekran przez `React.lazy`. Każda strona portalu jest osobnym pakietem ładowanym na żądanie.

## Pozycjonowanie i wydajność

- `frontend/src/portal/seo.ts` ustawia na każdej stronie tytuł, opis, Open Graph, adres kanoniczny,
  `robots: noindex` tam, gdzie treść nie należy do indeksu (konto, panele, wyszukiwarka) oraz dane
  strukturalne schema.org: `Organization` i `WebSite` na stronie głównej, `BlogPosting`, `Article`
  i `TechArticle` w pozycjach treści, `BreadcrumbList` w ścieżce nawigacji, `FAQPage` w cenniku.
- Redaktor może nadpisać tytuł, opis, obraz i adres kanoniczny w metadanych SEO pozycji. Adresy są
  sprawdzane: dozwolona jest ścieżka tej witryny albo pełny adres `http(s)`.
- Strony ładują się przez `React.lazy`. Listy i artykuły mają zastępniki o wysokości docelowej
  treści, więc pobranie danych nie przesuwa układu.
- Kanały i mapa witryny są serwowane z nagłówkiem `Cache-Control: public, max-age=300`.
- `robots.txt` zamyka `/api/`, ale otwiera trzy źródła treści stron (`kanaly.OTWARTE_API`:
  `/api/portal/tresci`, `/api/portal/znaczniki`, `/api/platnosci/cennik`) — renderer wyszukiwarki
  respektuje `robots.txt` także przy pobieraniu danych skryptem, więc bez nich artykuły renderowały
  się jako „nie znaleziono” z „noindex”, a cennik bez kwot (audyt SEO, 28.09.2026). Odpowiedzi
  `/api/*` mają `X-Robots-Tag: noindex`. Strony artykułów deklarują „noindex” wyłącznie po 404
  z serwera (`useZasob().brak`), nie w trakcie ładowania ani po błędzie sieci.
- `/wyprobuj` jest poza mapą witryny i ma „noindex” (otwarcie adresu zakłada konto próbne), ale nie
  jest zamknięty w `robots.txt` — robot ma odczytać regułę.
- Host samej aplikacji (`app.…`, `test-app.…` po rozdziale witryny) dostaje `X-Robots-Tag: noindex`
  na każdej odpowiedzi i `robots.txt` bez `Sitemap`; adresy kanoniczne na każdym hoście domeny
  wskazują `https://danaco-nexus.pl` (`frontend/src/adresPubliczny.ts`). Przed etapem 3 rozdziału
  ustaw w konfiguracji `NEXUS_PORTAL_PUBLIC_URL=https://danaco-nexus.pl`, bo bez niej mapa witryny
  i odsyłacze w wiadomościach wezmą adres z `NEXUS_PUBLIC_URL` (host aplikacji).

## Dostępność (WCAG 2.2 AA)

- Odsyłacz „Przejdź do treści” na początku strony, jeden nagłówek `h1` na stronę, nagłówki sekcji
  w kolejności, obszary `header`, `nav`, `main`, `footer` z etykietami.
- Po zmianie trasy uwaga przenosi się na nagłówek strony, a widok wraca na górę.
- Każde pole formularza ma etykietę `label` powiązaną identyfikatorem, komunikat błędu wskazany
  przez `aria-describedby` i `aria-invalid`; komunikaty błędów mają rolę `alert`, potwierdzenia `status`.
- Bieżąca pozycja nawigacji i okruszków jest oznaczona `aria-current`, przyciski filtrów mają
  `aria-pressed`, menu na telefonie `aria-expanded` i `aria-controls`.
- Barwy pochodzą wyłącznie z ról semantycznych arkusza aplikacji (`frontend/src/styles.css`),
  które spełniają progi kontrastu w obu motywach. Widoczny pierścień fokusu na wszystkich kontrolkach.

## Konfiguracja wdrożenia

Zmienne środowiskowe (sekcja „moduł portal” w `.env.example`):

| Zmienna | Domyślnie | Opis |
|---|---|---|
| `NEXUS_PORTAL_PUBLIC_URL` | `NEXUS_PUBLIC_URL` albo `https://danaco-nexus.pl` | Adres bazowy w mapie witryny, kanale Atom i wiadomościach |
| `NEXUS_PORTAL_MAIL_NADAWCA` | `dziennik` | `dziennik` albo `smtp` |
| `NEXUS_PORTAL_MAIL_FROM` | pusty | Adres nadawcy; pusty = adres konta, którym idzie wysyłka |
| `NEXUS_PORTAL_MAIL_KONTO` | pusty | Konto systemowe (np. `noreply@danaco-nexus.pl`); pusty = domyślna skrzynka administratora |
| `NEXUS_PORTAL_MAIL_KONTO_PLIK` | `poczta-systemowa.json` obok `NEXUS_POCZTA_CONFIG_FILE` | Plik konta systemowego (600) |
| `NEXUS_PORTAL_MAIL_REPLY_TO` | `Pomoc Danaco Nexus <support@danaco-nexus.pl>` | Reply-To wiadomości i adres pomocy w ich treści; pusty = bez nagłówka |
| `NEXUS_PORTAL_FIRMA_NAZWA` | `Danaco Holding Group Sp. z o.o.` | Firma w stopce i w zdaniu o umowie |
| `NEXUS_PORTAL_FIRMA_ADRES` | pusty | Siedziba i adres spółki w stopce; pusty = bez adresu (`doctor` ostrzega) |
| `NEXUS_PORTAL_FIRMA_REJESTR` | pusty | Sąd rejestrowy, KRS, NIP, kapitał zakładowy; pusty = wiersz pominięty (`doctor` ostrzega) |

Wartości w konfiguracji produkcji i przedsionka mają być takie same jak dane sprzedawcy w interfejsie
(`frontend/src/portal/sprzedawca.ts`: stopki strony produktu i portalu, strona kontaktu) i w dokumentach
prawnych (`ADMINISTRATOR` w `frontend/src/portal/tresc-prawna.ts`).
| `NEXUS_PORTAL_RESET_TTL_MINUTES` | `30` | Czas życia tokenu odzyskiwania (5–240) |
| `NEXUS_PORTAL_SESSION_DAYS` | `14` | Czas życia sesji klienta (1–90) |
| `NEXUS_PORTAL_REJESTRACJA` | `wlaczona` | `wlaczona` albo `wylaczona` |
| `NEXUS_PORTAL_POCZTA_AKTYWACYJNA` | pusty (wyłączony) | `1` — wiadomości aktywacyjne: pierwszy krok w powitaniu, przypomnienia `pierwsze-zadanie` po 24 i 72 h (pętla procesu roboczego, tylko przy `NEXUS_PETLE_PRODUKCYJNE=1`), bilans zadań w `okres-probny-konczy-sie` (sekcja „Wysyłka poczty”). Włączać po akceptacji treści przez właściciela i opinii radcy o charakterze przypomnień |
| `NEXUS_PORTAL_ZGODA_REGULAMINU` | pusty (wyłączony) | `1` — rejestracja wymaga zaznaczenia akceptacji regulaminu i zapisuje ją w rejestrze zgód (`portal_zgody`). Włączać dopiero po akceptacji brzmienia (`dokumentacja/zgodnosc/PROJEKT-1.4.md`) i **po wydaniu interfejsu z polem** — okno aplikacji z pamięci podręcznej ze starym formularzem dostałoby odmowę 422 |
| `NEXUS_PORTAL_LOGIN_PROBY_15MIN` | `8` | Limit nieudanych logowań i rejestracji z jednego IP |
| `NEXUS_PORTAL_RESET_PROBY_15MIN` | `5` | Limit prób odzyskiwania hasła i potwierdzania adresu z jednego IP |
| `NEXUS_PORTAL_KONTAKT_PROBY_15MIN` | `5` | Limit zgłoszeń z formularza kontaktowego z jednego IP |

Kroki wdrożeniowe:

1. Ustaw `NEXUS_PORTAL_PUBLIC_URL` na rzeczywisty adres witryny — bez niego mapa witryny i kanał
   Atom wskazują adres domyślny.
2. Podłącz wysyłkę poczty (sekcja „Wysyłka poczty”).
3. Zaloguj się kontem administratora aplikacji i wejdź na `/portal/admin`. Załóż strony
   dokumentacji (`position` ustala kolejność w spisie) i pierwsze wpisy bloga, a następnie je opublikuj.
4. Zgłoś `https://<adres>/sitemap.xml` w narzędziach dla webmasterów. Mapa obejmuje strony stałe
   i opublikowane treści bez znacznika `noindex`.
5. Jeżeli portal ma być zamknięty dla nowych klientów, ustaw `NEXUS_PORTAL_REJESTRACJA=wylaczona`.

## Testy

- `backend/tests/test_portal.py` — przetwarzanie treści, ochrona punktów edycyjnych (sesja i CSRF),
  publikacja, unikalność adresów, wyszukiwanie, kanały SEO, konta, odzyskiwanie hasła, limity tempa,
  wygaszanie sesji po bezczynności, treść komunikatów błędów, usunięcie konta, kasowanie ciasteczka
  po zmianie hasła, odrzucenie hasła powtarzającego obecne, potwierdzenie adresu poczty (odsyłacz po
  rejestracji, token jednorazowy, token przeterminowany, konto działające bez skonfigurowanej
  wysyłki, limit ponownej wysyłki), pominięcie nagłówka przekierowania w żądaniu z sieci prywatnej,
  wysyłka poczty poza pętlą zdarzeń oraz awaryjny zapis wiadomości w dzienniku.
- `frontend/src/portal/portal.test.tsx` — trasowanie portalu i aplikacji, metadane head, dane
  strukturalne, dostępność pól formularza i okruszków.
- `frontend/src/portal/strony/konto.test.tsx` — ścieżki strony konta: walidacja hasła przed
  wysłaniem, ustawienie hasła z odsyłacza, zmiana hasła (także komunikat serwera przy złym haśle),
  dwustopniowe usunięcie konta ze słowem potwierdzenia, wylogowanie, stan po zakończeniu sesji,
  zdjęcie zużytego tokenu z adresu po zmianie hasła i po usunięciu konta oraz potwierdzenie adresu
  e-mail. Plik leży obok `Konto.tsx`, który sprawdza.

## Strona konta

`frontend/src/portal/strony/Konto.tsx` obsługuje cztery stany: gościa (logowanie, rejestracja,
odzyskiwanie hasła w jednej karcie), ustawienie hasła z tokenu (`/portal/konto?token=…`),
potwierdzenie adresu z tokenu (`/portal/konto?potwierdzenie=…`) i konto zalogowane (dane konta,
zmiana hasła, wylogowanie, usunięcie konta).

Widok gościa otwiera się od razu z `?widok=rejestracja` albo `?widok=odzyskiwanie`. Wezwania zakupu
(cennik portalu, karty planów strony produktu) prowadzą przez `/zaloguj?widok=rejestracja` z `next`
(adres powrotu, `/m/platnosci?plan=…`) i `z` (znacznik wezwania): gościa i konto próbne aplikacja
przenosi na tę stronę z tymi samymi parametrami, zalogowanego klienta — od razu pod `next`.
Odsyłacz „Załóż konto” na ekranie logowania podaje jako `next` adres, z którego klient przyszedł.
Drogi buduje `frontend/src/rejestracja.ts`. Po rejestracji z `next` klient wraca pod ten adres bez
drugiego logowania, bez `next` widzi kartę „Konto gotowe” z pierwszym zadaniem i wyborem planu.
Zalogowany klient, który trafi tu z `next`, przechodzi od razu dalej.

Potwierdzenie adresu ma pierwszeństwo przed pozostałymi stanami i nie wymaga niczego od klienta:
token idzie na serwer od razu po otwarciu odsyłacza, a klient widzi wynik i przycisk „Przejdź do
konta”, który wraca na `/portal/konto` bez parametru. Zalogowane konto z niepotwierdzonym adresem
dostaje nad kartami pasek „Adres e-mail bez potwierdzenia” z przyciskiem „Wyślij odsyłacz ponownie”;
pasek nie blokuje żadnej kontrolki, bo konto działa niezależnie od potwierdzenia.

Po zmianie hasła i po usunięciu konta serwer kończy wszystkie sesje, więc widok nie odświeża profilu
w tle — zastępuje karty konta jednym potwierdzeniem i przyciskiem następnego kroku („Zaloguj się
ponownie”, „Wróć na stronę konta”). Inaczej komunikat zniknąłby razem z odmontowanym widokiem, a obok
zostałyby czynne przyciski konta, które już nie działa. Usunięcie konta jest dwustopniowe: przycisk
odsłania formularz, a formularz wymaga hasła i wpisania słowa `USUWAM` (to samo słowo sprawdza serwer).

Odsyłacz odzyskiwania otwarty w przeglądarce z trwającą sesją nie znika bez śladu: strona pokazuje
komunikat, że hasło zmienia się w karcie „Zmiana hasła”, a token zostaje ważny do czasu użycia albo
wygaśnięcia. Komunikat stoi wewnątrz widoku konta, więc znika razem z kartami, gdy sesja się kończy —
nie zostaje obok potwierdzenia zmiany hasła ze sprzeczną instrukcją.

Przycisk następnego kroku wraca na `/portal/konto` **bez** parametru `token`. Zmiana hasła kasuje
wszystkie tokeny odzyskiwania konta, więc token z adresu jest już martwy; gdyby został, strona
otworzyłaby formularz „Ustaw nowe hasło”, a zapis skończyłby się komunikatem „Odsyłacz wygasł albo
został już użyty”.

## Adres klienta w licznikach tempa — zrobione

Rozdział opisywał wcześniej patch do wykonania w `backend/nexus/api/auth.py`, bo `client_ip`
czytał `X-Forwarded-For` samodzielnie i brał **pierwszy** wpis. Zmiana jest wykonana, i to
szerzej niż w szkicu: nagłówek liczy się wyłącznie w żądaniu z pętli zwrotnej (czyli od
własnego proxy), a brany jest jego **ostatni** wpis — ten dopisuje Caddy z adresu, który sam
zobaczył. Wpisy wcześniejsze przysyła klient, więc nie mają wpływu na klucz licznika.

Kod: `auth.py` — `SIECI_PROXY`, `_proxy_zaufane`, `client_ip`. Dotyczy to wszystkich liczników
opartych o adres: logowania administratora, limitu kont próbnych i tempa piaskownicy.

Testy: `backend/tests/test_bezpieczenstwo.py` —
`test_naglowek_przekazania_nie_omija_licznika_logowan` i bliźniaczy test dla kont próbnych;
oba przechodzą. Warunek wdrożeniowy bez zmian: usługa startuje z
`--proxy-headers --forwarded-allow-ips 127.0.0.1`, a API nie jest wystawione innym portem.

## Sprawy otwarte

- Ograniczenie tempa jest lokalne dla procesu roboczego (pamięć instancji `LoginThrottle`). Przy
  wielu procesach limit mnoży się przez ich liczbę, a restart zeruje liczniki. Wspólny licznik
  wymaga magazynu poza procesem (Redis jest już w zależnościach aplikacji) i należy do dziedziny
  bezpieczeństwa powierzchni publicznej.
- ~~Logowanie administratora da się obejść nagłówkiem `X-Forwarded-For`~~ — zrobione:
  `client_ip` ufa nagłówkowi tylko od własnego proxy i bierze ostatni wpis (rozdział „Adres
  klienta w licznikach tempa”). Pilnuje tego test w `test_bezpieczenstwo.py`.
- Rejestracja odpowiada `422` z informacją, że adres jest zajęty — to celowy kompromis na rzecz
  czytelności (odzyskiwanie hasła, które jest ścieżką atakującego, adresu nie zdradza).
- Strona konta czyta parametr `potwierdzenie` wprost z adresu (`window.location.search`), bo
  `frontend/src/portal/trasy.ts` należy do dziedziny nawigacji i przekazuje stronie jeden parametr.
  Gdy ten plik będzie zmieniany, parametr wypada przenieść do `parsujTrase`.
- Wyszukiwanie działa na `LIKE` **od początku wyrazu** (od 21.09.2026 — wcześniej trafiało
  w środek, więc „or” pasowało do „który”). Dopasowanie jest po rdzeniu, nie po formie:
  „moduły” nie znajdzie tekstu, w którym stoi tylko „modułów”. Przy większej bibliotece
  treści warto dodać indeks pełnotekstowy PostgreSQL.
- **Poczta portalu nie dochodzi do klienta.** `NEXUS_PORTAL_MAIL_NADAWCA` nie jest ustawione,
  więc obowiązuje nadawca „dziennik”: potwierdzenie adresu i odsyłacz do nowego hasła są
  tylko zapisywane w dzienniku aplikacji. Konto działa bez potwierdzenia (logowanie sprawdza
  wyłącznie hasło), więc boli to w jednym miejscu — **odzyskaniu hasła**. Włączenie wysyłki:
  `deploy/zapisz-poczte.sh` (poświadczenia skrzynki), potem `NEXUS_PORTAL_MAIL_NADAWCA=smtp`.
  Stan sprawdza kontrola „poczta portalu” w `deploy/nexus-cli.sh doctor`.
- Plan subskrypcji (`portal_users.plan`) jest opisowy — nie ma rozliczeń ani zmiany planu z panelu.
- Wiadomości z formularza kontaktowego są tylko odczytywane w panelu; nie ma oznaczania jako
  załatwione ani powiadomienia pocztą.

## Pierwsze materiały

Materiały mieszkają w trzech katalogach repozytorium: `dokumentacja/portal/tresci-startowe`
(dokumentacja), `dokumentacja/portal/tresci-wiedza` (centrum wiedzy) i `dokumentacja/portal/tresci-blog`
(blog). Treść docelowo mieszka w bazie — adres, zajawkę i indeks wyszukiwania tworzy
dopiero zapis — a pliki są jej wersją źródłową, którą widać w historii zmian. Wczytuje
je polecenie:

```
deploy/nexus-cli.sh materialy-portalu --katalog dokumentacja/portal/tresci-startowe
```

Domyślnie powstają szkice; publikacja zostaje osobną decyzją (`--opublikuj` albo panel
administratora). Powtórne wczytanie nadpisuje pozycję o tym samym adresie, więc poprawiony
plik wystarczy podać ponownie. Pozycja, której treść się nie zmieniła, zostaje „bez zmian”
i zachowuje datę zmiany — `lastmod` w mapie witryny mówi o zmianie treści, nie o imporcie.

Plik może zaczynać się blokiem metadanych (`backend/nexus/portal/materialy.py`,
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
karcie, zewnętrzne — w nowej (`components/Markdown.tsx`). Wytyczne redakcyjne: plan wdrożenia
SEO, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/audyt/03-seo/02-tresc-i-on-page.md`, rozdz. 4.7.

Z `--synchronizuj` katalog jest jedynym źródłem prawdy dla swojego rodzaju: pozycje,
których nie ma wśród plików, znikają z portalu. Bez tej opcji wycofany materiał zostaje
w bazie, choć w repozytorium już go nie ma.

## Szerokość na telefonie

`frontend/scripts/szerokosci.mjs` przechodzi publiczne trasy w oknie 390 px i wskazuje
strony, które da się przewinąć w bok, wraz z elementem, który je rozpycha:

```
node frontend/scripts/szerokosci.mjs http://127.0.0.1:8992
```

Kod wyjścia 1 oznacza, że któraś trasa się przelewa. Pomiar wymaga wystawionego
`frontend/dist` (dowolny serwer plików) i przeglądarki z `playwright` — dlatego nie
wchodzi do bramki wydania, a uruchamia się po zmianach w układzie stron.
