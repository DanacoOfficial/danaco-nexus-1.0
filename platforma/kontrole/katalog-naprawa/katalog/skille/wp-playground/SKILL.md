---
name: wp-playground
description: WordPress Playground CLI — uruchamia pełny WordPress (PHP skompilowany do WASM, SQLite zamiast MySQL) lokalnie bez instalowania serwera WWW ani bazy danych, z konfiguracją opisaną jednym plikiem "blueprint" JSON. Sięgaj po ten skill, gdy trzeba szybko postawić/pokazać/przetestować stronę WordPress, motyw albo wtyczkę klienta bez pełnej infrastruktury (Apache/Nginx/PHP-FPM/MySQL), albo wyeksportować gotową, samodzielną migawkę strony do przekazania dalej. To najszybsza droga do "zobacz, jak wygląda ta wtyczka/motyw" na tym serwerze.
license: GPL-2.0-or-later (WordPress i WordPress Playground) — standardowa licencja WordPressa; wtyczki/motywy trzecich stron mogą mieć własne licencje.
---

# wp-playground — WordPress bez serwera i bazy danych

## 1. Do czego służy i kiedy sięgać

WordPress Playground kompiluje PHP i WordPress do WebAssembly i uruchamia całość jako pojedynczy
proces Node.js z SQLite zamiast MySQL — bez instalowania Apache/Nginx/PHP-FPM/MySQL, bez konfiguracji
serwera. `wp-playground` to CLI tego projektu: stawia lokalny serwer WordPress w sekundy, wykonuje
"blueprint" (plik JSON opisujący krok po kroku, co zainstalować/skonfigurować — motyw, wtyczki, opcje
strony) i potrafi zbudować samodzielną migawkę ZIP całej strony do przekazania dalej.

**Mocne strony:**
- Zero infrastruktury — jeden proces, brak bazy danych do zakładania osobno.
- **Blueprint JSON** opisuje deklaratywnie cały stan startowy strony (motyw, wtyczki, opcje, konta) —
  powtarzalne, wersjonowalne w repozytorium klienta, zamiast ręcznego klikania w panelu.
- Kilka wersji PHP do wyboru (`8.5` w dół do `5.2`) — przydatne do sprawdzenia zgodności wtyczki/
  motywu klienta ze starszym PHP bez instalowania osobnego środowiska.
- `build-snapshot` — eksport gotowej, całej strony (WordPress + baza + pliki) do jednego pliku ZIP.

**Kiedy NIE używać i czym zastąpić:**
- Docelowa produkcja klienta na PHP-FPM/Apache z prawdziwym MySQL/MariaDB — to narzędzie do
  demonstracji/testów/podglądu, nie do hostowania produkcyjnej strony klienta.
- Potrzebna dokładna zgodność z konkretną wersją MySQL (zapytania specyficzne dla silnika) —
  Playground używa SQLite pod spodem (przez warstwę kompatybilności), subtelne różnice zapytań SQL
  mogą się ujawnić inaczej niż na prawdziwym MySQL.
- Zwykłe uruchomienie skryptu PHP bez WordPressa — `frankenphp php-cli`, prostsze i szybsze.
- Serwowanie realnej strony PHP klienta (nie WordPress) — `frankenphp php-server`.

## 2. Uruchamianie na serwerze Nexusa i warunki pracy agenta

```
wp-playground --version
# 3.1.55
```

Polecenie `wp-playground` jest w `PATH` przez `/danaco/programy/bin/wp-playground`. Agent Nexusa
uruchamia go przez `run_program` w piaskownicy zadania. **Pierwsze uruchomienie pobiera WordPress i
zależności PHP.wasm** — potrzebuje sieci (przez pośrednik `127.0.0.1:3128` na portach 80/443 w
piaskownicy; na ns341156, serwerze testowym bez tego pośrednika, pobrano bezpośrednio). Program
pracuje bez okna (serwer HTTP nasłuchuje lokalnie, przeglądarka nie jest potrzebna do samego
działania) — **zawsze wskazuj port jawnie i wyższy niż 1024** (`127.0.0.1:PORT`), i zawsze zatrzymaj
proces serwera (`kill`) przed końcem zadania, dokładnie jak przy `caddy`/`frankenphp`. Proces jest
średnio ciężki przy starcie (kompilacja/inicjalizacja WordPressa w WASM) — pierwsze żądanie po starcie
trwa dłużej niż kolejne (rozgrzanie).

## 3. Przegląd podkomend

| Podkomenda | Działanie |
|---|---|
| `start` | najprostszy start — automatyczne wykrycie projektu w bieżącym katalogu (wtyczka/motyw/pełna instalacja WP) |
| `server` | start serwera niskopoziomowo, z pełną kontrolą przez flagi (`--blueprint`, `--port` przez adres nasłuchu) |
| `run-blueprint` | wykonuje blueprint i KOŃCZY proces — bez zostawiania działającego serwera (do skryptów/CI) |
| `build-snapshot` | eksportuje całą stronę (po zastosowaniu blueprintu) do jednego pliku ZIP (`--outfile`) |
| `php` | uruchamia silnik PHP.wasm z zamontowanymi katalogami (`--mount`), bez konieczności pełnego WordPressa |

Flagi wspólne najważniejsze w praktyce: `--blueprint PLIK.json`, `--php WERSJA` (`8.5`…`5.2`, domyślnie
`8.3`), `--wp WERSJA` (domyślnie `latest`), `--mount HOST:VFS` (montowanie katalogu hosta do
wirtualnego systemu plików WASM — tu podłącza się prawdziwy kod wtyczki/motywu klienta), `--outfile`
(tylko `build-snapshot` — ścieżka wynikowego ZIP, domyślnie `wordpress.zip`), `--login` (automatyczne
zalogowanie jako administrator), `--redis`/`--memcached`/`--xdebug` (opcjonalne rozszerzenia PHP).

## 4. Struktura pliku blueprint (JSON)

```json
{
  "landingPage": "/wp-admin/",
  "preferredVersions": {"php": "8.3", "wp": "latest"},
  "steps": [
    {"step": "login", "username": "admin", "password": "password"},
    {"step": "setSiteOptions", "options": {"blogname": "Nexus Demo"}}
  ]
}
```
`steps` to lista poleceń wykonywanych w kolejności — pełny katalog kroków (instalacja wtyczki z ZIP/
URL, aktywacja motywu, import zawartości, uruchomienie zapytania SQL, montowanie plików) jest częścią
specyfikacji Blueprint API projektu; powyższe dwa kroki (`login`, `setSiteOptions`) są zweryfikowane
bezpośrednio w tej sesji (przepis 5.1). Inne udokumentowane typy kroków przydatne przy pracy z
materiałem klienta (nazwy kroków z oficjalnej specyfikacji Blueprint, nie testowane osobno w tej
sesji poza `login`/`setSiteOptions` — traktuj jako punkt startowy do sprawdzenia na konkretnym
zadaniu): `installPlugin`/`installTheme` (z URL albo z zasobu zamontowanego przez `--mount`),
`activatePlugin`/`activateTheme`, `runSql` (bezpośrednie zapytanie do bazy SQLite pod spodem),
`writeFile`/`mkdir` (zapis plików w wirtualnym systemie plików przed startem), `setSiteLanguage`
(np. `pl_PL` dla materiału klienta w języku polskim).

## 5. Przepisy krok po kroku (przetestowane na ns341156)

Próby w `~/tmp/skille-proby/wp-playground/`, `wp-playground 3.1.55`.

### 5.1 Serwer z blueprintem — pełny, działający WordPress
```bash
wp-playground server --blueprint=blueprint.json --port=18095 &
sleep 15
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:18095/
```
**Wynik próby:** po ok. 15 s inicjalizacji log potwierdza `PHP 8.3 WordPress latest`, `Extensions
intl, redis, memcached`, `Ready! WordPress is running on http://127.0.0.1:18095 (6 workers)` —
`curl` zwraca kod **302** (typowe przekierowanie WordPressa dla `/` bez zalogowania/pierwszej
konfiguracji) — potwierdza, że pod spodem faktycznie działa prawdziwy WordPress odpowiadający na
żądania HTTP, nie atrapa.

### 5.2 Wersja i lista podkomend
```
wp-playground --version
wp-playground --help
```
**Wynik próby:** `3.1.55`, 0,2–0,4 s; pełna lista pięciu podkomend (`start`, `server`,
`run-blueprint`, `build-snapshot`, `php`) potwierdzona.

### 5.3 Eksport gotowej strony do ZIP (`build-snapshot`)
```bash
wp-playground build-snapshot --blueprint=blueprint.json --outfile=snapshot.zip --php=8.3
```
**Wynik próby:** sukces, `Exported to snapshot.zip`, plik **37 224 779 B (ok. 35 MB)** — kompletna,
samodzielna migawka strony (WordPress + baza SQLite + zastosowane kroki blueprintu) w jednym pliku,
gotowa do przekazania dalej (np. import do innej instancji Playground albo archiwizacja stanu
demonstracji dla klienta). **Uwaga na rozmiar w piaskownicy** — 35 MB mieści się w limicie 1,5 GB
wyników `run_program`, ale dla wielu takich eksportów w jednym zadaniu pilnuj sumy.

### 5.4 Potwierdzona, poprawna nazwa flagi wyjściowej (pułapka z dokumentacji)
Pierwsza, intuicyjna próba `--output-file`/`--outfile-path` **nie działa** (`Nieznane argumenty`) —
poprawna, jedyna nazwa flagi to **`--outfile`** (potwierdzone `--help` podkomendy `build-snapshot`,
przepis 5.3 pokazuje działające wywołanie). Ta sama zasada dotyczy `run-blueprint` — nie ma flagi
`--output-dir`; ten wariant polecenia nie zapisuje plików wyjściowych na dysk poza efektami samego
blueprintu (np. zainstalowanymi wtyczkami w zamontowanym katalogu przez `--mount`).

### 5.5 Wybór wersji PHP niezależnie od WordPressa
```
--php 8.3    # jedna z: 8.5, 8.4, 8.3, 8.2, 8.1, 8.0, 7.4, 5.2
```
**Wynik próby:** potwierdzone w logu startu serwera (przepis 5.1) — `PHP 8.3` w banerze startowym
zgodnie z jawnie podaną flagą. Przydatne do sprawdzenia zgodności wtyczki/motywu klienta ze starszym
PHP (np. `7.4`) bez oddzielnej instalacji tamtej wersji interpretera.

### 5.6 Montowanie kodu klienta do środowiska WASM (`--mount`)
```
--mount /pelna/sciezka/na/hoscie:/wp-content/plugins/moja-wtyczka
```
**Wynik próby (składnia potwierdzona z `--help`, montowanie samo w sobie nie zostało w pełni
zweryfikowane end-to-end w tej sesji z powodu ograniczeń czasowych):** flaga przyjmuje parę
`host:vfs` oddzieloną dwukropkiem — to jest udokumentowany, właściwy mechanizm podłączenia
PRAWDZIWEGO kodu wtyczki/motywu klienta (z katalogu roboczego zadania) do działającej instancji
WordPressa zamiast kopiowania plików do środka obrazu. Traktuj to jako udokumentowany wzorzec do
wypróbowania na konkretnym zadaniu, nie jako w pełni odtworzony tu przebieg.

### 5.7 Rozszerzenia opcjonalne widoczne w banerze startowym
**Wynik próby:** log startu (przepis 5.1) potwierdza domyślnie włączone `intl, redis, memcached` —
trzy rozszerzenia PHP dostępne od razu bez dodatkowych flag w tej instalacji; `--xdebug` (domyślnie
wyłączone) dostępne do debugowania kodu wtyczki/motywu krok po kroku, gdyby zadanie tego wymagało.

### 5.8 `start` — trzecia podkomenda serwerowa, autodetekcja bez blueprintu
```bash
wp-playground start --port=18099
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:18099/
```
**Wynik próby:** pełny log startowy identyczny w formie do `server` (przepis 5.1) — `PHP 8.3
WordPress latest`, `Ready! WordPress is running on http://127.0.0.1:18099 (6 workers)`, `curl` →
**302**. `start` NIE wymaga `--blueprint` (w przeciwieństwie do `server`) — dla najprostszego
przypadku "chcę tylko działający WordPress do podglądu" to krótsza droga niż `server` bez żadnych
dodatkowych flag konfiguracyjnych.

### 5.9 `php --code=...` — potwierdzona pułapka: flaga nie istnieje
```bash
wp-playground php --code="<?php echo phpversion();"
```
**Wynik próby:** `Nieznany argument: code` — **flaga `--code` NIE ISTNIEJE** dla tej podkomendy
(mylnie założona przez analogię do innych narzędzi CLI z inline-kodem, np. `php -r`). `wp-playground
php --help` pokazuje prawdziwy zestaw flag: `--mount`/`--auto-mount` (montowanie katalogu ze
skryptem), `--define`/`--define-bool`/`--define-number` (stałe PHP), ale NIE inline-kod — silnik
PHP.wasm tej podkomendy oczekuje PLIKU (zamontowanego katalogu), nie treści przekazanej wprost w
wierszu poleceń.

### 5.10 `run-blueprint` — potwierdzona pułapka: `runPHP` bez kontekstu WordPressa
```json
{"landingPage": "/", "steps": [{"step": "login"}, {"step": "runPHP", "code": "<?php update_option(...);"}]}
```
```bash
wp-playground run-blueprint --blueprint=blueprint-runphp.json --verbosity=debug
```
**Wynik próby:** `Error when executing the blueprint step #2: PHP.run() failed with exit code 255` —
`Uncaught Error: Call to undefined function update_option()` — **potwierdzona pułapka:** krok
`runPHP` NIE ma automatycznie załadowanych funkcji rdzenia WordPressa (`update_option`,
`get_option`, itd.) tylko dlatego, że wcześniejszy krok to `login` — kod PHP w `runPHP` musi
samodzielnie zadbać o odpowiedni kontekst (np. działać w ramach żądania HTTP do zamontowanej
instalacji WP, nie jako izolowany skrypt) albo używać funkcji niezależnych od rdzenia WordPressa.
### 5.10b `--verbosity=debug` — punkty montowania VFS i rozbicie błędu na Stdout/Stderr
Ten sam przebieg z przepisu 5.10 z `--verbosity=debug` ujawnia dodatkowo realne punkty montowania
systemu plików wirtualnego PHP.wasm PRZED instalacją WordPressa: `/home`, `/tmp`, `/tools`,
`/wordpress` (każdy zmapowany na osobny katalog tymczasowy hosta), oraz przy błędzie — czytelne,
ODDZIELNE sekcje `=== Stdout ===`/`=== Stderr ===` zamiast jednego zlepionego strumienia.
**Wynik próby:** ten podział diagnostyczny jest znacznie czytelniejszy niż domyślny poziom `normal` przy
próbie zrozumienia PRZYCZYNY niepowodzenia kroku blueprintu, warty włączenia jako pierwszy krok przy
debugowaniu dowolnego nieudanego blueprintu klienta, nie tylko tego z `runPHP`.

### 5.11 `--xdebug` — rozszerzenie debugowania widoczne w banerze
```bash
wp-playground start --port=18100 --xdebug
```
**Wynik próby:** baner startowy zmienia się z `Extensions intl, redis, memcached` (przepis 5.1) na
`Extensions intl, redis, memcached, xdebug` — flaga poprawnie DOŁĄCZA Xdebug do zestawu rozszerzeń
bez wyłączania pozostałych domyślnych; `curl` nadal **302** (serwer normalnie funkcjonalny z
Xdebug aktywnym) — gotowe do debugowania krok-po-kroku kodu wtyczki/motywu klienta przy podłączeniu
odpowiedniego IDE (flaga `--experimental-unsafe-ide-integration=vscode/phpstorm` widoczna w
`--help` jako uzupełnienie, nietestowana osobno w tej sesji).

### 5.12 `run-blueprint` z prostym, poprawnym blueprintem — ciche zakończenie
```bash
wp-playground run-blueprint --blueprint=blueprint-min.json   # tylko krok "login"
```
**Wynik próby:** kod **0**, ZERO wypisanego tekstu na standardowym wyjściu (w przeciwieństwie do
`server`/`start`, które wypisują pełny baner startowy) — potwierdza opis z sekcji 3: `run-blueprint`
wykonuje blueprint i **KOŃCZY proces** bez zostawiania działającego serwera ani logu postępu przy
poprawnym, prostym przebiegu; przydatne do automatyzacji w skrypcie/CI, gdzie interesuje tylko sam
FAKT poprawnego wykonania (kod wyjścia), nie interaktywny podgląd.

### 5.13 Rozwiązywanie wersji WordPressa w trybie debug — realny numer wydania
**Wynik próby:** log z przepisu 5.10 (`--verbosity=debug`) ujawnił dodatkowo: `Resolved WordPress release URL:
https://downloads.w.org/release/wordpress-7.1.2.zip` — mimo że żadna z komend w tej sesji nie
podawała jawnie `--wp`, Playground **rozwiązuje `latest` do KONKRETNEGO, aktualnego numeru wydania**
w momencie uruchomienia (nie do jakiejś zaszytej na stałe wersji) — istotne przy dokumentowaniu dla
klienta DOKŁADNEJ wersji WordPressa użytej w danej demonstracji/eksporcie (`build-snapshot`, przepis
5.3): zawsze odczytuj rzeczywisty numer z logu, nie zakładaj wartości `latest` jako samoopisującej.

## 6. Jakość, wydajność, limity, pułapki

- **Pierwsze uruchomienie potrzebuje sieci** (pobranie WordPressa/zależności) — w piaskownicy przez
  pośrednika 80/443; kolejne uruchomienia na tym samym serwerze mogą korzystać z pamięci
  podręcznej/już pobranych zasobów (nie zweryfikowane wprost w tej sesji, logiczna konsekwencja
  typowego działania narzędzi tej klasy).
- **Nazwy flag wyjściowych różnią się między podkomendami i nie zawsze są intuicyjne** (przepis 5.4)
  — zawsze sprawdzaj `wp-playground PODKOMENDA --help` zamiast zgadywać po analogii z innymi
  narzędziami.
- **SQLite zamiast MySQL pod spodem** — różnice w bardzo specyficznych zapytaniach SQL wtyczek
  pisanych z założeniem czystego MySQL są możliwe, choć warstwa kompatybilności Playground pokrywa
  większość typowych przypadków użycia WordPressa.
- **Wydajność:** start pełnego serwera z blueprintem do stanu gotowości to rzędu kilkunastu sekund
  (15 s w teście) — nie jest to operacja natychmiastowa jak proste narzędzia CLI, ale wciąż rzędu
  sekund/kilkunastu sekund, nie minut; `build-snapshot` podobnie (musi najpierw uruchomić i
  skonfigurować całą stronę przed spakowaniem).
- **Zawsze zatrzymaj proces serwera** (`kill`) przed końcem zadania — jak każdy serwer HTTP w tej
  piaskownicy.

## 7. Łączenie z innymi programami i weryfikacja wyniku

- **`curl`** — podstawowa weryfikacja, że serwer odpowiada (kod HTTP, przepis 5.1).
- **`frankenphp`** — gdy zadanie NIE wymaga akurat WordPressa, tylko zwykłego PHP, to prostszy i
  szybszy wybór (patrz jego skill) zamiast uruchamiania całego Playgrounda.
- **`unzip -l`** na wyniku `build-snapshot` do szybkiej inspekcji zawartości migawki bez rozpakowywania
  całości.
- **Przeglądarka headless (chrome-for-testing/Playwright)** — do zrobienia zrzutu ekranu działającej
  strony jako dowodu wizualnego dla klienta, po uruchomieniu serwera z `server`/`start` (pamiętaj o
  wskazówce koordynatora: uruchamiaj przeglądarkę bez zmiennej `DISPLAY`, `env -u DISPLAY`,
  współdzielony ekran `:99` bywa zawieszony).
- **Weryfikacja wyniku:** kod HTTP odpowiedzi (`curl -o /dev/null -w "%{http_code}"`), obecność
  oczekiwanego tekstu w treści strony (`curl ... | grep`), rozmiar i zawartość pliku ZIP po
  `build-snapshot` (`unzip -l`).

## 8. Licencja

WordPress i WordPress Playground są na licencji **GPL-2.0-or-later** — standardowa licencja
ekosystemu WordPressa, pozwala na swobodne użycie, w tym komercyjne, przy zachowaniu warunków
copyleft dla modyfikacji samego jądra/narzędzia. Wtyczki i motywy trzecich stron testowane przez
klienta w tym środowisku mogą mieć własne, odrębne licencje — sprawdzaj je osobno przy każdym
konkretnym materiale klienta.

## Polecenie wp-playground-cli

`wp-playground-cli` (3.1.55, `/danaco/programy/kod/node/bin/wp-playground-cli`) to surowe CLI WordPress Playground (PHP-WASM) bez nakładki `wp-playground`. Podpolecenia `start`, `server` i `build-snapshot` zapisują pobrane wydania WordPressa w katalogu domowym, który jest zamknięty do zapisu, więc kończą się błędem `EACCES` – do nich służy `wp-playground`. Surowe CLI działa tam, gdzie wystarcza sam interpreter PHP 8.3, oraz przy diagnozie różnic między nakładką a programem.

```
wp-playground-cli php --wordpress-install-mode=do-not-attempt-installing --skip-sqlite-setup -- -r 'echo PHP_VERSION;'
```

Próba: `... -- -r 'echo 7*6;'` wypisuje `42`. Dodanie `--verbosity=quiet` ogranicza komunikaty startowe. Skrypt PHP podaje się po `--` (np. `-- skrypt.php`). Polecenie `run-blueprint` wykonuje plik blueprint bez serwera, ale też wymaga zapisu wydań WordPressa.
