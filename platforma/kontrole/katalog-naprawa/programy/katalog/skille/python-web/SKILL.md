---
name: python-web
description: Paczka Pythona do budowy aplikacji webowych — Django 6.1 (przez django-admin), Wagtail 8 (CMS na Django z panelem redakcyjnym), Celery 5.6 (kolejka zadań w tle), dwa serwery WSGI (gunicorn, granian) i extruct (dane strukturalne SEO ze stron: JSON-LD, Open Graph, microdata). Sięgaj po tę paczkę przy zadaniu wymagającym pełnej aplikacji webowej Pythona z bazą danych i panelem administracyjnym, nie prostej statycznej strony (wtedy `hugo`) ani gotowego CMS PHP (wtedy `frankenphp`/`node24-i-ghost`).
license: Django, Wagtail, Celery, gunicorn, granian, extruct — wszystkie na licencji MIT/BSD-podobnej (dokładne licencje per pakiet w PyPI). Bez ograniczeń użycia komercyjnego.
---

# python-web — Django, Wagtail, Celery, serwery WSGI, extruct

## 1. Do czego służy i kiedy sięgać

Paczka siedmiu narzędzi tworzących kompletny stos webowy Pythona: `python-web` (sam interpreter ze
środowiskiem), `django-admin` (szkielet i zarządzanie projektem Django), `wagtail` (CMS na Django z
gotowym panelem redakcyjnym), `celery` (zadania w tle poza cyklem żądanie-odpowiedź), `gunicorn`/
`granian` (dwa alternatywne serwery WSGI do uruchomienia aplikacji), `extruct` (wyciąganie danych
strukturalnych SEO z HTML — osobne narzędzie analityczne, nie serwer).

**Mocne strony potwierdzone w tej sesji:**
- Pełny cykl `django-admin startproject` → `migrate` → `createsuperuser` → serwowanie przez
  `gunicorn`/`granian` → realna odpowiedź HTTP 200 — w kilkanaście sekund, bez konfiguracji bazy
  zewnętrznej (SQLite domyślne).
- `wagtail start` daje w pełni działający CMS z panelem redakcyjnym jednym poleceniem, budowany na
  tym samym Django.
- **Dwa niezależne serwery WSGI gotowe do porównania** (`gunicorn` dojrzały/standardowy, `granian`
  napisany w Rust, jeden proces serwuje TĘ SAMĄ aplikację Django bez zmian w kodzie).
- `celery` z brokerem **`filesystem://`** działa w pełni offline, bez potrzeby Redis/Valkey/RabbitMQ
  jako osobnej usługi — dobre do szybkiego testu logiki zadań w tle bez infrastruktury.

**Kiedy NIE używać i czym zastąpić:**
- Prosta, rzadko zmieniana strona bez logiki serwerowej → `hugo` (generator statyczny, zero bazy
  danych do utrzymania).
- Klient już ma/chce WordPress → `wp-playground`/`frankenphp`, nie przepisywanie na Django/Wagtail.
- Produkcyjny broker zadań w tle na dużą skalę → prawdziwy Redis/Valkey (`valkey-server`, skill
  osobny) jako broker Celery, nie `filesystem://` (dobre tylko do testów/małych zadań lokalnych).

## 2. Uruchamianie na serwerze Nexusa i warunki pracy agenta

```
python-web --version    # Python 3.13.15 (interpreter srodowiska)
django-admin --version  # 6.1.1
wagtail --version
celery --version        # 5.6.3
gunicorn --version
granian --version
```

Polecenia są w `PATH` przez `/danaco/programy/bin/`. Agent Nexusa uruchamia je przez `run_program`
w piaskownicy zadania. Polecenia `manage.py` wygenerowanego projektu URUCHAMIAJ przez
`python-web manage.py ...` (interpreter tego konkretnego środowiska ma zainstalowane
Django/Wagtail/DRF — zwykły systemowy `python3` ich NIE MA, potwierdzona pułapka w sekcji 5).
Serwery (`gunicorn`/`granian`/`manage.py runserver`) nasłuchują na prawdziwym porcie HTTP — zawsze
`--bind 127.0.0.1:PORT_WYSOKI`, zawsze zatrzymaj proces (`kill`) przed końcem zadania. `startproject`/
`wagtail start`/`pip`-owe operacje sieciowe (żadna nie była tu potrzebna — oba szkielety budują się
w pełni z już zainstalowanych pakietów) działają offline; gdyby projekt wymagał DODATKOWYCH pakietów
PyPI, instalacja wymaga sieci przez pośrednik `127.0.0.1:3128`.

## 3. Przegląd poleceń istotnych w praktyce

| Polecenie | Działanie |
|---|---|
| `django-admin startproject NAZWA` | szkielet nowego projektu Django |
| `python-web manage.py migrate` | stosuje migracje bazy danych (domyślnie SQLite) |
| `python-web manage.py createsuperuser --noinput` | tworzy konto administratora bez pytań interaktywnych |
| `python-web manage.py check` | diagnostyka konfiguracji projektu bez uruchamiania serwera |
| `wagtail start NAZWA` | szkielet projektu Wagtail (CMS) na Django |
| `gunicorn MODUL.wsgi:application --bind ADRES:PORT` | serwowanie aplikacji Django/Wagtail (WSGI dojrzały) |
| `granian --interface wsgi MODUL.wsgi:application --host --port` | to samo, silnik w Rust, też ASGI/RSGI |
| `celery -A MODUL worker --loglevel=info --pool=solo` | uruchamia workera zadań w tle |
| `extruct URL` | wyciąga JSON-LD/Open Graph/microdata/RDFa/microformat ze strony pod adresem URL |

## 4. Przepisy krok po kroku (przetestowane na ns341156)

Próby w `~/tmp/skille-proby/python-web/`.

### 4.1 `python-web --version` — wersja interpretera środowiska
```bash
python-web --version
```
**Wynik próby:** `Python 3.13.15` — dziedzinowy interpreter tego środowiska webowego, ODRĘBNY od
`python-jakosc`/innych środowisk serwera mimo tej samej wersji CPython pod spodem.

### 4.1b `python-web -c` — realne wersje pakietów zainstalowanych w środowisku
```bash
python-web -c "import django, wagtail, celery, rest_framework; print(django.VERSION, wagtail.VERSION, celery.VERSION, rest_framework.VERSION)"
```
**Wynik próby:** pakiety potwierdzone: **Django 6.1.1**, **Wagtail 8.0.0**, **Celery 5.6.3**,
**Django REST Framework 3.18.1** — pełny, spójny, aktualny stos w jednym środowisku, gotowy bez
żadnej dodatkowej instalacji.

### 4.2 `django-admin --version` i `startproject`
```bash
django-admin --version
django-admin startproject projekt
```
**Wynik próby:** `6.1.1`; `startproject` **kod 0**, wygenerowana struktura: `manage.py`,
`projekt/settings.py`, `projekt/urls.py`, `projekt/wsgi.py`, `projekt/asgi.py` — kompletny szkielet
gotowy do `migrate` bez żadnej ręcznej edycji ustawień domyślnych.

### 4.3 `migrate` i `createsuperuser --noinput` — baza gotowa w kilka sekund
```bash
python-web manage.py migrate
DJANGO_SUPERUSER_PASSWORD=xxx python-web manage.py createsuperuser --noinput --username=admin --email=admin@example.com
```
**Wynik próby:** `migrate` zastosował poprawnie kilkanaście migracji wbudowanych aplikacji
(`admin`, `auth`, `contenttypes`, `sessions`) na domyślnej bazie SQLite; `createsuperuser --noinput`
(hasło z ZMIENNEJ ŚRODOWISKOWEJ `DJANGO_SUPERUSER_PASSWORD`, nie z argumentu — sekcja 5) →
`Superuser created successfully.` — konto administratora gotowe bez JAKIEJKOLWIEK interakcji,
kluczowe w piaskownicy bez terminala.

### 4.4 `manage.py check` — diagnostyka projektu bez uruchamiania serwera
```bash
python-web manage.py check
```
**Wynik próby:** `System check identified no issues (0 silenced)` — szybki, tani (nie wymaga
uruchomienia serwera ani bazy) pierwszy krok diagnostyczny po każdej zmianie konfiguracji projektu
klienta, zanim spróbuje się faktycznie serwować aplikację.

### 4.5 `gunicorn` — wersja i serwowanie rzeczywistej aplikacji Django
```bash
gunicorn --version
gunicorn projekt.wsgi:application --bind 127.0.0.1:18500 --workers=1
```
**Wynik próby:** `gunicorn (version 26.2.0)`; `curl` do `/` → **200**, do `/admin/` → **302**
(przekierowanie Django do strony logowania panelu administracyjnego — potwierdza, że panel
faktycznie zamontowany i chroniony logowaniem, nie tylko dostępny bez zabezpieczeń).

### 4.6 `granian` — wersja i serwowanie TEJ SAMEJ aplikacji przez inny silnik
```bash
granian --version
granian --interface wsgi projekt.wsgi:application --host 127.0.0.1 --port 18501
```
**Wynik próby:** `granian 2.8.3`; `curl` do `/` → **200** — DOKŁADNIE ta sama aplikacja Django
(ten sam katalog `projekt/`, zero zmian w kodzie) serwowana poprawnie przez completely inny silnik
(Rust zamiast czystego Pythona) — potwierdza, że zgodność WSGI obu serwerów jest realna, nie tylko
deklarowana; log startowy dodatkowo ostrzega o **512 wątkach Pythona** jako domyślnej konfiguracji
("quite high compared to the number of CPU cores available") — warto świadomie ograniczyć przez
`backpressure` na produkcji, nie zostawiać wartości domyślnej bez namysłu.

### 4.7 `wagtail start` — szkielet CMS z panelem redakcyjnym
```bash
wagtail start wagtailsite
```
**Wynik próby:** `Creating a Wagtail project called wagtailsite using the default Wagtail
template` → `Success!` — struktura z gotowymi aplikacjami `home/`/`search/`, `Dockerfile`,
`requirements.txt` — Wagtail generuje projekt GOTOWY też do konteneryzacji od razu, nie tylko surowy
kod Django.

### 4.8 Wagtail — migracja i serwowanie panelu redakcyjnego
```bash
python-web manage.py migrate
gunicorn wagtailsite.wsgi:application --bind 127.0.0.1:18502
```
**Wynik próby:** migracja zastosowała dodatkowo kilkanaście migracji WŁASNYCH Wagtaila
(`wagtailusers.0006`...`0015` — profil użytkownika, motyw, kontrast, skróty klawiszowe panelu —
znacznie więcej niż samo Django, bo Wagtail dokłada cały system CMS); `curl` do `/` → **200** —
strona powitalna Wagtail faktycznie renderuje się na tym samym mechanizmie WSGI co zwykły Django.

### 4.9 `celery` — wersja i potwierdzona pułapka: broker Redis wymaga dodatkowego pakietu
```bash
celery --version
# broker_url = "redis://127.0.0.1:PORT/0"  ->  worker startuje, ale przy pierwszym zadaniu:
```
**Wynik próby:** `5.6.3 (recovery)`; próba użycia brokera `redis://` zakończyła się błędem workera
`AttributeError: 'NoneType' object has no attribute 'Redis'` w `kombu/transport/redis.py` —
**potwierdzona pułapka: pakiet Pythona `redis` (kliencki, nie sam serwer Valkey) NIE jest
zainstalowany w tym środowisku** — transport Redis/Valkey Celery wymaga go jawnie; bez dodawania
zależności spoza `/danaco/programy` (niedozwolone), zamiast tego użyj brokera `filesystem://`
(przepisy 4.10–4.11), który działa z samym Celery bez niczego dodatkowego.

### 4.10 `celery` z brokerem `filesystem://` — potwierdzona DRUGA pułapka: dwa foldery muszą być tym samym
```python
app.conf.broker_transport_options = {"data_folder_in": "in", "data_folder_out": "out", ...}
```
**Wynik próby:** worker wystartował poprawnie (`Connected to filesystem://localhost//`), zadanie
wysłane klientem (`dodaj.delay(3,4)`) — plik komunikatu (`*.celery.msg`, 948 B) faktycznie trafił do
folderu `out/`, ALE worker nasłuchiwał na folderze `in/` — **`.get(timeout=10)` zawiesił się i
przekroczył czas**. **Potwierdzona pułapka:** `data_folder_in` (skąd KONSUMENT/worker czyta) i
`data_folder_out` (dokąd PRODUCENT/klient pisze) to RÓŻNE role tej samej pary ustawień — dla
prostego scenariusza jedna maszyna/jeden proces trzeba ustawić OBIE opcje na TEN SAM katalog,
inaczej wiadomości producenta nigdy nie dotrą do konsumenta mimo poprawnego połączenia obu stron.

### 4.11 `celery` z brokerem `filesystem://` — pełny, poprawiony sukces end-to-end
```python
app.conf.broker_transport_options = {"data_folder_in": "kolejka", "data_folder_out": "kolejka", "data_folder_processed": "processed"}
app.conf.result_backend = "file://results"
```
**Wynik próby:** `dodaj.delay(3, 4).get(timeout=10)` → **`WYNIK: 7`** — log workera potwierdza
`Task zadania.dodaj[...] received` i `succeeded in 0.0002s: 7` — pełny, realny cykl: publikacja
zadania → odebranie przez workera → wykonanie → zapis wyniku → odczyt wyniku przez klienta,
CAŁKOWICIE offline, bez Redis/RabbitMQ/Valkey jako osobnej usługi — wystarczające do testowania
logiki zadań w tle klienta przed wdrożeniem prawdziwego brokera na produkcji.

### 4.12 `extruct` — pełna ekstrakcja danych strukturalnych z realnej strony
```bash
extruct http://127.0.0.1:18510/strona.html
```
**Wynik próby:** poprawny JSON z pięcioma kategoriami danych: `json-ld` (obiekt Schema.org
`Product`/`Offer` z ceną i walutą — dokładnie to, co wpisano w znaczniku `<script type=
"application/ld+json">`), `opengraph` (`og:title`), `rdfa` (ta sama wartość `og:title` wykryta
DODATKOWO jako RDFa przez wspólną przestrzeń nazw `http://ogp.me/ns#`), `microdata`/`microformat`
puste (nie użyte w tej stronie testowej), `"status": "200 OK"` — jeden przebieg wyciąga WSZYSTKIE
powszechne formaty metadanych SEO/danych strukturalnych naraz, przydatne przy audycie strony klienta
pod kątem gotowości na rich snippets w wynikach wyszukiwania.

### 4.13 `extruct --syntaxes` — zawężenie do jednego formatu
```bash
extruct http://127.0.0.1:18510/strona.html --syntaxes json-ld
```
**Wynik próby:** wynik zawiera WYŁĄCZNIE klucz `json-ld` (bez `opengraph`/`rdfa`/`microdata`/
`microformat` widocznych w przepisie 4.12) — przydatne przy audycie zorientowanym na JEDEN,
konkretny format (np. tylko JSON-LD wymagany przez konkretną integrację klienta), krótszy i szybszy
do przetworzenia programowo niż pełny wynik ze wszystkimi pięcioma kategoriami.

### 4.14 Potwierdzona pułapka: `extruct` przyjmuje TYLKO adres URL, nie ścieżkę pliku
```bash
extruct strona.html   # BLAD
extruct http://127.0.0.1:PORT/strona.html   # OK, przepis 4.12
```
**Wynik próby:** próba z samą nazwą pliku lokalnego kończy się `requests.exceptions.MissingSchema:
Invalid URL 'strona.html': No scheme supplied` — CLI `extruct` (w przeciwieństwie do niektórych
innych narzędzi tej rodziny) wywołuje `requests.get(url)` na podany argument BEZPOŚREDNIO, bez
sprawdzania czy to ścieżka lokalna — dla analizy pliku HTML z dysku klienta zawsze najpierw
wystaw go przez tymczasowy `python3 -m http.server` (jak w przepisach 4.12–4.13), nie próbuj podać
ścieżki wprost.

### 4.6b `granian --interface asgi` — drugi protokół serwowania tej samej aplikacji Django
```bash
granian --interface asgi projekt.asgi:application --host 127.0.0.1 --port 18530
```
**Wynik próby:** `curl` do `/` → **200**; log ostrzega `ASGI Lifespan errored, continuing without
Lifespan support (to avoid Lifespan completely use "asginl" interface)` — Django wygenerowany przez
`startproject` (przepis 4.2) nie implementuje protokołu ASGI Lifespan domyślnie, ale `granian`
POPRAWNIE wykrywa to i kontynuuje działanie z ostrzeżeniem zamiast awarii — potwierdza, że `granian`
(w przeciwieństwie do `gunicorn`, który obsługuje wyłącznie WSGI) serwuje TĘ SAMĄ aplikację przez
DWA różne protokoły (`wsgi` przepis 4.6, `asgi` tutaj) zmieniając tylko jedną flagę `--interface` i
wskazując inny moduł wejściowy (`asgi:application` zamiast `wsgi:application`) — istotne przy
migracji projektu klienta w stronę funkcji asynchronicznych Django (`async def` widoki, WebSockety)
bez zmiany samego serwera.

## 5. Jakość, wydajność, limity, pułapki

- **Zawsze `python-web`/`python-web manage.py`, NIGDY zwykły `python3`/`python`** — systemowy
  interpreter nie ma Django/Wagtail/Celery/DRF zainstalowanych; pomylenie tej jednej litery
  polecenia to najczęstsza przyczyna `ModuleNotFoundError` przy pracy z tą paczką (potwierdzone w
  tej sesji przy pierwszej, błędnej próbie użycia bare `python3` do testu Celery).
- **`createsuperuser --noinput` wymaga hasła przez ZMIENNĄ ŚRODOWISKOWĄ**
  `DJANGO_SUPERUSER_PASSWORD`, nie przez flagę wiersza poleceń (przepis 4.3) — brak tej zmiennej
  kończy się błędem mimo poprawnych innych argumentów.
- **Broker Celery `redis://` niedostępny bez dodatkowego pakietu pip** (przepis 4.9) — zawsze
  `filesystem://` do testów w tym środowisku, z OBOMA folderami `data_folder_in`/`_out` identycznymi
  (przepis 4.10/4.11).
- **`wagtail`/Django migracje potrafią być liczne** (Wagtail dokłada kilkanaście migracji własnych,
  przepis 4.8) — dla dużego, realnego projektu klienta `migrate` może zająć zauważalnie więcej niż
  ułamek sekundy z tej minimalnej próby testowej.
- **Zawsze zatrzymaj serwer WSGI** (`gunicorn`/`granian`/`manage.py runserver`) `kill`-em przed
  końcem zadania — identyczna zasada jak przy `hugo server`/`wp-playground`/`node24-i-ghost`.

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **`caddy`** — odwrotne proxy terminujące HTTPS przed `gunicorn`/`granian` w produkcji u klienta,
  analogicznie do wzorca opisanego w skillach `frankenphp`/`node24-i-ghost`.
- **`valkey-server`** (skill osobny) — prawdziwy broker Celery na produkcji zamiast
  `filesystem://` testowego z tej sesji; wymaga jednak pakietu klienckiego `redis`/`valkey` w
  środowisku Pythona (sekcja 5) — sprawdź dostępność przed obietnicą klientowi.
- **`postgresql-narzedzia-cli`** (skill osobny) — dla produkcyjnej bazy danych zamiast domyślnego
  SQLite użytego w tej sesji do szybkich testów.
- **`extruct`** samo w sobie łączy się dobrze z `kontrola-jakosci-stron-web`/`seo-tresc` (skille
  osobne) jako element szerszego audytu SEO strony klienta.
- **Weryfikacja wyniku:** kod HTTP przez `curl` (200 = działa, 302 na `/admin/` = panel poprawnie
  chroniony logowaniem), `manage.py check` jako szybka bramka przed uruchomieniem serwera, log
  workera Celery (`received`/`succeeded`) jako potwierdzenie realnego przetworzenia zadania, nie
  tylko jego wysłania.

## 7. Licencja

Django (BSD-3-Clause), Wagtail (BSD-3-Clause), Celery (BSD-3-Clause), gunicorn (MIT), granian
(MIT), Django REST Framework (BSD-3-Clause), extruct (BSD/Apache zależnie od wersji) — wszystkie bez
ograniczeń użycia komercyjnego. Sprawdzaj licencje DODATKOWYCH pakietów PyPI instalowanych dla
konkretnego projektu klienta osobno, ta lista dotyczy tylko narzędzi wymienionych w tym skillu.

## Polecenie flask

`flask` (Flask 3.1.3, Werkzeug 3.1.7, `/danaco/programy/bin/flask`) to CLI Flaska z osobnego środowiska Pythona – dostępne są w nim tylko pakiety tego środowiska (bez własnych zależności projektu). Nadaje się do małych aplikacji, serwera deweloperskiego i poleceń własnych; większe aplikacje z własnymi zależnościami uruchamia się w środowisku projektu.

| Wywołanie | Znaczenie |
|---|---|
| `flask --app app run --debug --port 5000` | serwer deweloperski z przeładowaniem (adres tylko lokalny) |
| `flask --app plik routes` | tabela tras aplikacji |
| `flask --app plik shell` | powłoka z kontekstem aplikacji |
| `flask --version` | wersje Pythona, Flaska i Werkzeug |

Bez `--app` (albo zmiennej `FLASK_APP`, pliku `app.py` lub `wsgi.py` w bieżącym katalogu) polecenie kończy się komunikatem „Could not locate a Flask application”. Próba: dla pliku z jedną trasą `/` polecenie `routes` wypisało trasy `i` i `static`. Tryb `--debug` uruchamia debugger dostępny z przeglądarki – nie wolno go wystawiać poza `127.0.0.1`.
