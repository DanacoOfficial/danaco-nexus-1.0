# Wdrożenie Nexus Home

## Cel

Instalacja etapów Nexus Home (przedsionek i produkcja) na serwerze ns341156 i wydania wspólnymi
skryptami repozytorium głównego (`repozytorium/wydania`, konfiguracja `wydania/nexus-home.conf`).
Produkcja jest publiczna pod `https://danaco-nexus.pl`, przedsionek pod `https://test.danaco-nexus.pl`;
zaplecze nasłuchuje na pętli zwrotnej za bramą Caddy.

## Kto korzysta

Koordynator wdrożenia (konto `admin`, kroki administracyjne przez `sudo`), wspólne skrypty wydań
(haki z `wydania/aplikacja.sh`) i jednostki systemd etapów.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `wydania/aplikacja.sh` | haki wydań: bramka (zaplecze, skrypty, strona), skład wersji z `.venv`, kontrole etapu, schemat przed przełączeniem produkcji, test dymny | człowiek | tak |
| `zainstaluj-etap.sh` | instalacja etapu: katalogi, `nexus-home.env`, `sekrety.env`, rola i baza PostgreSQL, schemat | człowiek | tak |
| `nexus-home-cli.sh` | `nexus-home-cli` wersji z konfiguracją etapu, na koncie usług (schemat, klucze OIDC, konta, klucze aplikacji, administracja kontami, kontrole) | człowiek | tak |
| `postgres/rola-i-baza.sql` | rola aplikacji i baza etapu (idempotentne; woła je `zainstaluj-etap.sh`) | człowiek | tak |
| `dokumenty/` | treść dokumentów platformy (`tresc.json`) i generator stron `strona/regulamin.html`, `prywatnosc.html`, `cookies.html`, `kontakt.html` (opis: `dokumenty/README.md`) | człowiek | tak |
| `stripe-zaloz-produkty.py` | produkty i ceny planów w Stripe (opis: `dokumentacja/platnosci/README.md`) | człowiek | tak |

## Układ na serwerze

| Co | Produkcja | Przedsionek |
|---|---|---|
| jednostka systemd | `danaco-nexus-home.service` | `danaco-nexus-home-przedsionek.service` |
| zaplecze | `127.0.0.1:8920`, 2 procesy uvicorn | `127.0.0.1:8921`, 2 procesy uvicorn |
| wersja (kod, `.venv`, strona) | `environments/production/nexus-home/app` → `releases/nexus-home/<znacznik>` | `environments/staging/nexus-home/app` → `releases/nexus-home/<znacznik>` |
| konfiguracja i sekrety (0700) | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/production/` | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/staging/` |
| klucze OIDC | `environments/production/nexus-home/config/oidc-klucze/` | `environments/staging/nexus-home/config/oidc-klucze/` |
| dane (0750, jedyny zapis usługi) | `environments/production/nexus-home/data/` (dzienniki: `data/logs/`) | `environments/staging/nexus-home/data/` |
| baza i rola | `nexus_home`, `nexus_home_app` | `nexus_home_przedsionek`, `nexus_home_test_app` |
| wystawca OIDC | `https://danaco-nexus.pl` | `https://test.danaco-nexus.pl` |

Ścieżki projektu względem `/danaco-nexus/danaco-projects/danaco-nexus-1.0`; korzeń sekretów można zmienić
zmienną `NEXUS_HOME_KORZEN_SEKRETOW`. Konto usług obu etapów: `danaco-nexus`. Ścieżki konfiguracji
rozstrzygają `nexus-home-cli.sh` i `config.py`. W przykładach poleceń niżej `$N` to katalog projektu,
`$CLI` to `$N/environments/<etap>/nexus-home/app/deploy/nexus-home-cli.sh`, a konfiguracja etapu leży w
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/<etap>/` (tabela układu wyżej).
Szablony jednostek: `repozytorium/platforma/jednostki/szablony/danaco-nexus-home*.service.szablon`,
szablony kontroli cyklicznej Home (`danaco-nexus-home-kontrola.*.szablon`) leżą w tym samym katalogu platformy,
wartości: `platforma/kontrole/wartosci-ns341156.env` (`NEXUS_HOME_*`). Dzienniki wydań:
`/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/nexus-home/{budowa,przedsionek,produkcja}`.

W katalogu konfiguracji etapu:

| Plik | Prawa | Treść |
|---|---|---|
| `nexus-home.env` | 0640 | zmienne bez sekretów (niżej); `zainstaluj-etap.sh` dopisuje brakujące, istniejących nie zmienia |
| `sekrety.env` | 0600 | sekrety w postaci zmiennych (na start pusty) |
| `sekrety/` | 0700 | pliki sekretów 0600, np. klucz Stripe i sekret webhooka |
| `oidc-klucze/` | 0700 | klucze podpisu OIDC (`<kid>.pem`, 0600); usługa czyta je tylko do odczytu |
| `dym-konto.env` | 0600 | konto testowe testu dymnego: `NEXUS_DYM_LOGIN=<adres e-mail>`, `NEXUS_DYM_HASLO=…` |

Pliki `*.env` czytają systemd (`EnvironmentFile=`) i powłoka (`nexus-home-cli.sh`): wartość ze znakami
specjalnymi stoi w apostrofach, np. `NEXUS_HOME_KLUCZE_APLIKACJI='{"nexus": "<skrót>"}'` — w cudzysłowach
systemd zdjąłby cudzysłowy z JSON-a.

| Zmienna `nexus-home.env` | Wartość po instalacji |
|---|---|
| `NEXUS_HOME_DATABASE_URL` | `'postgresql+asyncpg://<rola>@/<baza>?host=…/nexus/produkcja/dane/run&port=5433'` |
| `NEXUS_HOME_DATA_DIR` | `<etap>/dane` |
| `NEXUS_HOME_PUBLIC_URL`, `NEXUS_HOME_OIDC_WYSTAWCA` | adres etapu z tabeli wyżej |
| `NEXUS_HOME_COOKIE_SECURE` | `true` |
| `NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK`, `…_WEBHOOK_SEKRET_PLIK` | po instalacji puste (sprzedaż wyłączona); koordynator wpisuje ścieżki plików w `sekrety/`, gdy sprzedaż ma ruszyć |
| `NEXUS_HOME_SYNC_URL` | serwer Sync Nexus One etapu: `http://127.0.0.1:8991` (produkcja), `http://127.0.0.1:8981` (przedsionek); pusty — wysyłka usunięć wyłączona |
| `NEXUS_HOME_SYNC_SEKRET_PLIK` | `<etap>/konfiguracja/sekrety/nexus-one-sync-sekret` (sekret współdzielony z serwerem Sync) |
| `NEXUS_HOME_NEXUS_URL` | API Nexusa etapu dla rodzin i organizacji w panelu konta: `http://127.0.0.1:8930` (produkcja), `http://127.0.0.1:8950` (przedsionek); pusty — sekcje „Rodzina” i „Organizacja” wyłączone |
| `NEXUS_HOME_NEXUS_SEKRET_PLIK` | `<etap>/konfiguracja/sekrety/nexus-sekret-wewnetrzny` (te same bajty co `home-sekret-wewnetrzny` Nexusa, `NEXUS_HOME_SEKRET_WEWNETRZNY_FILE`; jedna linia znaków URL-safe, co najmniej 32; umowa `umowy/rodzina-firma`) |
| `NEXUS_HOME_POCZTA_PLIK` | `<etap>/konfiguracja/sekrety/poczta-systemowa.json` — konto SMTP poczty systemowej (sekcja „Poczta systemowa”) |

Pozostałe zmienne (`NEXUS_HOME_KLUCZE_APLIKACJI`, `NEXUS_HOME_PLATNOSCI_CENY` i inne
z `dokumentacja/platnosci/README.md`, `NEXUS_HOME_SYNC_ODSTEP_S` — co ile sekund proces sprawdza kolejkę
usunięć Sync, domyślnie 60) dopisuje koordynator, gdy są potrzebne. Zmienne bezpieczeństwa kont (`NEXUS_HOME_MFA_*`, `NEXUS_HOME_WEBAUTHN_*`, `NEXUS_HOME_TURNSTILE_*`,
`NEXUS_HOME_SSO_*`, `NEXUS_HOME_OIDC_WYLOGOWANIE_ZAPLECZA`) opisuje `dokumentacja/runbook.md`, rozdz. 12.
`NEXUS_HOME_POWROT_DOZWOLONE`
to początki adresów aplikacji, do których logowanie i zakładanie konta wracają z parametru `next`,
np. `'["https://app.danaco-nexus.pl"]'`; bez niej wolno wracać tylko na ścieżki tej witryny.
`NEXUS_HOME_APLIKACJE_WEJSCIA` to adresy wejścia do wydanych aplikacji, np.
`'{"nexus-mail": "https://poczta.danaco-nexus.pl"}'`: panel konta pokazuje „Otwórz” tylko aplikacjom z wpisem
(dla Nexusa wystarcza `NEXUS_HOME_ADRESY_APLIKACJI`), pozostałe są „W przygotowaniu”; wpis dopisuje koordynator
razem z wydaniem aplikacji i przeładowaniem etapu.

## Konta: administracja i kontrole cykliczne

Polecenia przez `deploy/nexus-home-cli.sh <etap> …` (konto usług, `sudo`):

| Polecenie | Działanie |
|---|---|
| `konto pokaz ADRES` | stan konta: identyfikator, aktywność, plan i stan subskrypcji, powiązania ze Stripe, saldo kredytów, sesje i aplikacje, ostatnie czynności administratora |
| `konto blokuj ADRES [--powod …]` | blokada: kończy sesje przeglądarki i logowania aplikacji (refresh tokeny), od razu odrzuca dostęp w `/api/dostep/*` |
| `konto odblokuj ADRES [--powod …]` | zdejmuje blokadę |
| `konto plan ADRES [--cofnij]` | nadaje plan `bez_limitu` (kredyty raz) albo przywraca plan bezpłatny; konto z subskrypcją Stripe jest odrzucane |
| `kontrola` | trzy kontrole po kolei (`platnosci kontrola`, `usuwanie-sync kontrola`, `poczta kontrola`); kod 1, gdy którakolwiek zgłasza problem |

Każda czynność na koncie zostawia wpis w tabeli `administracja_czynnosci` (konto systemowe z `SUDO_USER`,
powód, szczegóły), który przeżywa usunięcie konta. Szablony usługi i timera `nexus-home-cli kontrola`
(co godzinę, `OnFailure=danaco-powiadom@`) leżą w repozytorium głównym, w `platforma/jednostki/szablony/`;
instalacja (`renderuj.py`, `instaluj.sh`) i włączenie timera należą do platformy.

## Poczta systemowa

Wiadomości kont i płatności — potwierdzenie adresu, odzyskiwanie hasła, powiadomienie o zmianie hasła,
zmiana adresu e-mail (odsyłacz na nowy adres, powiadomienia na dotychczasowy), potwierdzenie usunięcia konta,
plan aktywny, zapowiedź odnowienia, płatność przyjęta, płatność nieudana, rezygnacja przyjęta, koniec planu,
dostęp kończy się, wyczerpany dostęp oraz wiadomość z formularza kontaktowego do pomocy (wiadomości „plan wznowiony”
i „nowe logowanie” są przygotowane i wychodzą tylko przy `NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE=true`) — wychodzą z konta `noreply@danaco-nexus.pl` przez SMTP serwera
poczty (te same ustawienia co poczta portalu Nexusa). Kod: `backend/nexus_home/poczta/`; szablony wspólnego
układu: `szablony/_uklad.html`, `_makra.html`, `_makra.txt`, a lista wiadomości i ich zmiennych:
`szablony/wiadomosci.json`.

- Żądanie zapisuje wiadomość w tabeli `poczta_kolejka` w transakcji zdarzenia; każdy proces uvicorn wysyła
  ją co `NEXUS_HOME_POCZTA_ODSTEP_S` (domyślnie 15 s), a proces, który przyjął żądanie, od razu. Nieudana
  próba wraca po 1, 2, 5, 15, 30, 60, 120 minutach; po 8 próbach wiadomość dostaje stan błędu, a dziennik
  wpis. Wiadomość po terminie ważności (odsyłacz odzyskiwania: `NEXUS_HOME_ODZYSKIWANIE_MINUTY`, domyślnie
  60; potwierdzenie adresu: 24 h; powiadomienia: 3 doby) nie wychodzi. Zmienne z odsyłaczem znikają z wiersza
  po wysyłce, wiersze — po 30 dniach.
- Plik konta proces czyta przy każdej wysyłce: nowe hasło działa bez restartu. Bez pliku wiadomości czekają
  do terminu ważności, a dziennik dostaje ostrzeżenie.
- Odsyłacze prowadzą na `NEXUS_HOME_PUBLIC_URL` etapu: `/nowe-haslo#token=…`, `/potwierdz-adres#token=…`.

| Zmienna `nexus-home.env` | Wartość |
|---|---|
| `NEXUS_HOME_POCZTA_PLIK` | plik konta SMTP (0600, konto usług), domyślnie `<etap>/konfiguracja/sekrety/poczta-systemowa.json` |
| `NEXUS_HOME_POCZTA_NADAWCA` | pole From; puste — adres konta z nazwą „Danaco Nexus” |
| `NEXUS_HOME_POCZTA_ODPOWIEDZ_DO` | Reply-To, domyślnie `Pomoc Danaco Nexus <support@danaco-nexus.pl>` |
| `NEXUS_HOME_POCZTA_ADRES_WITRYNY` | obrazy wiadomości (`/marka/e-mail/v1`), domyślnie `https://danaco-nexus.pl` |
| `NEXUS_HOME_POCZTA_ADRES_DOKUMENTOW` | regulamin i polityka prywatności (strony Nexus Home), domyślnie `https://danaco-nexus.pl` |
| `NEXUS_HOME_POCZTA_FIRMA_NAZWA`, `…_FIRMA_ADRES`, `…_FIRMA_REJESTR` | stopka; domyślnie `Danaco Holding Group Sp. z o.o.`, adres i rejestr puste |
| `NEXUS_HOME_POCZTA_ODSTEP_S`, `NEXUS_HOME_POCZTA_CZAS_POLACZENIA_S` | co ile sekund proces sprawdza kolejkę (15) i limit czasu SMTP (20) |
| `NEXUS_HOME_ODZYSKIWANIE_MINUTY` | ważność odsyłacza odzyskiwania hasła, 5–1440 (60) |
| `NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE` | `true` włącza wiadomości „plan wznowiony” i „nowe logowanie” (domyślnie `false`, do decyzji właściciela); włączone zapisuje odciski urządzeń kont (`portal_znane_urzadzenia`). Wiadomości o blokadzie i odblokowaniu konta wychodzą zawsze (ADR-0014) |
| `NEXUS_HOME_POCZTA_DOMENA_KONT` | `nexus.mail.pl` na produkcji i przedsionku: rejestracja zakłada konto `<nazwa>@nexus.mail.pl` ze skrzynką w Nexus Mail (ADR-0010); pusta — rejestracja dowolnym adresem e-mail |
| `NEXUS_HOME_MAIL_URL`, `NEXUS_HOME_MAIL_SEKRET_PLIK` | płaszczyzna sterowania Nexus Mail (pętla zwrotna) i plik klucza usługi Home (`sekrety/nexus-mail-sekret-usluga`, 0600): zakładanie skrzynki, dostępność adresu i zdarzenia konta; bez nich rejestracja z domeną kont odpowiada 503 |
| `NEXUS_HOME_ZACHOWANIE_DANYCH_DNI`, `NEXUS_HOME_ZDARZENIA_ODSTEP_S` | dni zachowania danych po braku opłaty (30) i odstęp wysyłki zdarzeń konta do aplikacji w sekundach (60); osobne sekrety odbioru zdarzeń w aplikacjach (nagłówek `X-Nexus-Sekret`): pliki `NEXUS_HOME_ZDARZENIA_NEXUS_SEKRET_PLIK`, `…_ZDARZENIA_SYNC_SEKRET_PLIK`, `…_ZDARZENIA_MAIL_SEKRET_PLIK` (domyślnie `sekrety/zdarzenia-{nexus,sync,mail}`, 0600; inne niż sekrety pozostałych tras) |

Plik konta ma format `poczta-systemowa.json` Nexusa: `{"login": "noreply@danaco-nexus.pl", "password": "…",
"smtp_host": "mail.danaco-nexus.pl", "smtp_port": 465, "smtp_security": "ssl"}` (`ssl` albo `starttls`;
także lista `{"default": …, "accounts": […]}`). Certyfikat serwera jest sprawdzany, więc host podaje się nazwą
z certyfikatu. Włączenie na etapie jednorazowo, ze źródłem w sekretach Nexusa (bez wypisywania hasła; `CLI` jak wyżej, ścieżki docelowe z tabeli układu):

```bash
for E in przedsionek produkcja; do
  sudo install -m 600 -o danaco-nexus -g danaco-nexus \
    $N/nexus/$E/konfiguracja/poczta-systemowa.json $N/nexus-home/$E/konfiguracja/sekrety/poczta-systemowa.json
  sudo $CLI $E poczta kontrola   # logowanie SMTP i stan kolejki; kod 1 przy błędzie, zaległych albo nieudanych
done
```

`poczta ponow` wysyła od razu wszystkie oczekujące wiadomości. Zmiana hasła konta `noreply` w Nexusie
(`poczta-systemowa.json`) wymaga powtórzenia `install` dla Home.

Zapowiedź zmiany regulaminu albo polityki prywatności (regulamin, rozdz. 14: co najmniej 14 dni przed
wejściem w życie) idzie do wszystkich aktywnych kont. Bez `--wyslij` polecenie pokazuje temat i liczbę
odbiorców; powtórzone z `--wyslij` nie zapowiada tej samej zmiany drugi raz:

```bash
sudo $CLI produkcja zmiana-dokumentow --od 2026-11-01 --dokument regulamin=1.4 --dokument prywatnosc=1.4 \
  --zmiana "Zdanie o najważniejszej zmianie." [--odsylacz https://…] [--wyslij]
```

## Raport marży planów

Tygodniowe zestawienie na plan z opłaconych faktur i księgi kredytów (przychód netto, koszt modelu AI
z kosztu cennikowego zgłaszanego przez aplikacje, marża, wykorzystanie przydziału). W poniedziałek o 7:00
wysyła je `danaco-nexus-raport-marzy.timer` (szablon w platformie) na `NEXUS_HOME_RAPORT_MARZY_DO`
z `nexus-home.env` produkcji. Parametry kosztu, bez których kwoty są puste:

```bash
sudo $CLI produkcja marza                                       # tabela na ekran
sudo $CLI produkcja marza --ustaw kurs_usd_pln=4,05 --ustaw prowizja_stripe_proc=1,5 \
  --ustaw prowizja_stripe_gr=100 --ustaw koszt_kont_modelu_zl_miesiecznie=0
sudo $CLI produkcja marza --wyslij                              # e-mail kontem SMTP Home
```

## Usuwanie danych Sync Nexus One

Wymóg RODO (karta 64 audytu z 03.10.2026): usunięcie konta w Home usuwa dane synchronizacji tego konta
w serwerze Sync Nexus One. Umowa: `repozytorium/umowy/sync/openapi.yaml`; kod: `backend/nexus_home/sync_usuwanie.py`.

- `konta.usun_konto` zapisuje w tej samej transakcji wpis w tabeli `sync_usuniecia_kont` (tabelę zakłada
  `create_schema`, czyli `nexus-home-cli schemat` przy wydaniu).
- Każdy proces uvicorn etapu z ustawionym `NEXUS_HOME_SYNC_URL` co `NEXUS_HOME_SYNC_ODSTEP_S` wysyła terminowe
  wpisy: `POST <NEXUS_HOME_SYNC_URL>/wewnetrzne/konta/<sub>/usun` z nagłówkiem `X-Nexus-One-Sekret`. Procesy
  przejmują wpis warunkową zmianą terminu, więc wpis nie idzie dwa razy naraz.
- 200, 202 i 204 oznaczają wpis jako wykonany (wykonane znikają po 30 dniach). Każda inna odpowiedź
  i błąd połączenia to kolejna próba po 2, 4, 8… minutach, najdłużej po dobie; wpis nie wypada z kolejki,
  po 20 próbach dziennik dostaje błąd.
- Plik sekretu proces czyta przy każdym przebiegu: nowy albo zmieniony sekret działa bez restartu Home.
  Bez pliku albo adresu wpisy czekają w kolejce.

Polecenia (konto usług etapu, `CLI` jak wyżej):

```bash
sudo $CLI produkcja usuwanie-sync kontrola   # kod 1: wpis czeka ponad 48 h albo po 20 próbach; stan serwera Sync
sudo $CLI produkcja usuwanie-sync ponow      # wszystkie oczekujące od razu, bez czekania na przerwę
```

Włączenie na etapie (te same bajty sekretu co kopia serwera Sync, której źródłem jest dziś plik Nexusa):

```bash
for E in przedsionek produkcja; do
  sudo install -m 600 -o danaco-nexus -g danaco-nexus \
    $N/nexus/$E/konfiguracja/nexus-one-sync-sekret $N/nexus-home/$E/konfiguracja/sekrety/nexus-one-sync-sekret
  sudo $N/environments/<etap>/nexus-home/app/deploy/zainstaluj-etap.sh $E   # dopisuje NEXUS_HOME_SYNC_URL i …_SEKRET_PLIK
done
```

Zmienne działają po przeładowaniu etapu (`wypchnij.sh`), potem `usuwanie-sync kontrola` na obu etapach.
Rotacja sekretu w Nexusie (`deploy/nexus-one/sekret-sync.sh rotuj`) wymaga powtórzenia `install` dla Home.

## Baza

PostgreSQL w klastrze Nexusa (`danaco-nexus-postgres`, gniazdo `nexus/produkcja/dane/run`, port 5433),
nie SQLite: zaplecze pracuje w kilku procesach uvicorn, schemat uzgadnia pod blokadą doradczą
PostgreSQL (`create_schema`), a płatności i kredyty zapisują równolegle z webhookami Stripe; SQLite
szeregowałby te zapisy jednym zamkiem pliku. Konta przenosi `przenies-konta` z bazy Nexusa w tym samym
klastrze. SQLite zostaje dla testów i e2e.

Konto usług loguje się rolą etapu przez gniazdo metodą `peer` z mapą `pg_ident` — bez haseł. Wpisy
należą do szablonów klastra w repozytorium Nexusa (`nexus/kod/deploy/postgres/*.szablon`):

```text
# pg_hba.conf.szablon
local   nexus_home              nexus_home_app       peer map=nexus_home
local   nexus_home_przedsionek  nexus_home_test_app  peer map=nexus_home_przedsionek
# pg_ident.conf.szablon
nexus_home              {{NEXUS_UZYTKOWNIK}}  nexus_home_app
nexus_home_przedsionek  {{NEXUS_UZYTKOWNIK}}  nexus_home_test_app
```

Bez nich `zainstaluj-etap.sh` kończy się kodem 3 i wypisuje te wiersze. Limit połączeń ról: 30
(produkcja) i 15 (przedsionek) przy `max_connections=80` klastra.

## Uruchomienie (koordynator)

Etapy są zainstalowane (układ w tabeli „Układ na serwerze”). Wydanie prowadzą skrypty `wydania/` repozytorium
głównego (`W=<projekt>/repositories/danaco-nexus-1.0/wydania`): `$W/zbuduj.sh nexus-home`,
`sudo $W/wypchnij.sh nexus-home przedsionek`, `sudo $W/wypchnij.sh nexus-home produkcja`; lista wersji:
`$W/wersje.sh nexus-home`; cofnięcie: `sudo $W/cofnij.sh nexus-home 1`. Pierwsza instalacja etapu i zmiana jego
konfiguracji: `sudo <wersja>/deploy/zainstaluj-etap.sh <etap>` (`--sprawdz` niczego nie zmienia), a po niej
przeniesienie kont i planów (`przenies-konta`, `plany-platformy`, rozdz. „Przeniesienie z bazy Nexusa” w
`dokumentacja/platnosci/README.md`) oraz klucze OIDC (`oidc-klucze przenies`, `dokumentacja/runbook.md`, rozdz. 2).
Jednostki systemd renderuje `repositories/danaco-nexus-1.0/platforma/jednostki/renderuj.py`.

## Bramka i wersja

Bramka (`zbuduj.sh` bez `--bez-bramki`): `bramka backend --pelna` na pakiecie z drzewa budowy, `shellcheck`
i `shfmt` skryptów `deploy/`, `html-validate` strony, `lychee --offline` (odnośniki lokalne i kotwice;
adresów zewnętrznych bramka nie sprawdza), `pa11y` WCAG 2 AA (htmlcs i axe) każdej strony serwowanej
przez Caddy jak na serwerze. Wersja: `backend/` (kod, `pyproject.toml`, `uv.lock`), `strona/`, `deploy/`,
`dokumentacja/`, `README.md` i `.venv` z blokady (z sumami skrótu, pakiet `nexus_home` zainstalowany zwykle).

## Test dymny

Po przeładowaniu etapu (`wydania/dym.sh`): `GET /api/konto/stan` (proces wstaje dopiero po połączeniu
z bazą i uzgodnieniu schematu), odkrywanie OIDC z wystawcą z `nexus-home.env`, JWKS z co najmniej
jednym kluczem, strona główna wersji, a z `dym-konto.env` — logowanie i `GET /api/konto/ja`.
Zmienne: `NEXUS_HOME_DYM_ADRES` (adres zaplecza), `NEXUS_HOME_DYM_STRONA` (strona przez bramę, po kroku 5.1),
`NEXUS_HOME_DYM_KONTO`, `NEXUS_HOME_DYM_KONTO_WYMAGANE`, `DYM_LIMIT_S`. Porażka na produkcji cofa wersję
(`przywracanie/1`); pierwsze wydanie nie ma do czego wrócić.

## Krok 5.1

Fragment bramy: `repozytorium/platforma/caddy/danaco-nexus-home.caddy` i fragmenty z `00-nexus-wspolne.caddy` (instalacja: `platforma/caddy/README.md`).
Po włączeniu: `ADRES_PRZEDSIONKA` i `ADRES_PRODUKCJI` w `wydania/nexus-home.conf` na adresy publiczne,
`NEXUS_HOME_DYM_STRONA` przy wypchnięciu, webhook Stripe na `https://danaco-nexus.pl/api/konto/platnosci/webhook`
(sekret do `sekrety/`, ścieżka w `NEXUS_HOME_PLATNOSCI_WEBHOOK_SEKRET_PLIK`).

## Sprzątanie

Katalog nie zbiera plików roboczych. Wersje sprząta `$W/sprzataj.sh nexus-home --wykonaj`.
