<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Nexus Home — Wdrożenie etapów

| | |
|---|---|
| **Produkt** | Danaco Nexus Home |
| **Rodzaj** | Konta, logowanie, plany i płatności platformy Danaco Nexus |
| **Opis** | Nexus Home prowadzi konta użytkowników platformy Danaco Nexus, loguje je do aplikacji jako dostawca OpenID Connect oraz obsługuje plany, płatności Stripe i kredyty. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| Pole | Wartość |
|---|---|
| **Tytuł** | Wdrożenie etapów Nexus Home |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | koordynator wdrożenia i administrator (konto `danaco-official`, kroki administracyjne przez `sudo`) |
| **Przeznaczenie** | Opisuje instalację etapów (staging i production) na serwerze ns341156, konfigurację, wydania i kontrole, żeby etap dało się zainstalować i utrzymać bez zgadywania. |
| **Zakres** | układ na serwerze, pliki konfiguracji i zmienne etapu, administracja kontami, poczta systemowa, raport marży, usuwanie danych Sync, baza, uruchomienie, kontrola, test dymny |
| **Poza zakresem** | czynności administratora w trakcie pracy usługi ([Runbook](../dokumentacja/runbook.md)), serwer Caddy i jednostki platformy (repozytorium główne `danaco-nexus-1.0`) |
| **Dokument nadrzędny** | [Wdrożenie — katalog](README.md) |
| **Dokumenty powiązane** | [Runbook](../dokumentacja/runbook.md) · [Plany i płatności](../dokumentacja/platnosci/plany-i-platnosci.md) · [Poczta systemowa](../dokumentacja/poczta-systemowa.md) · [Konta i sesje](../dokumentacja/konta-i-sesje.md) |
| **Źródła normatywne** | `deploy/install-stage.sh`, `deploy/nexus-home-cli.sh`, `deploy/wydania/aplikacja.sh`, `backend/nexus_home/config.py`, `wydania/nexus-home.conf` w repozytorium głównym |
| **Zasada nadrzędna** | Sekrety leżą w plikach 0600 w katalogu sekretów etapu; w repozytorium, poleceniach i wynikach ich wartości nie występują. |

## Spis treści

1. [Układ na serwerze](#1-układ-na-serwerze)
2. [Konfiguracja etapu](#2-konfiguracja-etapu)
3. [Konta: administracja i kontrole cykliczne](#3-konta-administracja-i-kontrole-cykliczne)
4. [Poczta systemowa](#4-poczta-systemowa)
5. [Raport marży planów](#5-raport-marży-planów)
6. [Usuwanie danych Sync Nexus One](#6-usuwanie-danych-sync-nexus-one)
7. [Baza](#7-baza)
8. [Uruchomienie](#8-uruchomienie)
9. [Kontrola i wersja](#9-kontrola-i-wersja)
10. [Test dymny](#10-test-dymny)
11. [Fragment konfiguracji Caddy](#11-fragment-konfiguracji-caddy)
12. [Kryteria odbioru](#12-kryteria-odbioru)

---

## 1. Układ na serwerze

Production jest publiczna pod `https://danaco-nexus.pl`, staging pod `https://test.danaco-nexus.pl`;
zaplecze nasłuchuje na pętli zwrotnej za serwerem Caddy. Wydania wykonują wspólne skrypty repozytorium
głównego (`repozytorium/wydania`, konfiguracja `wydania/nexus-home.conf`).

| Co | Production | Staging |
|---|---|---|
| jednostka systemd | `danaco-nexus-home.service` | `danaco-nexus-home-staging.service` |
| zaplecze | `127.0.0.1:8920`, 2 procesy uvicorn | `127.0.0.1:8921`, 2 procesy uvicorn |
| wersja (kod, `.venv`, strona) | `environments/production/nexus-home/current` → `releases/nexus-home/<znacznik>` | `environments/staging/nexus-home/current` → `releases/nexus-home/<znacznik>` |
| konfiguracja i sekrety (0700) | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/production/` | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/staging/` |
| klucze OIDC | `environments/production/nexus-home/config/oidc-klucze/` | `environments/staging/nexus-home/config/oidc-klucze/` |
| dane (0750, jedyny zapis usługi) | `environments/production/nexus-home/data/` (dzienniki: `data/logs/`) | `environments/staging/nexus-home/data/` |
| baza i rola | `nexus_home`, `nexus_home_app` | `nexus_home_przedsionek`, `nexus_home_test_app` |
| wystawca OIDC | `https://danaco-nexus.pl` | `https://test.danaco-nexus.pl` |

Ścieżki projektu są względne wobec `/danaco-nexus/danaco-projects/danaco-nexus-1.0`; korzeń sekretów
można zmienić zmienną `NEXUS_HOME_KORZEN_SEKRETOW`. Konto usług obu etapów to `danaco-nexus`. Ścieżki
konfiguracji rozstrzygają `nexus-home-cli.sh` i `config.py`. W przykładach poleceń `$N` oznacza katalog
projektu, `$CLI` — `$N/environments/<etap>/nexus-home/current/deploy/nexus-home-cli.sh`, a konfiguracja
etapu leży w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/<etap>/`.

Szablony jednostek leżą w `repozytorium/platforma/jednostki/szablony/`: `danaco-nexus-home*.service.szablon`,
kontrola cykliczna `danaco-nexus-home-kontrola.*.szablon` i raport marży
`danaco-nexus-raport-marzy.*.szablon`; wartości: `platforma/kontrole/wartosci-ns341156.env`
(`NEXUS_HOME_*`). Dzienniki wydań:
`/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/nexus-home/{budowa,staging,production}`.

---

## 2. Konfiguracja etapu

W katalogu konfiguracji etapu:

| Plik | Prawa | Treść |
|---|---|---|
| `nexus-home.env` | 0640 | zmienne bez sekretów; `install-stage.sh` dopisuje brakujące, istniejących nie zmienia |
| `secrets.env` | 0600 | sekrety w postaci zmiennych (na start pusty) |
| `secrets/` | 0700 | pliki sekretów 0600, na przykład klucz Stripe i sekret webhooka |
| `oidc-klucze/` | 0700 | klucze podpisu OIDC (`<kid>.pem`, 0600); usługa czyta je tylko do odczytu |
| `konta-startowe.json` | 0640 | lista kont startowych (adres i plan, bez haseł; wzór `deploy/konta-startowe.json.wzor`) |
| `smoke-account.env` | 0600 | konto testowe testu dymnego: `NEXUS_SMOKE_LOGIN=<adres e-mail>`, `NEXUS_SMOKE_PASSWORD=…` |

Pliki `*.env` czytają systemd (`EnvironmentFile=`) i powłoka (`nexus-home-cli.sh`): wartość ze znakami
specjalnymi stoi w apostrofach, na przykład `NEXUS_HOME_KLUCZE_APLIKACJI='{"nexus": "<skrót>"}'` — w
cudzysłowach systemd zdjąłby cudzysłowy z JSON-a.

| Zmienna `nexus-home.env` | Wartość po instalacji |
|---|---|
| `NEXUS_HOME_DATABASE_URL` | `'postgresql+asyncpg://<rola>@/<baza>?host=…/environments/production/nexus/data/run&port=5433'` |
| `NEXUS_HOME_DATA_DIR` | `<etap>/dane` |
| `NEXUS_HOME_PUBLIC_URL`, `NEXUS_HOME_OIDC_WYSTAWCA` | adres etapu z tabeli w rozdz. „Układ na serwerze” |
| `NEXUS_HOME_COOKIE_SECURE` | `true` |
| `NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK`, `…_WEBHOOK_SEKRET_PLIK` | po instalacji puste (sprzedaż wyłączona); koordynator wpisuje ścieżki plików w `secrets/`, gdy sprzedaż ma ruszyć |
| `NEXUS_HOME_SYNC_URL` | serwer Sync Nexus One etapu: `http://127.0.0.1:8991` (production), `http://127.0.0.1:8981` (staging); pusty — wysyłka usunięć wyłączona |
| `NEXUS_HOME_SYNC_SEKRET_PLIK` | `<etap>/konfiguracja/secrets/nexus-one-sync-secret` (sekret współdzielony z serwerem Sync) |
| `NEXUS_HOME_NEXUS_URL` | API Nexusa etapu dla rodzin i organizacji w panelu konta oraz zdarzeń konta: `http://127.0.0.1:8930` (production), `http://127.0.0.1:8950` (staging); pusty — sekcje „Rodzina” i „Organizacja” wyłączone |
| `NEXUS_HOME_NEXUS_SEKRET_PLIK` | `<etap>/konfiguracja/secrets/nexus-sekret-wewnetrzny` (te same bajty co `home-sekret-wewnetrzny` Nexusa, `NEXUS_HOME_SEKRET_WEWNETRZNY_FILE`; jedna linia znaków URL-safe, co najmniej 32; umowa `umowy/rodzina-firma`) |
| `NEXUS_HOME_POCZTA_PLIK` | `<etap>/konfiguracja/secrets/system-mail.json` — konto SMTP poczty systemowej (rozdz. „Poczta systemowa”) |

Pozostałe zmienne (`NEXUS_HOME_KLUCZE_APLIKACJI`, `NEXUS_HOME_PLATNOSCI_CENY` i inne z
[Plany i płatności](../dokumentacja/platnosci/plany-i-platnosci.md), `NEXUS_HOME_SYNC_ODSTEP_S` — co ile
sekund proces sprawdza kolejkę usunięć Sync, domyślnie 60) dopisuje koordynator, gdy są potrzebne. Zmienne
bezpieczeństwa kont (`NEXUS_HOME_MFA_*`, `NEXUS_HOME_WEBAUTHN_*`, `NEXUS_HOME_TURNSTILE_*`,
`NEXUS_HOME_SSO_*`, `NEXUS_HOME_OIDC_WYLOGOWANIE_ZAPLECZA`) opisuje [Runbook](../dokumentacja/runbook.md),
rozdz. „Bezpieczeństwo kont”.

`NEXUS_HOME_POWROT_DOZWOLONE` to początki adresów aplikacji, do których logowanie i zakładanie konta
wracają z parametru `next`, na przykład `'["https://app.danaco-nexus.pl"]'`; bez niej wolno wracać tylko
na ścieżki tej witryny. `NEXUS_HOME_APLIKACJE_WEJSCIA` to adresy wejścia do wydanych aplikacji, na
przykład `'{"nexus-mail": "https://poczta.danaco-nexus.pl"}'`: panel konta pokazuje „Otwórz” tylko
aplikacjom z wpisem (dla Nexusa wystarcza `NEXUS_HOME_ADRESY_APLIKACJI`), pozostałe są „W przygotowaniu”;
wpis dopisuje koordynator razem z wydaniem aplikacji i przeładowaniem etapu.

---

## 3. Konta: administracja i kontrole cykliczne

Polecenia idą przez `deploy/nexus-home-cli.sh <etap> …` (konto usług, `sudo`).

| Polecenie | Działanie |
|---|---|
| `konto pokaz ADRES` | stan konta: identyfikator, aktywność, plan i stan subskrypcji, powiązania ze Stripe, saldo kredytów, sesje i aplikacje, ostatnie czynności administratora |
| `konto blokuj ADRES [--powod …]` | blokada: kończy sesje przeglądarki i logowania aplikacji (refresh tokeny), od razu odrzuca dostęp w `/api/dostep/*` |
| `konto odblokuj ADRES [--powod …]` | zdejmuje blokadę |
| `konto plan ADRES [--plan bez_limitu\|pro_goscinny] [--cofnij]` | nadaje plan ręczny (kredyty raz albo co miesiąc) albo przywraca plan bezpłatny; konto z subskrypcją Stripe jest odrzucane |
| `konto mfa-wylacz ADRES` | zdejmuje drugi składnik użytkownikowi, który stracił telefon i kody |
| `konta-startowe [--plik …]` | zakłada konta z listy etapu; hasła początkowe wyłącznie do plików 0600 ([Runbook](../dokumentacja/runbook.md), rozdz. „Konta startowe wydania”) |
| `kontrola` | sześć kontroli po kolei (płatności, usuwanie Sync, poczta, wylogowanie zaplecza, zdarzenia do aplikacji, zachowanie danych); kod 1, gdy którakolwiek zgłasza problem |

Każda czynność na koncie zostawia wpis w tabeli `administracja_czynnosci` (konto systemowe z `SUDO_USER`,
powód, szczegóły); wpis znika razem z kontem. Szablony usługi i timera
`nexus-home-cli kontrola` (`danaco-nexus-home-check.{service,timer}.szablon`, co godzinę,
`OnFailure=danaco-notify@%n.service`) leżą w repozytorium głównym, w
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/`; instalacja (`renderuj.py`, `instaluj.sh`) i włączenie timera należą do
platformy.

---

## 4. Poczta systemowa

Wiadomości kont i płatności wychodzą z konta `noreply@danaco-nexus.pl` przez SMTP serwera poczty (te same
ustawienia co poczta portalu Nexusa); wykaz wiadomości: [Poczta systemowa](../dokumentacja/poczta-systemowa.md).
Kod: `backend/nexus_accounts/mail/`; szablony wspólnego układu: `templates/_uklad.html`, `_makra.html`,
`_makra.txt`, a lista wiadomości i ich zmiennych: `templates/wiadomosci.json`.

- Żądanie zapisuje wiadomość w tabeli `poczta_kolejka` w transakcji zdarzenia; każdy proces uvicorn
  wysyła ją co `NEXUS_HOME_POCZTA_ODSTEP_S` (domyślnie 15 s), a proces, który przyjął żądanie, od razu.
  Nieudana próba wraca po 1, 2, 5, 15, 30, 60, 120 minutach; po 8 próbach wiadomość dostaje stan błędu, a
  dziennik wpis. Wiadomość po terminie ważności (odsyłacz odzyskiwania: `NEXUS_HOME_ODZYSKIWANIE_MINUTY`,
  domyślnie 60; potwierdzenie adresu: 24 h; powiadomienia: 3 doby) nie wychodzi. Zmienne z odsyłaczem
  znikają z wiersza po wysyłce, wiersze — po 30 dniach.
- Plik konta proces czyta przy każdej wysyłce: nowe hasło działa bez restartu. Bez pliku wiadomości
  czekają do terminu ważności, a dziennik dostaje ostrzeżenie.
- Odsyłacze prowadzą na `NEXUS_HOME_PUBLIC_URL` etapu: `/nowe-haslo#token=…`, `/potwierdz-adres#token=…`.

| Zmienna `nexus-home.env` | Wartość |
|---|---|
| `NEXUS_HOME_POCZTA_PLIK` | plik konta SMTP (0600, konto usług), domyślnie `<etap>/konfiguracja/secrets/system-mail.json` |
| `NEXUS_HOME_POCZTA_NADAWCA` | pole From; puste — adres konta z nazwą „Danaco Nexus” |
| `NEXUS_HOME_POCZTA_ODPOWIEDZ_DO` | Reply-To, domyślnie `Pomoc Danaco Nexus <support@danaco-nexus.pl>` |
| `NEXUS_HOME_POCZTA_ADRES_WITRYNY` | obrazy wiadomości (`/marka/e-mail/v1`), domyślnie `https://danaco-nexus.pl` |
| `NEXUS_HOME_POCZTA_ADRES_DOKUMENTOW` | regulamin i polityka prywatności (strony Nexus Home), domyślnie `https://danaco-nexus.pl` |
| `NEXUS_HOME_POCZTA_FIRMA_NAZWA`, `…_FIRMA_ADRES`, `…_FIRMA_REJESTR` | stopka; domyślnie `Danaco Holding Group Sp. z o.o.`, adres i rejestr puste |
| `NEXUS_HOME_POCZTA_ODSTEP_S`, `NEXUS_HOME_POCZTA_CZAS_POLACZENIA_S` | co ile sekund proces sprawdza kolejkę (15) i limit czasu SMTP (20) |
| `NEXUS_HOME_ODZYSKIWANIE_MINUTY` | ważność odsyłacza odzyskiwania hasła, 5–1440 (60) |
| `NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE` | wiadomości „plan wznowiony” i „nowe logowanie” wychodzą domyślnie (`true`); `false` wyłącza je na etapie testowym. Włączone zapisuje skróty urządzeń kont (`portal_znane_urzadzenia`). Wiadomości o blokadzie i odblokowaniu wychodzą zawsze |
| `NEXUS_HOME_POCZTA_DOMENA_KONT` | `nexus.mail.pl` na production i stagingu; `install-stage.sh` dopisuje ją do `nexus-home.env` obu etapów, a opcja `--domena-kont` pozwala podać domenę testową. Staging zakłada skrzynki w swoim Nexus Mail (`--mail`), nie w produkcyjnym. Rejestracja zakłada konto `<nazwa>@nexus.mail.pl` ze skrzynką w Nexus Mail; pusta — rejestracja dowolnym adresem e-mail |
| `NEXUS_HOME_MAIL_URL`, `NEXUS_HOME_MAIL_SEKRET_PLIK` | adres płaszczyzny sterowania Nexus Mail na pętli zwrotnej: `http://127.0.0.1:8913` (production) i `http://127.0.0.1:8903` (staging); instalator dopisuje go domyślnie, a opcja `--mail` pozwala go nadpisać. Trasy `/v1/service/*` i `/wewnetrzne/*` nie są publikowane w konfiguracji serwera Caddy. Płaszczyzna sterowania Nexus Mail (pętla zwrotna) i plik klucza usługi Home (`secrets/nexus-mail-sekret-usluga`, 0600): zakładanie skrzynki, dostępność adresu; bez nich rejestracja z domeną kont odpowiada 503 |
| `NEXUS_HOME_ZDARZENIA_NEXUS_SEKRET_PLIK`, `…_ZDARZENIA_SYNC_SEKRET_PLIK`, `…_ZDARZENIA_MAIL_SEKRET_PLIK` | osobne sekrety odbioru zdarzeń konta w aplikacjach (nagłówek `X-Nexus-Sekret`); domyślnie `secrets/zdarzenia-{nexus,sync,mail}`, 0600 |
| `NEXUS_HOME_ZACHOWANIE_DANYCH_DNI`, `NEXUS_HOME_ZDARZENIA_ODSTEP_S` | dni zachowania danych po braku opłaty (30) i odstęp wysyłki zdarzeń konta do aplikacji w sekundach (60) |
| `NEXUS_HOME_ADMINISTRATORZY` | adresy kont administratorów platformy po przecinku (na przykład adres konta właściciela); tylko te konta widzą stronę `/administracja` z lejkiem (rozdz. „Lejek i panel administracji” [Runbooka](../dokumentacja/runbook.md)); pusta — panel wyłączony |
| `NEXUS_HOME_RAPORT_MARZY_DO` | odbiorca raportu marży, domyślnie `support@danaco-nexus.pl`; pusta — wysyłka wyłączona |

Plik konta ma format `poczta-systemowa.json` Nexusa: `{"login": "noreply@danaco-nexus.pl", "password":
"…", "smtp_host": "mail.danaco-nexus.pl", "smtp_port": 465, "smtp_security": "ssl"}` (`ssl` albo
`starttls`; także lista `{"default": …, "accounts": […]}`). Certyfikat serwera jest sprawdzany, więc host
podaje się nazwą z certyfikatu. Włączenie na etapie jednorazowo, ze źródłem w sekretach Nexusa (bez
wypisywania hasła):

```bash
for E in staging production; do
  sudo install -m 600 -o danaco-nexus -g danaco-nexus \
    $N/nexus/$E/konfiguracja/poczta-systemowa.json $N/nexus-home/$E/konfiguracja/secrets/system-mail.json
  sudo $CLI $E poczta kontrola   # logowanie SMTP i stan kolejki; kod 1 przy błędzie, zaległych albo nieudanych
done
```

`poczta ponow` wysyła od razu wszystkie oczekujące wiadomości. Zmiana hasła konta `noreply` w Nexusie
(`poczta-systemowa.json`) wymaga powtórzenia `install` dla Home.

Informacja o nowej wersji regulaminu albo polityki prywatności idzie do wszystkich aktywnych kont;
nowa wersja obowiązuje od publikacji, a wiadomość jest informacyjna. Bez `--wyslij` polecenie pokazuje
temat i liczbę odbiorców; powtórzone z `--wyslij` nie informuje o tej samej zmianie drugi raz:

```bash
sudo $CLI production zmiana-dokumentow --od 2026-10-12 --dokument regulamin=1.4 --dokument prywatnosc=1.4 \
  --zmiana "Zdanie o najważniejszej zmianie." [--odsylacz https://…] [--wyslij]
```

---

## 5. Raport marży planów

Cotygodniowe zestawienie na plan z opłaconych faktur i księgi kredytów: przychód netto, koszt modelu AI z
kosztu cennikowego zgłaszanego przez aplikacje, marża, wykorzystanie przydziału. Wysyła je Home (decyzja
56): w poniedziałek o 7:00 (czas polski) `danaco-nexus-raport-marzy.timer` uruchamia
`danaco-nexus-raport-marzy.service`, które wykonuje `deploy/nexus-home-cli.sh production marza --wyslij`
(`OnFailure=` wysyła powiadomienie). Jednostki instaluje platforma z szablonów
`danaco-nexus-raport-marzy.*.szablon`. Wiadomość idzie na `NEXUS_HOME_RAPORT_MARZY_DO` (domyślnie
`support@danaco-nexus.pl`) kontem SMTP Home. Parametry kosztu, bez których kwoty są puste:

```bash
sudo $CLI production marza                                       # tabela na ekran
sudo $CLI production marza --ustaw kurs_usd_pln=4,05 --ustaw prowizja_stripe_proc=1,5 \
  --ustaw prowizja_stripe_gr=100 --ustaw koszt_kont_modelu_zl_miesiecznie=0
sudo $CLI production marza --wyslij                              # e-mail na NEXUS_HOME_RAPORT_MARZY_DO
```

---

## 6. Usuwanie danych Sync Nexus One

Wymóg RODO (karta 64 audytu z 03.10.2026): usunięcie konta w Home usuwa dane synchronizacji tego konta w
serwerze Sync Nexus One. Umowa: `repozytorium/umowy/sync/openapi.yaml`; kod:
`backend/nexus_accounts/sync_deletion.py`. Zdarzenia dla Nexusa i Nexus Mail opisuje
[Integracja aplikacji](../dokumentacja/integracja-aplikacji.md), rozdz. „Zdarzenia konta: usunięcie i dane ponad plan”.

- `konta.usun_konto` zapisuje w tej samej transakcji wpis w tabeli `sync_usuniecia_kont` (tabelę zakłada
  migracja Alembic, `nexus-home-cli schemat --migruj` w haku wydania).
- Każdy proces uvicorn etapu z ustawionym `NEXUS_HOME_SYNC_URL` co `NEXUS_HOME_SYNC_ODSTEP_S` wysyła
  terminowe wpisy: `POST <NEXUS_HOME_SYNC_URL>/wewnetrzne/konta/<sub>/usun` z nagłówkiem
  `X-Nexus-One-Sekret`. Procesy przejmują wpis warunkową zmianą terminu, więc wpis nie idzie dwa razy naraz.
- Odpowiedzi 200, 202 i 204 oznaczają wpis jako wykonany (wykonane znikają po 30 dniach). Każda inna
  odpowiedź i błąd połączenia to kolejna próba po 2, 4, 8… minutach, najdłużej po dobie; wpis nie wypada
  z kolejki, a po 20 próbach dziennik dostaje błąd.
- Plik sekretu proces czyta przy każdym przebiegu: nowy albo zmieniony sekret działa bez restartu Home.
  Bez pliku albo adresu wpisy czekają w kolejce.

```bash
sudo $CLI production usuwanie-sync kontrola   # kod 1: wpis czeka ponad 48 h albo po 20 próbach; stan serwera Sync
sudo $CLI production usuwanie-sync ponow      # wszystkie oczekujące od razu, bez czekania na przerwę
```

Włączenie na etapie (te same bajty sekretu co kopia serwera Sync, której źródłem jest dziś plik Nexusa):

```bash
for E in staging production; do
  sudo install -m 600 -o danaco-nexus -g danaco-nexus \
    $N/nexus/$E/konfiguracja/nexus-one-sync-sekret $N/nexus-home/$E/konfiguracja/secrets/nexus-one-sync-secret
  sudo $N/environments/<etap>/nexus-home/current/deploy/install-stage.sh $E   # dopisuje NEXUS_HOME_SYNC_URL i …_SEKRET_PLIK
done
```

Zmienne działają po przeładowaniu etapu (`wypchnij.sh`), potem `usuwanie-sync kontrola` na obu etapach.
Rotacja sekretu w Nexusie (`deploy/nexus-one/sekret-sync.sh rotuj`) wymaga powtórzenia `install` dla Home.

---

## 7. Baza

PostgreSQL w klastrze Nexusa (`danaco-nexus-postgres`, gniazdo `environments/production/nexus/data/run`, port 5433), a
nie SQLite: zaplecze pracuje w kilku procesach uvicorn, schemat zmienia migracja Alembic pod blokadą doradczą PostgreSQL
(`schemat --migruj` w haku wydania), a płatności i kredyty zapisują równolegle z webhookami Stripe; SQLite szeregowałby te
zapisy jednym zamkiem pliku. Konta przenosi `przenies-konta` z bazy Nexusa w tym samym klastrze. SQLite
zostaje dla testów i e2e.

Konto usług loguje się rolą etapu przez gniazdo metodą `peer` z mapą `pg_ident`, bez haseł. Wpisy należą
do szablonów klastra w repozytorium Nexusa (`nexus/kod/deploy/postgres/*.szablon`):

```text
# pg_hba.conf.szablon
local   nexus_home              nexus_home_app       peer map=nexus_home
local   nexus_home_przedsionek  nexus_home_test_app  peer map=nexus_home_przedsionek
# pg_ident.conf.szablon
nexus_home              {{NEXUS_UZYTKOWNIK}}  nexus_home_app
nexus_home_przedsionek  {{NEXUS_UZYTKOWNIK}}  nexus_home_test_app
```

Bez nich `install-stage.sh` kończy się kodem 3 i wypisuje te wiersze. Limit połączeń ról: 30
(production) i 15 (staging) przy `max_connections=80` klastra. Home nie tworzy kopii zapasowych bazy.

---

## 8. Uruchomienie

Etapy są zainstalowane (układ w rozdz. „Układ na serwerze”). Wydanie prowadzą skrypty `wydania/` repozytorium głównego
(`W=<projekt>/repositories/danaco-nexus-1.0/wydania`): `$W/zbuduj.sh nexus-home`,
`sudo $W/wypchnij.sh nexus-home staging`, `sudo $W/wypchnij.sh nexus-home production`; lista wersji:
`$W/wersje.sh nexus-home`; cofnięcie: `sudo $W/cofnij.sh nexus-home 1`. Pierwsza instalacja etapu i zmiana
jego konfiguracji: `sudo <wersja>/deploy/install-stage.sh <etap>` (`--sprawdz` niczego nie zmienia), a po
niej przeniesienie kont i planów (`przenies-konta`, `plany-platformy`,
[Plany i płatności](../dokumentacja/platnosci/plany-i-platnosci.md), rozdz. „Przeniesienie z bazy Nexusa”), klucze OIDC
(`oidc-klucze przenies`, [Runbook](../dokumentacja/runbook.md), rozdz. „Klucze podpisu OIDC”) i konta startowe
([Runbook](../dokumentacja/runbook.md), rozdz. „Konta startowe wydania”). Jednostki systemd renderuje
`repositories/danaco-nexus-1.0/platforma/jednostki/renderuj.py`.

---

## 9. Kontrola i wersja

Kontrola (`zbuduj.sh` bez `--bez-kontroli`): `danaco-quality-check backend --full` na pakiecie z drzewa budowy,
`shellcheck` i `shfmt` skryptów `deploy/`, `html-validate` strony, `lychee --offline` (odnośniki lokalne i
kotwice; adresów zewnętrznych kontrola nie sprawdza), `pa11y` WCAG 2 AA (htmlcs i axe) każdej strony
serwowanej przez Caddy jak na serwerze. Wersja obejmuje `backend/` (kod, `pyproject.toml`, `uv.lock`),
`strona/`, `deploy/`, `dokumentacja/`, `README.md` i `.venv` z blokady (z sumami skrótu, pakiet
`nexus_home` zainstalowany zwykle).

---

## 10. Test dymny

Po przeładowaniu etapu (`wydania/dym.sh`): `GET /api/konto/stan` (proces wstaje dopiero po połączeniu z
bazą i uzgodnieniu schematu), odkrywanie OIDC z wystawcą z `nexus-home.env`, JWKS z co najmniej jednym
kluczem, strona główna wersji, a z `smoke-account.env` — logowanie i `GET /api/konto/ja`. Zmienne:
`NEXUS_HOME_SMOKE_URL` (adres zaplecza), `NEXUS_HOME_SMOKE_SITE_URL` (strona przez serwer Caddy, po kroku z rozdz.
11), `NEXUS_HOME_SMOKE_ACCOUNT`, `NEXUS_HOME_SMOKE_ACCOUNT_REQUIRED`, `DYM_LIMIT_S`. Porażka na production cofa
wersję (`przywracanie/1`); pierwsze wydanie nie ma do czego wrócić.

---

## 11. Fragment konfiguracji Caddy

Fragment konfiguracji Caddy: `repozytorium/platforma/caddy/danaco-nexus-home.caddy` i fragmenty z
`00-nexus-wspolne.caddy` (instalacja: `platforma/caddy/README.md`). Po włączeniu: `STAGING_URL` i
`PRODUCTION_URL` w `wydania/nexus-home.conf` na adresy publiczne, `NEXUS_HOME_SMOKE_SITE_URL` przy
wypchnięciu, webhook Stripe na `https://danaco-nexus.pl/api/konto/platnosci/webhook` (sekret do
`secrets/`, ścieżka w `NEXUS_HOME_PLATNOSCI_WEBHOOK_SEKRET_PLIK`).

---

## 12. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Etap ma komplet plików konfiguracji z poprawnymi prawami | `sudo <wersja>/deploy/install-stage.sh <etap> --sprawdz` |
| Test dymny przechodzi na stagingu | `wydania/dym.sh` |
| Kontrole cykliczne nie zgłaszają zaległości | `CLI kontrola` kończy się kodem 0 |
| Konta startowe istnieją, a ich hasła leżą tylko w plikach 0600 | `CLI konta-startowe` (kod 0) i prawa plików `konto-startowe-*.haslo` |

---

*Koniec dokumentu. Wdrożenie etapów Nexus Home — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-nexus.pl*
