---
name: newman
description: >-
  newman 6.2.2 — uruchamianie kolekcji Postmana z wiersza poleceń: żądania z testami pm.test,
  zmienne kolekcji i środowiska (-e, --env-var), iteracje sterowane danymi CSV/JSON (-d), foldery
  (--folder), skrypty przed żądaniem, raporty cli, junit i json, kod wyjścia 1 przy nieudanych
  asercjach. Użyj, gdy projekt lub klient ma kolekcję Postmana, a testy API mają działać w CI bez
  aplikacji Postman, oraz do regresji API po zmianach. Testy HTTP pisane od zera — hurl; testy
  generowane ze schematu OpenAPI — schemathesis; obciążenie — locust, k6.
---

# newman — kolekcje Postmana w wierszu poleceń

## 1. Do czego służy i kiedy sięgać

newman czyta kolekcję Postmana (JSON w formacie Collection v2.1), wykonuje żądania po kolei (także w
folderach), uruchamia skrypty JavaScript z sekcji `test` i `prerequest` (API `pm.*`) i raportuje
asercje. Jest to ten sam silnik co w aplikacji Postman, więc kolekcja napisana przez zespół lub klienta
działa bez zmian w CI.

Przykład z serwera (lokalne API Flask: lista produktów i koszyk), 0,56 s:
```
↳ Lista produktów
  GET http://localhost:18089/api/produkty [200 OK, 769B, 34ms]
  ✓  status 200
  ✓  20 produktów
  ✓  czas < 200 ms
↳ Dodaj do koszyka
  POST http://localhost:18089/api/koszyk [201 CREATED, 183B, 11ms]
  ✓  status 201
│ requests 2 / 0 │ test-scripts 2 / 0 │ assertions 4 / 0 │
│ average response time: 22ms [min: 11ms, max: 34ms, s.d.: 11ms] │
```
Kiedy sięgać: klient dostarcza kolekcję Postmana jako specyfikację testów; zespół utrzymuje testy API
w Postmanie; regresja API w CI; sprawdzenie środowiska po wdrożeniu (smoke test).

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Różnica (sprawdzone) | Kiedy wybrać |
|---|---|---|
| `newman` 6.2.2 | kolekcje Postmana (JSON), skrypty `pm.*`, środowiska, iteracje z danych; start Node.js — 0,56 s dla 2 żądań | istnieje kolekcja Postmana; zespół pracuje w Postmanie |
| `hurl` 8.0.1 | pliki tekstowe `.hurl` (żądanie + `HTTP 200` + `[Asserts]`), ten sam scenariusz w 0,03 s, łatwe w przeglądzie kodu | nowe testy HTTP pisane w repozytorium |
| `schemathesis` | testy generowane z OpenAPI (przypadki brzegowe) | API ze specyfikacją OpenAPI |
| `locust`, `k6` | obciążenie i wydajność | ile API wytrzyma |
| `pytest` + `httpx`/`requests` | testy w Pythonie | logika testów w kodzie projektu |

### Współpraca z `bramka`

`bramka` uruchamia testy jednostkowe i lintery projektu — nie wykonuje kolekcji Postmana, a
`.bramka.toml` nie przyjmuje własnych poleceń. newman działa obok: w CI po wdrożeniu na środowisko
testowe (testy API „z zewnątrz”) albo lokalnie przeciw uruchomionej usłudze. Kolejność: `bramka` (kod)
→ wdrożenie testowe → `newman run …` (API).

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `newman` → `/danaco/programy/bin/newman` → `/danaco/programy/kod/narzedzia/node-jakosc/node_modules/.bin/newman` |
| Wersja | `6.2.2` |
| Raporty wbudowane | `cli`, `json`, `junit`, `progress`, `emojitrain`; dodatkowych (np. `htmlextra`) **nie ma** w `node_modules` |
| Rejestr | `/danaco/programy/katalog/rejestr/testy.json`, wpis `"polecenie": "newman"`, wywołanie `newman run kolekcja.json -e srodowisko.json -r cli,junit` |
| Sąsiedzi w `node-jakosc` | `markdownlint-cli2`, `commitlint`, `bats` |

## 3. Pliki tymczasowe, dane i sekrety

- newman nie ma cache. Raporty (`--reporter-junit-export`, `--reporter-json-export`), eksporty środowiska
  i ciasteczek zapisuj do `$TMPDIR` = `/danaco/cache/konta/$USER/tmp` lub katalogu CI.
- Plik środowiska z tokenami **nie** trafia do repozytorium — przekazuj sekrety `--env-var token=…` ze
  zmiennej CI albo z pliku z prawami 600 poza repozytorium. Raport JSON zawiera wartości zmiennych i
  treści odpowiedzi — traktuj go jak dane poufne.
- `--no-insecure-file-read` blokuje odczyt plików spoza katalogu roboczego (np. przy wysyłaniu plików
  w żądaniach z cudzej kolekcji).

## 4. Pełny przegląd opcji `newman run KOLEKCJA`

| Opcja | Znaczenie |
|---|---|
| `KOLEKCJA` | plik JSON lub URL (także Postman API z `--postman-api-key`) |
| `-e, --environment PLIK` | środowisko (zmienne `{{…}}`) |
| `-g, --globals PLIK` | zmienne globalne |
| `--env-var k=v`, `--global-var k=v` | zmienne z wiersza poleceń (nadpisują plik) |
| `-d, --iteration-data PLIK` | dane CSV/JSON — jedna iteracja na wiersz |
| `-n, --iteration-count N` | liczba iteracji |
| `--folder NAZWA` | tylko wskazany folder (można powtarzać) |
| `-r, --reporters LISTA` | `cli,json,junit,progress,emojitrain` |
| `--reporter-junit-export PLIK`, `--reporter-json-export PLIK` | pliki raportów |
| `--export-environment`, `--export-globals`, `--export-collection`, `--export-cookie-jar` | zapis stanu po przebiegu |
| `--bail [folder\|failure]` | zatrzymanie przy błędzie |
| `-x, --suppress-exit-code` | zawsze kod 0 |
| `--delay-request MS`, `--timeout MS`, `--timeout-request MS`, `--timeout-script MS` | opóźnienia i limity czasu |
| `--ignore-redirects` | nie podążaj za 3xx |
| `-k, --insecure`, `--ssl-client-cert`, `--ssl-client-key`, `--ssl-client-passphrase`, `--ssl-extra-ca-certs`, `--ssl-client-cert-list` | TLS i certyfikaty klienta |
| `--cookie-jar PLIK` | ciasteczka startowe |
| `--working-dir KATALOG`, `--no-insecure-file-read` | pliki w żądaniach |
| `--color auto\|on\|off`, `--disable-unicode`, `--silent`, `--verbose` | wygląd wyniku |

**Kod wyjścia (sprawdzone):** 0 — wszystkie asercje zaliczone; 1 — nieudana asercja lub błąd żądania;
z `-x` zawsze 0.

## 5. Budowa kolekcji — to, co trzeba umieć przeczytać

```json
{
  "info": {"name": "Sklep API", "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"},
  "variable": [{"key": "baseUrl", "value": "http://localhost:18089"}],
  "item": [
    {"name": "Produkty", "item": [
      {"name": "Lista produktów",
       "request": {"method": "GET", "url": "{{baseUrl}}/api/produkty"},
       "event": [{"listen": "test", "script": {"exec": [
         "pm.test('status 200', () => pm.response.to.have.status(200));",
         "pm.test('20 produktów', () => pm.expect(pm.response.json()).to.have.length(20));",
         "pm.test('czas < 200 ms', () => pm.expect(pm.response.responseTime).to.be.below(200));",
         "pm.collectionVariables.set('pierwszyId', pm.response.json()[0].id);"
       ]}}]}
    ]},
    {"name": "Koszyk", "item": [
      {"name": "Dodaj do koszyka",
       "request": {"method": "POST", "url": "{{baseUrl}}/api/koszyk",
                   "header": [{"key": "Content-Type", "value": "application/json"}],
                   "body": {"mode": "raw", "raw": "{\"id\": {{pierwszyId}}, \"ilosc\": {{ilosc}}}"}},
       "event": [{"listen": "test", "script": {"exec": ["pm.test('status 201', () => pm.response.to.have.status(201));"]}}]}
    ]}
  ]
}
```
- `item` zagnieżdżone = foldery; kolejność wykonywania = kolejność w pliku.
- Zmienne `{{…}}` rozwiązywane w kolejności: zmienne danych iteracji → środowisko → kolekcja → globalne.
- Skrypt testu może zapisać wartość (`pm.collectionVariables.set`) i przekazać ją następnym żądaniom —
  tak powstają scenariusze (lista → identyfikator → koszyk).
- Środowisko to osobny plik: `{"name":"lokalne","values":[{"key":"ilosc","value":"2","enabled":true}]}`.

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

API próbne: `serwer.py` (Flask ze środowiska `python-analiza-kodu`, port 18089): `GET /api/produkty`
(20 produktów), `POST /api/koszyk` (201; 422 przy `ilosc > 5`).

### Przepis 1. Uruchomienie kolekcji ze środowiskiem
```bash
newman run kolekcja.json -e srodowisko.json --color off
```
Wynik jak w sekcji 1, kod 0. `--color off` daje czytelne logi CI (bez kodów ANSI).

### Przepis 2. Testy sterowane danymi (CSV)
```bash
printf 'ilosc\n1\n3\n8\n' > dane.csv
newman run kolekcja.json -d dane.csv --color off
# Iteration 1/3 … ✓ status 201
# Iteration 2/3 … ✓ status 201
# Iteration 3/3 … 1. status 201            ← ilosc=8 → 422
# │ iterations 3 / 0 │ assertions 12 / 1 │
#  1.  AssertionError  status 201
echo $?     # 1
```
Kolumna CSV `ilosc` wypełnia `{{ilosc}}` w każdej iteracji. Dane w JSON: tablica obiektów
`[{"ilosc": 1}, …]`.

### Przepis 3. Raporty dla CI
```bash
newman run kolekcja.json -e srodowisko.json -r cli,junit,json \
  --reporter-junit-export "$TMPDIR/nw/junit.xml" --reporter-json-export "$TMPDIR/nw/wynik.json" --color off
head -c 200 "$TMPDIR/nw/junit.xml"
# <testsuites name="Sklep API" tests="2" time="0.031">
#   <testsuite name="Produkty / Lista produktów" … tests="3" failures="0" errors="0" …>
python3 -c "import json; d=json.load(open('$TMPDIR/nw/wynik.json')); r=d['run']; print(list(d.keys()), r['stats']['assertions'], r['timings']['responseAverage'])"
# ['collection', 'environment', 'globals', 'run'] {'total': 4, 'pending': 0, 'failed': 0} 15.5
```
W JUnit każde żądanie to `testsuite` (nazwa z folderem), a każda asercja `pm.test` to `testcase`.

### Przepis 4. Tylko część kolekcji
```bash
newman run kolekcja.json -e srodowisko.json --folder Produkty --color off
# ↳ Lista produktów … │ requests 1 / 0 │
```
Foldery pozwalają trzymać w jednej kolekcji testy szybkie (smoke) i pełne, uruchamiane w różnych
etapach CI.

### Przepis 5. Zmienne z wiersza poleceń (sekrety, adresy środowisk)
```bash
newman run kolekcja.json -e srodowisko.json --env-var ilosc=9 --color off
#   POST …/api/koszyk [422 UNPROCESSABLE ENTITY, 203B, 4ms]
#   1. status 201
newman run kolekcja.json -e srodowisko.json --env-var "token=$TOKEN_API" --env-var baseUrl=https://test.klient.pl
```
`--env-var` nadpisuje wartość z pliku środowiska — ten sam plik dla wszystkich środowisk, różnią się
tylko zmienne z CI. Na serwerze nie wypisuj wartości tokenów (hook „Straż sekretów” blokuje `echo $TOKEN`).

### Przepis 6. Raport bez przerywania potoku
```bash
newman run kolekcja.json -e srodowisko.json --env-var ilosc=9 -x --color off > /dev/null; echo $?    # 0
```
`-x` przydaje się, gdy raport JUnit ma zostać opublikowany, a o porażce decyduje dalszy krok CI.

### Przepis 7. Skrypt przed żądaniem i uwierzytelnienie
```json
"event": [{"listen": "prerequest", "script": {"exec": [
  "pm.request.headers.add({key: 'X-Id-Zadania', value: pm.variables.replaceIn('{{$guid}}')});",
  "pm.environment.set('start', Date.now());"]}}],
"auth": {"type": "bearer", "bearer": [{"key": "token", "value": "{{token}}", "type": "string"}]}
```
```bash
newman run kolekcja2.json -e srodowisko.json --env-var token=abc123 --folder Produkty --verbose --color off
#   GET http://localhost:18089/api/produkty
#   200 OK ★ 19ms time ★ 321B↑ 769B↓ size ★ 9↑ 5↓ headers ★ 0 cookies
#   prepare 4ms  wait 4ms  dns-lookup 776µs  tcp-handshake 169µs  transfer-start 10ms  download 2ms  total 23ms
```
Skrypt na poziomie kolekcji wykonuje się przed każdym żądaniem (w podsumowaniu: `prerequest-scripts 2`),
dynamiczne zmienne `{{$guid}}`, `{{$timestamp}}`, `{{$randomInt}}` są wbudowane. `--verbose` pokazuje
rozbicie czasu (DNS, połączenie, pierwszy bajt, pobieranie) i treść odpowiedzi — dobre przy diagnozie
wolnych żądań.

### Przepis 8. Zapis stanu po przebiegu
```bash
newman run kolekcja.json -e srodowisko.json --export-environment "$TMPDIR/nw/env-po.json" --color off
python3 -c "import json; print([(v['key'], v['value']) for v in json.load(open('$TMPDIR/nw/env-po.json'))['values']])"
# [('ilosc', '2')]
```
Eksport środowiska zawiera tylko zmienne **środowiska**. Sprawdzone: `pierwszyId` ustawiony w teście przez
`pm.collectionVariables.set` nie trafił ani do eksportu środowiska, ani do `--export-collection`
(w wyeksportowanej kolekcji zostało tylko `[('baseUrl', 'http://localhost:18089')]`). Wartości, które mają
przetrwać przebieg (np. identyfikator utworzonego zamówienia dla kolejnego zadania CI), zapisuj
`pm.environment.set(…)` i eksportuj `--export-environment` — sprawdzone po tej zamianie w kolekcji:
eksport zawiera `[('ilosc', '2'), ('pierwszyId', 0)]`, a kolejne zadanie może go wczytać przez `-e`.

### Przepis 9. Ten sam scenariusz w hurl (porównanie)
```hurl
GET http://localhost:18089/api/produkty
HTTP 200
[Asserts]
jsonpath "$" count == 20
duration < 200

POST http://localhost:18089/api/koszyk
{"id": 0, "ilosc": 2}
HTTP 201
```
```bash
hurl --test test.hurl
# Succeeded files: 1 (100.0%)  Failed files: 0 (0.0%)  Duration: 22 ms
```
Dla nowych testów w repozytorium hurl jest prostszy i szybszy (0,03 s całości wobec 0,56 s z newmanem);
newman zostaje tam, gdzie kolekcja Postmana jest źródłem prawdy (klient, zespół QA).

### Przepis 10. Kolekcja od klienta — bezpieczny pierwszy przebieg
```bash
python3 -c "import json; k=json.load(open('od_klienta.json')); print(k['info']['name'], k['info']['schema'])"
grep -o '"url"[^}]*' od_klienta.json | head          # dokąd idą żądania?
newman run od_klienta.json -e srodowisko-testowe.json --folder "Tylko odczyt" --no-insecure-file-read --color off
```
Przed uruchomieniem sprawdź adresy (żeby nie trafić w produkcję), metody modyfikujące (POST/PUT/DELETE)
i skrypty (`exec`) — to kod JavaScript wykonywany lokalnie.

### Przepis 11. Zatrzymanie na pierwszej porażce
```bash
printf 'ilosc\n1\n8\n2\n' > dane2.csv              # druga iteracja da 422
newman run kolekcja.json -d dane2.csv --bail --color off
# Iteration 1/3
# Iteration 2/3
#  1.  AssertionError    status 201                  ← iteracja 3 nie została wykonana
```
`--bail` (również `--bail failure`) kończy przebieg po iteracji z nieudaną asercją — przydatne w długich
zestawach danych, żeby nie czekać na setki kolejnych porażek po awarii środowiska. Literówka w nazwie
folderu kończy się błędem niezależnie od `--bail`: `error: runtime~extractRunnableItems: Unable to find
a folder or request: "Nieistnieje"` i kod 1.

### Przepis 12. Czasy odpowiedzi z wielu iteracji
```bash
newman run kolekcja.json -e srodowisko.json -n 5 -r json --reporter-json-export "$TMPDIR/nw/n5.json"
jq -r '[.run.executions[] | {n: .item.name, t: .response.responseTime}] | group_by(.n)[]
       | "\(.[0].n)\t\(map(.t)|add/length|floor) ms\t max \(map(.t)|max) ms"' "$TMPDIR/nw/n5.json"
# Dodaj do koszyka   2 ms    max 3 ms
# Lista produktów    19 ms   max 37 ms
newman run kolekcja.json -e srodowisko.json -n 3 --delay-request 200 -r progress --color off   # 1,64 s łącznie
```
To szybki obraz stabilności czasów po wdrożeniu (5 iteracji, średnia i maksimum na żądanie), nie test
obciążenia — do tego `locust`/`k6`. `--delay-request 200` dodał przerwę przed każdym żądaniem
(6 żądań ≈ 1,2 s + start).

### Przepis 13. Kontrakt odpowiedzi — schemat JSON
```javascript
// w skrypcie "test" żądania „Lista produktów”
const schemat = {type: 'array', items: {type: 'object', required: ['id', 'nazwa', 'cena'],
  properties: {id: {type: 'integer'}, nazwa: {type: 'string'}, cena: {type: 'number'}}}};
pm.test('zgodne ze schematem', () => pm.response.to.have.jsonSchema(schemat));
```
```bash
newman run kolekcja3.json -e srodowisko.json --folder Produkty --color off
#   ✓  status 200  ✓  20 produktów  ✓  czas < 200 ms
#   1. zgodne ze schematem
#  1.  AssertionError  zgodne ze schematem
#      data[0] should have required property 'cena', data[1] should have required property 'cena', …
```
Sprawdzone: API próbne nie zwraca pola `cena`, więc asercja schematu wskazała dokładnie, którego pola
brakuje w każdym elemencie. Taki test łapie zmiany kontraktu (usunięte lub przemianowane pola), których
nie wykryje samo sprawdzenie statusu 200. Schemat można trzymać w zmiennej kolekcji i używać w wielu
żądaniach.

### Przepis 14. Która wartość zmiennej wygrywa (sprawdzone)
`srodowisko.json` ma `ilosc = 2`; API zwraca 422 dla `ilosc > 5`:

| Wywołanie | Wysłana `ilosc` | Odpowiedź |
|---|---|---|
| `-e srodowisko.json -d d9.csv` (dane: 9) | 9 — dane iteracji wygrały ze środowiskiem | 422 |
| `-e srodowisko.json --env-var ilosc=9` | 9 — `--env-var` nadpisał plik | 422 |
| `-e srodowisko.json --global-var ilosc=9` | 2 — środowisko wygrało z globalną | 201 |
| `--folder Koszyk` bez wcześniejszego żądania listy | `{{pierwszyId}}` nierozwiązane → niepoprawny JSON | 400 |

Kolejność od najsilniejszej: dane iteracji → środowisko → zmienne kolekcji → globalne. Ostatni wiersz to
częsta pułapka uruchamiania pojedynczego folderu: zmienne ustawiane przez wcześniejsze żądania nie
istnieją — podaj je (`--global-var pierwszyId=0`) albo uruchamiaj cały scenariusz.

## 7. Integracja z innymi programami serwera

- **`hurl`** — nowe testy HTTP w repozytorium (przepis 9).
- **`schemathesis`** — przypadki brzegowe z OpenAPI; newman — scenariusze biznesowe.
- **`locust`**, **`k6`** — obciążenie tych samych endpointów.
- **`jq`**, **`duckdb`** — analiza raportu JSON (np. czasy żądań z `run.executions[].response.responseTime`).
- **`bramka`** — testy kodu przed testami API (sekcja 1).
- **`gron`** — przegląd dużej kolekcji: `gron kolekcja.json | grep '\.url'` (np. `json.item[1].item[0].request.url = "{{baseUrl}}/api/koszyk";`).

## 8. Wydajność

- Start Node.js i silnika Postmana: ~0,5 s; same żądania — tyle, ile odpowiada API (tu 11–34 ms).
- Iteracje wykonywane są kolejno — newman nie jest narzędziem obciążeniowym; `--delay-request` służy do
  spowolnienia (limity API), nie do generowania ruchu.
- Dla setek iteracji z danych — reporter `progress` zamiast `cli` (krótszy log).

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `{{zmienna}}` wysłane dosłownie | brak zmiennej w środowisku/danych | `-e`, `--env-var`, `-d`; sprawdź zakres (kolekcja vs środowisko) |
| Kod 1 przy poprawnym API | asercja zbyt ścisła (np. czas < 200 ms na wolnym środowisku) | dostosuj próg albo osobny folder testów wydajności |
| Brak wartości w eksporcie | zmienna ustawiona jako zmienna kolekcji (nie jest eksportowana) | `pm.environment.set` + `--export-environment` |
| `ECONNREFUSED` | serwer nie działa / zły `baseUrl` | `curl`, `--env-var baseUrl=…` |
| 400 przy uruchomieniu jednego folderu | zmienna ustawiana przez żądanie z innego folderu nie istnieje | podaj ją `--global-var` lub uruchom cały scenariusz (przepis 14) |
| `Unable to find a folder or request` | literówka w `--folder` | nazwa dokładnie jak w kolekcji (wielkość liter) |
| Test „przechodzi”, a pole zniknęło z API | sprawdzany tylko status | asercja schematu `jsonSchema` (przepis 13) |
| Brak raportu HTML | reporter `htmlextra` niezainstalowany | JUnit/JSON + własny raport lub instalacja w projekcie (`npm i -D newman-reporter-htmlextra`) |
| Kody kolorów w logu CI | `--color auto` przy pseudo-terminalu | `--color off` |
| Przebieg idzie dalej po porażce | domyślnie newman wykonuje całość | `--bail` (sprawdzone: zatrzymał się po iteracji z porażką) |
| Sekrety w raporcie JSON | raport zapisuje środowisko i odpowiedzi | raport w `$TMPDIR` z prawami 600, nie publikuj całego |

## 10. Checklista

- [ ] Kolekcja w repozytorium (bez sekretów), środowiska per etap, tokeny z `--env-var`.
- [ ] Każde żądanie ma `pm.test` (status, treść, czas), a scenariusze przekazują dane zmiennymi.
- [ ] `--color off`, raport JUnit/JSON w `$TMPDIR` lub CI; kod 1 = porażka etapu.
- [ ] Foldery: szybki smoke test po wdrożeniu, pełne testy w nocy.
- [ ] Kolekcje z zewnątrz przejrzane przed uruchomieniem (adresy, metody, skrypty).
- [ ] Wartości przekazywane między zadaniami CI przez `pm.environment.set` i `--export-environment`.
- [ ] Nowe testy rozważone w `hurl`; wydajność w `locust`/`k6`.
- [ ] Kluczowe odpowiedzi mają asercję schematu; scenariusze folderów niezależne albo z podanymi zmiennymi.

## 11. Ścieżka nauki

1. **Start:** sekcja 5 i przepis 1 — budowa kolekcji, pierwszy przebieg.
2. **Dane:** przepis 2 — iteracje z CSV/JSON.
3. **CI:** przepisy 3, 4, 6 — raporty, foldery, kod wyjścia.
4. **Zmienne i sekrety:** przepisy 5, 8 — `--env-var`, zakresy, eksport.
5. **Skrypty:** przepis 7 — `prerequest`, uwierzytelnienie, zmienne dynamiczne, `--verbose`.
6. **Zaawansowane:** przepis 9 (hurl), przepis 10 (kolekcje z zewnątrz), certyfikaty klienta TLS,
   analiza raportu JSON w `jq`/`duckdb`.

## 12. Licencja

newman — licencja **Apache-2.0**; swobodne użycie komercyjne.
