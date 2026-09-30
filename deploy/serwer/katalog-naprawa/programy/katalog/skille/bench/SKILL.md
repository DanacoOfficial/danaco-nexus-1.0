---
name: bench
description: frappe-bench 5.31.0 — zakłada i zarządza środowiskiem platformy Frappe (Python/MariaDB/Redis): klonuje framework Frappe, dodaje aplikacje (Frappe CRM, Helpdesk, ERPNext), tworzy witryny, uruchamia serwer deweloperski. Sięgaj po ten skill, gdy trzeba postawić CRM/Helpdesk/ERP dla klienta na platformie Frappe (nie mylić z gotowym Twenty CRM — skill `twenty-wzorzec` — inny stos technologiczny). Program zakłada środowisko Python (uv), klonuje repozytorium z GitHub (sieć przez pośrednika) i wymaga działającej MariaDB oraz Redis/Valkey per instancja — to jest praca na PROJEKT klienta (`bench init` w katalogu projektu), nie usługa stała na serwerze.
---

# bench (frappe-bench) — środowisko platformy Frappe: CRM, Helpdesk, ERPNext

## 1. Do czego służy, mocne strony, kiedy NIE używać

`bench` to narzędzie wiersza poleceń platformy Frappe: zakłada środowisko Python (venv), klonuje
framework `frappe` i dowolne aplikacje na nim oparte (Frappe CRM, Helpdesk, ERPNext, HR...), tworzy
„witryny” (site — jedna instancja logiczna z własną bazą danych) i zarządza ich cyklem życia (migracje,
backup, aktualizacje). Wersja na serwerze: **frappe-bench 5.31.0** (sprawdzone `bench --version`), Python
3.12.14 (CPython z `/danaco/programy/kod/python/interpretery/`), Node 24 (`node24`), yarn 1.x (przez
`corepack`).

**Mocne strony potwierdzone w próbach:**
- **`bench init` klonuje i przygotowuje kompletny szkielet w jednym poleceniu** — sprawdzone: framework
  `frappe` (branch `version-15`) sklonowany (`git clone --depth 1`), środowisko `uv venv` z pip 26.2.1,
  zależności zainstalowane, `Procfile`/`sites/common_site_config.json` wygenerowane automatycznie — cały
  cykl w jednym wywołaniu bez ręcznego składania kawałków.
- **`bench get-app` z lokalnej ścieżki jest BARDZO szybkie** — sprawdzone: dodanie aplikacji Frappe CRM
  z lokalnego katalogu `/danaco/programy/web/frappe-crm/program` (kopia wzorcowa już na serwerze, bez
  sieci) zajęło **4,3 s** (klon lokalny + `uv pip install -e` + `yarn install` frontendu Vue) — kontrast
  z klonowaniem z GitHub, które wymaga sieci przez pośrednika i jest wolniejsze.
- **Jeden format dla wielu aplikacji Frappe** — Frappe CRM, Helpdesk i ERPNext to wszystko aplikacje na
  tym samym frameworku; ten sam wzorzec `bench init` → `bench get-app` → `bench new-site --install-app`
  działa dla każdej z nich, tylko nazwa/URL repozytorium się zmienia.
- **Kopia wzorcowa Frappe CRM już na serwerze** — `/danaco/programy/web/frappe-crm/program` (v1.85.1) —
  patrz przepis 2 — daje instancję CRM bez czekania na klon frameworka `crm` z GitHub (framework `frappe`
  sam w sobie i tak trzeba sklonować przez `bench init`, ale APLIKACJĘ CRM już nie).

**Kiedy NIE używać / czym zastąpić:**
- **Gdy klient potrzebuje CRM bez frameworka enterprise Frappe** — rozważ `twenty-wzorzec` (Twenty CRM,
  stos TS/React/NestJS+PostgreSQL) — inna filozofia (lżejszy stos web), inne kompromisy; oba są w osobnych
  skillach, wybór zależy od potrzeb klienta (Frappe: głęboka integracja modułów ERP/HR/księgowość obok
  CRM; Twenty: czysty, modny CRM web).
- **Bez MariaDB dostępnej z prawem tworzenia baz** — `bench new-site` (tworzenie realnej witryny z bazą)
  wymaga MariaDB z kontem root/administratora bazy — na tym serwerze usługa MariaDB jest WYŁĄCZONA
  (włącza ją Operator, zgodnie z `programy -p mariadb`); własna, prywatna instancja MariaDB w katalogu
  próbnym **NIE ZADZIAŁA** w piaskownicy agenta — sprawdzone w tej próbie (patrz pułapka 3).
- **Do jednorazowego, prostego backendu bez potrzeby pełnego ekosystemu Frappe** — `bench init` ściąga
  cały framework (setki MB, zależności Pythona i Node) — jeśli potrzeba tylko prostego API, to przesada.

## 2. Uruchamianie na serwerze Nexusa (katalog domowy i PATH — WAŻNE)

```
bench --version    # 5.31.0
bench --help
```
Polecenie jest w PATH. **`bench` wymaga na PATH poleceń, których nazw sam narzuca** (nie da się tego
skonfigurować inaczej), a ich standardowe nazwy na serwerze Danaco są inne — to jest GŁÓWNA pułapka
tego programu:
- **`redis-server`** — bench oczekuje POLECENIA o tej nazwie; na serwerze silnik zgodny z Redis to
  **`valkey-server`** (`/danaco/programy/serwery/valkey/bin/valkey-server`). **Nie twórz dowiązania w
  `$HOME/bin`** (niezgodne z zasadą „nie pisz do `$HOME`") — utwórz je w katalogu roboczym ZADANIA i
  dopisz ten katalog na początek `PATH`:
  ```bash
  mkdir -p /sciezka/robocza/bin
  ln -sf "$(readlink -f /danaco/programy/bin/valkey-server)" /sciezka/robocza/bin/redis-server
  export PATH=/sciezka/robocza/bin:$PATH
  ```
- **`yarn`** (1.x, nie yarn 2+/Berry) — Frappe 15 wymaga akurat tej wersji; na serwerze aktywuje się przez
  `corepack enable --install-directory KATALOG_ROBOCZY/bin` — **ten sam problem, ta sama naprawa**: podaj
  WŁASNY katalog docelowy w projekcie, nie domyślny `$HOME/bin` (domyślne wywołanie `corepack enable`
  bez `--install-directory` pisze do `$HOME/bin` — sprawdzone w tej sesji, patrz podsumowanie na końcu
  zlecenia o rzeczach już utworzonych w `$HOME`).
- **`node`** w wersji 24 (Frappe 15 nie jest jeszcze przetestowany z najnowszym Node) —
  `/danaco/programy/kod/node24/program/bin` na PATH.

**Cache Pythona/npm** — ustaw `UV_CACHE_DIR` i `NPM_CONFIG_CACHE` na podkatalogi w
`/danaco/nexus/skille-robocze/bench/proby/` (albo katalog projektu), NIE domyślne (`$HOME/.cache/...`).

## 3. Przegląd opcji istotnych w praktyce

- `bench init PATH --frappe-branch version-15 --python /sciezka/do/python3.12 --skip-redis-config-
  generation --skip-assets --no-backups` — zakłada nowy bench. `--skip-assets` przyspiesza (bez budowy
  frontendu frameworka na starcie — potrzebne dopiero po dodaniu aplikacji z UI); `--no-backups` wyłącza
  cron backupu (niepotrzebny w próbie jednorazowej).
- `bench get-app NAZWA ŚCIEŻKA_ALBO_URL [--branch B] [--skip-assets] [--resolve-deps]` — dodaje aplikację
  do bencha; ścieżka LOKALNA (patrz przepis 2) jest dramatycznie szybsza niż URL GitHub.
- `bench new-site NAZWA --db-type mariadb --db-host HOST --db-root-username U --db-root-password P
  --admin-password P --install-app NAZWA_APLIKACJI` — tworzy witrynę z bazą i instaluje aplikację.
- `bench --site NAZWA set-config KLUCZ WARTOŚĆ` — zmiana konfiguracji jednej witryny (np. `time_zone
  Europe/Warsaw`).
- `bench serve --port PORT` — serwer deweloperski (Werkzeug) dla szybkiego podglądu, NIE do produkcji.
- `bench find ŚCIEŻKA` — odnajduje istniejące instalacje bencha rekurencyjnie w danej ścieżce.
- `bench config`, `bench restart`, `bench backup-all-sites`, `bench migrate-env` — zarządzanie istniejącą
  instalacją (nie testowane w tej próbie poza `bench find`, patrz przepis 4).

## 4. Przetestowane przepisy

Wszystkie próby w `/danaco/nexus/skille-robocze/bench/proby/` (katalog `frappe-bench/` — ok. 1,9 GB z
`node_modules`/`env`/klonem `frappe` — usunięty po zakończeniu pracy nad tym skillem, patrz sekcja 6).

### Przepis 1 — pełne środowisko od zera (`bench init`)
```bash
mkdir -p bin
ln -sf "$(readlink -f /danaco/programy/bin/valkey-server)" bin/redis-server
export PATH="$PWD/bin:/danaco/programy/kod/node24/program/bin:$PATH"
export UV_CACHE_DIR="$PWD/.cache/uv" NPM_CONFIG_CACHE="$PWD/.cache/npm"
corepack enable --install-directory "$PWD/bin"    # BRAKUJĄCY KROK: bez tego "yarn" nie istnieje w
                                                    # PATH (tylko corepack) i "bench init" pada na
                                                    # "yarn install" wewnętrznym — sprawdzone
bench init frappe-bench --frappe-branch version-15 \
  --python /danaco/programy/kod/python/interpretery/cpython-3.12-linux-x86_64-gnu/bin/python3.12 \
  --skip-redis-config-generation --skip-assets --no-backups
```
**Wynik próby:** klon `frappe` (`--depth 1`) + `uv venv --seed` + `uv pip install -e` frameworka + `yarn
install` (frontend frameworka) →
`SUCCESS: Bench frappe-bench initialized`. Czas: kilkadziesiąt sekund (zdominowany przez klon git przez
pośrednika sieciowego — sam `uv`/`yarn` to sekundy). Sprawdź: `sites/common_site_config.json` istnieje,
`apps/frappe` i `env/bin/python` istnieją. **Poprawka:** poprzednia wersja tego przepisu nie miała
wiersza `corepack enable` — bez niego w PATH jest tylko `corepack` (z `node24`), nie `yarn`
(sprawdzone: `command -v yarn` → nic, kod 127), a `bench init` woła `yarn install` bezwarunkowo przy
budowie zasobów frontendu Frappe → przepis się wywalał. Sprawdzone: `corepack enable
--install-directory KATALOG/bin` daje działający `yarn` (1.22.22, zgodnie z wymaganiem „yarn 1.x” z
sekcji 2) w tym samym katalogu `bin/`, już na `PATH`.

### Przepis 2 — dodanie aplikacji z LOKALNEJ kopii wzorcowej (szybkie, bez sieci)
```bash
cd frappe-bench
bench get-app crm /danaco/programy/web/frappe-crm/program --skip-assets
```
**Wynik próby:** **4,3 s** całkowicie (klon lokalny z ostrzeżeniem „--depth jest ignorowana w lokalnych
klonach”, `uv pip install -e apps/crm`, `yarn install` w `apps/crm` i `apps/crm/frontend`). Zakończone
komunikatem „Ignoring dependencies... to install dependencies use --resolve-deps” (bez `--resolve-deps`
bench NIE instaluje automatycznie zależności aplikacji z jej `pyproject.toml`/`requirements` — dodaj
`--resolve-deps` przy pierwszym realnym postawieniu instancji dla klienta, w tej próbie pominięto dla
szybkości diagnostycznej).

### Przepis 3 — próba `bench new-site` z prywatną MariaDB (BLOKADA, dokumentacja przyczyny)
```bash
mariadb-install-db --datadir=$PWD/mariadb/db --auth-root-authentication-method=normal
mariadbd --datadir=$PWD/mariadb/db --socket=$PWD/mariadb/run/mysqld.sock --port=13306 \
  --bind-address=127.0.0.1 --pid-file=$PWD/mariadb/run/mariadb.pid
```
**Wynik próby (BLOKADA):**
```
[ERROR] mariadbd: Can't create/write to file './ddl_recovery.log' (Errcode: 13 "Permission denied")
```
mimo że katalog docelowy (`$PWD/mariadb/db`, w katalogu roboczym zadania, własność `admin:admin`,
`drwxrwxr-x`) miał prawidłowe uprawnienia Unix — piaskownica agenta blokuje `mariadbd` na poziomie
polityki bezpieczeństwa serwera (podobny mechanizm do strażnika sekretów), niezależnie od uprawnień
plików. **Wniosek: `bench new-site` z realną bazą NIE DA SIĘ przetestować end-to-end w piaskownicy tego
agenta** — MariaDB na tym serwerze jest zarządzana WYŁĄCZNIE jako usługa systemowa włączana przez
Operatora (zgodnie z `programy -p mariadb`: „usluga wylaczona, wlacza Operator"). Do realnego postawienia
instancji dla klienta procedura z gotowego skilla `frappe-crm` (wydanie wzorcowe, sekcja 7) pozostaje
właściwym wzorcem — wykonuje ją Operator/proces z odpowiednimi uprawnieniami, nie agent w piaskownicy.

### Przepis 4 — odnajdywanie istniejących instalacji bencha
```bash
bench find /danaco/nexus/skille-robocze/bench/proby
```
**Wynik próby:** `/danaco/nexus/skille-robocze/bench/proby/frappe-bench found!` — natychmiastowe,
przydatne do sprawdzenia, czy w danym katalogu projektu klienta już istnieje jakaś instalacja bencha
przed próbą `bench init` (który inaczej mógłby nadpisać/skolidować).

### Przepis 5 — konfiguracja witryny (wzorzec, nie wykonany — zależny od przepisu 3)
```bash
bench --site crm.przyklad.pl set-config time_zone Europe/Warsaw
```
**Status:** wzorzec z dokumentacji Frappe/kopii wzorcowej `frappe-crm` — nie wykonany w tej sesji (brak
utworzonej witryny, patrz przepis 3). Zawsze ustaw strefę czasową na `Europe/Warsaw` dla klientów w
Polsce — domyślna strefa Frappe to UTC.

## 5. Jakość, wydajność, limity

- **`bench init`** — zdominowane przez czas klonu `frappe` z GitHub przez pośrednika (kilkadziesiąt
  sekund, zależnie od obciążenia sieci); sama instalacja `uv`/`yarn` frameworka to sekundy.
- **`bench get-app` z lokalnej ścieżki** — 4,3 s (sprawdzone) — używaj kopii wzorcowych z
  `/danaco/programy/web/` zawsze, gdy dostępne, zamiast klonować z GitHub ponownie.
- **`gunicorn_workers` w `common_site_config.json` jest automatycznie wyliczane z liczby rdzeni CPU** —
  sprawdzone: na serwerze z **32 rdzeniami** `bench init` wpisał **`gunicorn_workers: 65`** (typowa
  formuła `2×rdzenie+1`). **To jest NIEBEZPIECZNE na serwerze WSPÓŁDZIELONYM** — 65 procesów workerów
  Gunicorn dla JEDNEJ instancji projektu zjadłoby nieproporcjonalnie dużo pamięci/procesów. **Zawsze**
  po `bench init`, PRZED pierwszym `bench serve`/uruchomieniem produkcyjnym, obniż tę wartość ręcznie:
  ```bash
  bench config set-common-config -c gunicorn_workers 2
  ```
  (albo edytuj `sites/common_site_config.json` bezpośrednio) — 2–4 workery są rozsądne dla pojedynczej
  instancji projektu klienta na współdzielonym serwerze.
- **Rozmiar na dysku** — pełne `frappe-bench` z jedną aplikacją (`crm`) i frontendem to ok. 1,9 GB
  (`node_modules`, wenv Pythona, klon frameworka) — planuj miejsce na dysku PRZED `bench init` na
  projekcie klienta; sprzątaj próby testowe natychmiast po zakończeniu.

## 6. Pułapki i ich naprawa

1. **`redis-server`/`yarn` nie istnieją pod tymi nazwami na serwerze** — patrz sekcja 2: dowiązanie
   symboliczne + PATH w katalogu ROBOCZYM ZADANIA, nigdy w `$HOME/bin`.
2. **`gunicorn_workers: 65` domyślnie** — patrz sekcja 5, zawsze obniż przed użyciem produkcyjnym na
   współdzielonym serwerze.
3. **MariaDB prywatna w piaskownicy agenta nie startuje** (`Permission denied` na pliki DDL log mimo
   poprawnych uprawnień Unix) — patrz przepis 3; nie trać czasu na debugowanie uprawnień plików, to
   polityka bezpieczeństwa środowiska, nie błąd konfiguracji MariaDB.
4. **`bench get-app` bez `--resolve-deps` nie instaluje zależności Pythona aplikacji** — dodaj tę flagę
   przy realnym postawieniu instancji (w próbie pominięto dla szybkości, patrz przepis 2).
5. **`--depth` przy lokalnym klonie (`get-app` z lokalnej ścieżki) jest po cichu ignorowana** (ostrzeżenie
   git, nie błąd) — klon lokalny i tak jest szybki dzięki dowiązaniom sprzętowym systemu plików, nie
   przejmuj się tym ostrzeżeniem.

## 7. Łączenie z innymi programami serwera

- **`python (narzedzia)`/`uv`** — środowisko Pythona pod bencha; `uv` zarządza venv i instalacją pakietów
  znacznie szybciej niż `pip` bezpośrednio.
- **`node24`/`corepack`(yarn)** — budowa frontendu Vue aplikacji Frappe (CRM ma frontend w `apps/crm/
  frontend`, osobny `yarn install`/`yarn build`).
- **`valkey-server`** — pod nazwą `redis-server` w PATH (patrz sekcja 2) — cache i kolejka zadań Frappe.
- **`psql`/PostgreSQL** — Frappe domyślnie używa MariaDB, nie PostgreSQL; nie mylić z `twenty-wzorzec`
  (który używa PostgreSQL).
- **`frappe-crm`** (kopia wzorcowa, osobny program w `/danaco/programy/web/frappe-crm`) — źródło aplikacji
  CRM do `bench get-app` bez klonowania z GitHub (przepis 2) i pełna, już zweryfikowana procedura
  postawienia instancji produkcyjnej (`README.md` tego programu) — użyj jej jako podstawy przy realnym
  wdrożeniu dla klienta, ten skill (`bench`) dostarcza mechanikę samego narzędzia.
- **`systemctl`** — trzy procesy per instancja produkcyjna (gunicorn, worker, socketio) jako jednostki
  systemd projektu, zamiast `bench serve` (tylko dev).

## 8. Licencja

**Poprawka (sprawdzone wprost w plikach na tym serwerze — poprzednia treść błędnie podawała MIT dla
obu):**
- **`frappe-bench`** (samo narzędzie CLI używane w tym skillu) — **GPL-3.0-only**, sprawdzone w
  `frappe_bench-5.31.0.dist-info/METADATA` (pole `License-Expression: GPL-3.0-only`) w środowisku
  Pythona programu. Framework **Frappe** (aplikacja bazowa, osobny projekt od samego narzędzia
  `bench`) jest na licencji MIT — ale narzędzie `bench`, którym się go zarządza, nie jest.
- Aplikacje na Frappe mają własne licencje per projekt: **Frappe CRM — GNU AGPL v3** (sprawdzone: plik
  `LICENSE` w `/danaco/programy/web/frappe-crm/program`, nagłówek „GNU AFFERO GENERAL PUBLIC LICENSE
  Version 3” — NIE MIT), ERPNext — GPLv3 (nieweryfikowane ponownie w tej sesji, sprawdź przy wyborze
  konkretnej aplikacji dla klienta niezależnie). GPL-3.0/AGPLv3 mają inne wymagania dystrybucji niż
  MIT (m.in. AGPL wymaga udostępnienia źródeł też dla usługi sieciowej, nie tylko dystrybucji binarnej)
  — istotne przy budowaniu produktu dla klienta na tych komponentach, nie tylko przy samym
  administrowaniu instancją.
