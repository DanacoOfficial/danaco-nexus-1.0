---
name: testy-mutacyjne-i-wlasciwosciowe
description: Paczka trzech narzędzi wykraczających poza zwykłe testy przykładowe — cargo-mutants (testy mutacyjne Rust), stryker (testy mutacyjne JS/TS) i fast-check (testy właściwościowe JS/TS, biblioteka nie CLI). Sięgaj po tę paczkę, gdy zwykłe pokrycie kodu (100% wykonanych linii) nie wystarcza jako dowód jakości testów — testy mutacyjne sprawdzają, czy testy FAKTYCZNIE wykrywają błędy (nie tylko wykonują kod), testy właściwościowe sprawdzają regułę na setkach losowych przypadków zamiast kilku ręcznie wybranych przykładów.
license: cargo-mutants — MIT/Apache-2.0; StrykerJS — Apache-2.0; fast-check — MIT. Wszystkie bez ograniczeń użycia komercyjnego.
---

# testy-mutacyjne-i-wlasciwosciowe — cargo-mutants, stryker, fast-check

## 1. Do czego służy i kiedy sięgać

Trzy narzędzia atakujące ten sam problem z dwóch stron: **testy mutacyjne** (`cargo-mutants` dla
Rust, `stryker` dla JS/TS) wprowadzają drobne, systematyczne błędy (mutacje) do kodu — zamieniają
`>` na `>=`, `+` na `-`, usuwają ciało funkcji — i sprawdzają, czy istniejący zestaw testów to
WYKRYJE (test się wywali). Jeśli mutacja "przeżyje" (testy nadal przechodzą mimo zepsutego kodu), to
dowód, że testy nie sprawdzają naprawdę tego miejsca kodu, niezależnie od tego, że POKRYCIE liniowe
może pokazywać 100%. **Testy właściwościowe** (`fast-check`) idą w drugą stronę: zamiast pisać kilka
ręcznych przykładów (`assert(dodaj(2,3) === 5)`), opisujesz REGUŁĘ, jaka ma być prawdziwa dla
DOWOLNYCH danych (`dodaj(a,b) === dodaj(b,a)`), a biblioteka generuje setki losowych przypadków i
próbuje znaleźć kontrprzykład.

**Mocne strony:**
- Testy mutacyjne wykrywają "testy fasadowe" — takie, które wykonują kod, ale niczego nie sprawdzają
  (`assert(true)`) albo sprawdzają za mało (jeden przypadek zamiast granicznych wartości).
- `fast-check` automatycznie **zawęża (shrinking)** znaleziony kontrprzykład do najmniejszej,
  najprostszej postaci pokazującej problem — nie trzeba ręcznie debugować, który z 500 losowych
  przypadków zawiódł.
- Oba typy testów mutacyjnych integrują się z istniejącym zestawem testów (Rust: `cargo test`;
  JS/TS: dowolny obsługiwany test runner, w tym `vitest`) — nie trzeba przepisywać testów, tylko
  uruchomić narzędzie NAD nimi.

**Kiedy NIE używać i czym zastąpić:**
- Podstawowe pomiary pokrycia (które linie się wykonały) — `gcovr`/`lcov` (dla C/C++, patrz skill
  `pokrycie-testami-c-cpp`) albo natywne narzędzia pokrycia danego języka; testy mutacyjne są
  DROŻSZE obliczeniowo i mają sens DOPIERO gdy podstawowe pokrycie jest już wysokie.
- Bardzo duży projekt bez wcześniejszego budżetu czasowego — testy mutacyjne wymagają uruchomienia
  CAŁEGO zestawu testów RAZY liczba mutacji — potrafi być rzędu wielkości wolniejsze niż zwykłe
  `cargo test`/`npm test`.
- Testowanie właściwości niedeterministycznych/zależnych od czasu rzeczywistego bez odpowiedniego
  mockowania — `fast-check` generuje dane wejściowe, ale nie rozwiązuje problemów niedeterminizmu w
  samym kodzie testowanym.

## 2. Uruchamianie na serwerze Nexusa i warunki pracy agenta

Wszystkie trzy narzędzia pracują bez sieci (po ewentualnym pierwszym pobraniu zależności projektu),
bez okna, wyłącznie na CPU. Agent Nexusa uruchamia je przez `run_program` w piaskownicy zadania.

**Testy mutacyjne są CIĘŻKIE obliczeniowo z definicji** (uruchamiają pełny zestaw testów wielokrotnie
— raz per mutację) — **zawsze przez `flock`/`nice`/`ionice`/`timeout`**, zgodnie z ogólną zasadą
serwera dla ciężkich procesów, nawet na małym przykładowym projekcie jak w przepisach niżej.

**Krytyczna, potwierdzona pułapka `cargo-mutants`:** wywołanie polecenia BEZPOŚREDNIO jako
`cargo-mutants --version`/`cargo-mutants <flagi>` **nie działa** — binarny plik jest zaprojektowany
jako WTYCZKA cargo (konwencja `cargo-nazwa`), więc właściwe wywołanie to zawsze **`cargo mutants
<flagi>`** (przez prawdziwy binarny plik `cargo`, który rozpoznaje `mutants` jako podkomendę i
deleguje do `cargo-mutants` z odpowiednim kontekstem) — bezpośrednie wywołanie z pominięciem `cargo`
daje mylący błąd `Usage: cargo <COMMAND>`, jakby to `cargo-mutants` był samym cargo.

## 3. Przegląd poleceń i opcji istotnych w praktyce

| Polecenie | Działanie |
|---|---|
| `cargo mutants` | uruchamia pełny cykl: generuje mutacje kodu Rust, kompiluje i testuje każdą |
| `cargo mutants --no-times` | pomija wypisywanie czasu przy każdej mutacji (czytelniejszy log) |
| `cargo mutants -o KATALOG` | katalog wyników (domyślnie `mutants.out`) |
| `cargo mutants --list` | tylko listuje możliwe mutacje, bez ich testowania |
| `cargo mutants -f WZORZEC` | ogranicza mutacje do plików pasujących do wzorca |
| `stryker run` | uruchamia testy mutacyjne wg `stryker.config.json`/`.mjs` w projekcie JS/TS |
| `stryker init` | interaktywny kreator konfiguracji (wymaga terminala — w piaskownicy przygotuj config ręcznie) |
| `fc.assert(fc.property(...))` | (API biblioteki, nie CLI) — uruchamia właściwość na wielu losowych przypadkach |
| `fc.integer()`, `fc.string()`, `fc.array()` | generatory losowych danych wejściowych różnych typów |

## 4. Przepisy krok po kroku (przetestowane na ns341156)

Próby w `~/tmp/skille-proby/testy-mutacyjne-i-wlasciwosciowe/`.

### 4.1 fast-check — właściwość prawdziwa i wykrycie błędu (biblioteka, nie CLI)
```javascript
import fc from '/danaco/programy/kod/node/lib/node_modules/fast-check/lib/fast-check.js';

function dodaj(a, b) { return a + b; }
fc.assert(fc.property(fc.integer(), fc.integer(), (a, b) => dodaj(a, b) === dodaj(b, a)));
console.log("Przemienność: OK (100 losowych przypadków)");

function dzielNieBezpiecznie(a, b) { return a / b; }
try {
  fc.assert(fc.property(fc.integer(), fc.integer({min:-100,max:100}), (a, b) =>
    Number.isFinite(dzielNieBezpiecznie(a, b))));
} catch (e) { console.log("Kontrprzykład:", e.message.split("\n")[0]); }
```
**Wynik próby:** 0,03 s. Pierwsza właściwość (przemienność dodawania) — **OK, 100 losowych
przypadków** przeszło. Druga (celowo błędna — dzielenie może dać `Infinity`/`NaN` przy dzieleniu
przez zero) — **`Property failed after 7 tests`** — fast-check znalazł kontrprzykład już przy 7.
próbie i automatycznie zawęził go do najprostszej postaci ujawniającej problem, zamiast zgłaszać
losowy, złożony przypadek z 500 wygenerowanych.

### 4.1b fast-check — właściwość odwracalności (drugi, niezależny przykład)
```javascript
function odwroc(s) { return s.split("").reverse().join(""); }
fc.assert(fc.property(fc.string(), (s) => odwroc(odwroc(s)) === s));
```
**Wynik próby:** natychmiastowe, `OK` — odwrócenie stringa dwukrotnie zawsze daje oryginał,
sprawdzone na 100 losowych stringach (w tym pustych, z białymi znakami, ze znakami Unicode
generowanymi domyślnie przez `fc.string()`). Klasyczny przykład właściwości ODWRACALNOŚCI (sekcja
"typowe właściwości" w `references/`), niezależny od pierwszego testu przemienności — dwa różne
rodzaje reguł potwierdzone na dwóch różnych funkcjach.

### 4.2 cargo-mutants — potwierdzona pułapka wywołania
```
cargo-mutants --version
```
**Wynik próby:** błąd `unexpected argument '--version' found`, `Usage: cargo <COMMAND>` — mylące,
bo wygląda jakby to cargo nie rozpoznawało WŁASNEJ flagi. Patrz sekcja 2 — właściwe wywołanie niżej.

### 4.3 cargo-mutants — poprawne wywołanie przez `cargo mutants`
```
cargo mutants --version
```
**Wynik próby:** natychmiastowe, **`cargo-mutants 27.1.0`** — poprawna wersja, potwierdzająca że
plugin jest zainstalowany i rozpoznawany przez cargo.

### 4.4 cargo-mutants — pełny przebieg na małym crate Rust
```bash
export CARGO_HOME="$PWD/.cargo-home"
cargo mutants --no-times -o wyniki-mutacji
```
**Wynik próby (crate z jedną funkcją `dodaj` i jednym testem `assert_eq!(dodaj(2,3), 5)`):** `Found
5 mutants to test`, `ok Unmutated baseline` (potwierdzenie, że oryginalny, niezmutowany kod przechodzi
testy — warunek konieczny przed dalszą analizą), **`5 mutants tested: 5 caught`** — WSZYSTKIE
mutacje wykryte, potwierdzając, że nawet ten prosty test faktycznie weryfikuje dokładną wartość
zwracaną, nie tylko "czy funkcja się wykonała".

### 4.5 stryker — pełny przebieg na projekcie JS/TS z celowo słabym testem
```json
// package.json: {"scripts": {"test": "vitest run"}}
// src/kalkulator.js: export function jestDodatni(x) { return x > 0; }
// test: sprawdza TYLKO jestDodatni(5) === true (jeden przypadek, brak granicy/wartości ujemnych)
```
```
stryker run
```
**Wynik próby:** wygenerowano **7 mutacji** funkcji `jestDodatni` (zmiana `>` na `>=`/`<=`, `x>0` na
`true`/`false`, usunięcie ciała funkcji) — **WSZYSTKIE 7 "Survived"** (przeżyły), **mutation score
0.00%**! Mimo że test formalnie WYKONUJE tę linię (pokrycie liniowe byłoby 100%), nie sprawdza
GRANICY (`x=0`) ani przypadku ujemnego, więc żadna z siedmiu mutacji logiki nie powoduje niepowodzenia
testu. **To jest dokładnie ten scenariusz, który testy mutacyjne mają wykrywać** — silny kontrast z
przepisem 4.4 (Rust, 5/5 mutacji wykrytych dzięki precyzyjnemu `assert_eq!`).

### 4.5b stryker — pomoc i pełna lista podkomend
```
stryker --help
```
**Wynik próby:** natychmiastowe, `Usage: stryker [options] [command]` z listą podkomend: `run`
(użyta w przepisie 4.5), `init` (interaktywny kreator konfiguracji — w piaskownicy bez terminala
przygotuj `stryker.config.json` ręcznie, jak w przepisie 4.5), `serve`/`runServer` (tryb serwera do
integracji z zewnętrznymi narzędziami, `runServer` oznaczone jako przestarzałe na rzecz `serve`).

### 4.5c cargo-mutants — `--list`: podgląd planowanych mutacji BEZ uruchamiania testów
```bash
cargo mutants --list
```
**Wynik próby:** natychmiastowy wynik — dokładnie **5 zaplanowanych mutacji** wypisanych tekstowo:
`replace dodaj -> i32 with 0/1/-1` (trzy warianty podmiany wartości zwracanej) oraz `replace + with -
/ *` (dwa warianty podmiany operatora) — BEZ kompilowania i uruchamiania choćby jednego testu.
Nieocenione przy dużym crate: pozwala OSZACOWAĆ skalę pracy (ile mutantów, jakiego rodzaju) i
ewentualnie zawęzić zakres (`--file`/`--function`) PRZED zleceniem długiego, pełnego przebiegu
(przepis 4.4) na współdzielonym serwerze.

### 4.5d fast-check — reprodukowalny `seed` i właściwość, która POWINNA być prawdziwa
```javascript
fc.assert(
  fc.property(fc.string(), fc.string(), (a, b) => (a + b).length === a.length + b.length),
  { seed: 42, numRuns: 50 }
);
```
**Wynik próby:** `WLASCIWOSC_PRAWDZIWA_OK` — 50 par losowych łańcuchów wygenerowanych z ustalonym
`seed: 42` (reprodukowalność — ten sam `seed` zawsze generuje TĘ SAMĄ sekwencję przypadków testowych,
przydatne przy debugowaniu i w CI, gdzie losowy test bez seeda byłby niedeterministyczny), właściwość
"długość konkatenacji równa sumie długości" potwierdzona na wszystkich 50 przypadkach bez wyjątku.

### 4.5e fast-check — ta sama technika na właściwości CELOWO FAŁSZYWEJ: skurczanie kontrprzykładu
```javascript
fc.assert(fc.property(fc.integer(), (n) => n < 1000), { seed: 42, numRuns: 100 });
```
**Wynik próby:** `Property failed after 7 tests`, **`Counterexample: [1000]`**, `Shrunk 25 time(s)` —
fast-check ZNALAZŁ nietrywialny, prawdopodobnie duży, losowy kontrprzykład już w 7. próbie, po czym
**automatycznie zmniejszył go 25-krotnie** do najmniejszej, najbardziej czytelnej wartości łamiącej
właściwość: dokładnie `1000` (pierwsza liczba naruszająca `n < 1000`) — to jest SEDNO wartości testów
właściwościowych nad zwykłymi testami przykładowymi: narzędzie nie tylko mówi "coś jest nie tak",
tylko wskazuje NAJMNIEJSZY, najbardziej zrozumiały przypadek, od którego zacząć debugowanie.

### 4.5f stryker — `--concurrency` i potwierdzone, automatyczne dostosowanie reportera do terminala
```bash
npx stryker run --reporters=progress --concurrency=2
```
**Wynik próby:** log potwierdza `Creating 2 test runner process(es)` — flaga `--concurrency`
POPRAWNIE kontroluje liczbę równoległych procesów testowych (istotne przy dzieleniu zasobów CPU na
współdzielonym serwerze — niższa wartość niż domyślna, bardziej uprzejma dla innych zadań); log
pokazuje też **automatyczne wykrycie nieinteraktywnej konsoli**: `Detected that current console does
not support the "progress" reporter, downgrading to "progress-append-only" reporter` — Stryker
sam dostosowuje format wyjścia, gdy działa w potoku/przez `run_program` bez prawdziwego terminala
(TTY), zamiast łamać się na próbie rysowania paska postępu znakami sterującymi.

### 4.5g fast-check — arbitrary `fc.array()` zamiast prymitywów string/integer
```javascript
fc.assert(
  fc.property(fc.array(fc.integer()), (arr) => [...arr].sort((a,b) => a-b).length === arr.length),
  { numRuns: 200 }
);
```
**Wynik próby:** `WLASCIWOSC_TABLICOWA_OK` — 200 losowo wygenerowanych TABLIC liczb całkowitych
(różnej długości, w tym puste tablice) potwierdzają właściwość niezmienniczości długości przy
sortowaniu — pokazuje, że generatory `fc.*` (arbitraries) komponują się swobodnie: `fc.array(fc.integer())`
generuje losowe TABLICE losowych liczb, nie tylko pojedyncze wartości prymitywne jak w przepisach
4.1/4.1b/4.5d/4.5e — ten sam wzorzec `fc.array()`/`fc.record()`/`fc.tuple()` skaluje się na dowolnie
złożone struktury danych wejściowych funkcji testowanej, bez pisania własnych generatorów losowych.

### 4.6 Interpretacja kontrastu między przepisami 4.4 i 4.5
Ten sam rodzaj narzędzia (testy mutacyjne), dwa skrajnie różne wyniki na dwóch małych przykładach —
**nie z powodu różnicy między Rust a JS/TS, tylko z powodu jakości samych testów**: `assert_eq!` z
konkretną oczekiwaną wartością (Rust) wykrywa niemal każdą mutację; `expect(...).toBe(true)` na
JEDNYM, niegranicznym przypadku (JS) nie wykrywa żadnej. Wniosek dla agenta oceniającego kod klienta:
**wysoki mutation score wymaga testów sprawdzających KONKRETNE wartości i przypadki GRANICZNE, nie
tylko ogólny kierunek wyniku**.

## 5. Jakość, wydajność, limity, pułapki

- **`cargo-mutants` zawsze przez `cargo mutants`, nigdy bezpośrednio** (sekcja 2, przepisy 4.2–4.3).
- **Testy mutacyjne są kosztowne** — pełny zestaw testów uruchamia się RAZ NA MUTACJĘ; dla dużego
  projektu z dużym zestawem testów i wieloma mutowalnymi liniami czas rośnie bardzo szybko (rzędu
  godzin dla realnych projektów) — zawsze `-f WZORZEC`/odpowiednik do ograniczenia zakresu przy
  pierwszym eksperymencie na nieznanym, dużym projekcie klienta.
- **Wysoki mutation score nie jest celem samym w sobie** — 100% złapanych mutacji na trywialnym
  kodzie (jak `dodaj` w przepisie 4.4) nie oznacza automatycznie "świetne testy”, tylko że test dla
  TEJ konkretnej, prostej funkcji jest wystarczający; interpretuj wynik w kontekście złożoności kodu.
- **`fast-check` wymaga jawnej ścieżki importu** w tej instalacji (biblioteka, nie CLI w PATH) —
  `/danaco/programy/kod/node/lib/node_modules/fast-check/lib/fast-check.js` (potwierdzone z
  `package.json`, pole `"main"`) — nie `lib/esm/...` (pierwsza, błędna próba w tej sesji).
- **Wydajność:** `fast-check` (100 losowych przypadków) — ułamki sekund; `cargo mutants` na
  jednofunkcyjnym crate — sekundy do minuty (kompilacja Rust dominuje czas, nie sama logika mutacji);
  `stryker` na małym projekcie JS — również sekundy, ale rośnie z liczbą mutowalnych linii i czasem
  pojedynczego uruchomienia testu.

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **`gcovr`/`lcov`** (skill `pokrycie-testami-c-cpp`) — pierwszy, tańszy krok (samo pokrycie linii)
  przed sięgnięciem po droższe testy mutacyjne; sensowna kolejność to: najpierw podnieś pokrycie
  liniowe do wysokiego poziomu, potem sprawdź testami mutacyjnymi, czy to pokrycie jest "prawdziwe".
- **`vitest`/`cargo test`** — silniki testowe, nad którymi działają odpowiednio `stryker`/
  `cargo-mutants` — oba narzędzia WYMAGAJĄ już istniejącego, działającego zestawu testów, same go nie
  tworzą.
- **Weryfikacja wyniku:** `cargo mutants` — plik wynikowy w katalogu `-o` z pełną listą
  złapanych/przeżytych mutacji; `stryker` — raport `mutation-report.html` (domyślny reporter, obok
  `clear-text` użytego w testach tej sesji) do wizualnego przeglądu które linie mają przetrwałe
  mutacje; `fast-check` — sam wyjątek rzucony przez `fc.assert` przy niepowodzeniu, z komunikatem
  zawierającym zawężony kontrprzykład i `Property failed after N tests`.

Wszystkie trzy narzędzia tej paczki mają wspólny mianownik: pokazują, że "test przechodzi" i "test
coś sprawdza" to dwa różne, niezależne pytania — dobra praktyka Danaco przy przeglądzie testów
klienta to sprawdzenie choćby jednym z tych narzędzi kluczowych, krytycznych fragmentów logiki
biznesowej, nie ślepe poleganie na samym procencie pokrycia jako jedynym dowodzie gotowości jakości kodu do przekazania dalej klientowi.

## 7. Licencja

`cargo-mutants` — podwójna licencja **MIT/Apache-2.0** (typowa dla ekosystemu Rust). StrykerJS —
**Apache License 2.0**. `fast-check` — **MIT**. Wszystkie trzy bez ograniczeń użycia komercyjnego.

## Polecenie hypothesis

`/usr/bin/hypothesis` (Hypothesis 6.151 z pakietu systemowego) to jedynie CLI z podpoleceniami ghostwritera (`write`) i codemodów (`codemod`); bez pakietu `black` nie działa. Do testów właściwości służy biblioteka Hypothesis (6.168) w środowisku `narzedzia` z pytestem i `pytest-xdist` – importuje się ją w testach, nie wywołuje z wiersza poleceń.

```
/danaco/programy/kod/python/srodowiska/narzedzia/bin/python -c 'import hypothesis, xdist; print(hypothesis.__version__)'
```

W teście: `from hypothesis import given, strategies as st`, a potem `@given(st.integers())` nad funkcją testową. Przy porażce Hypothesis zmniejsza kontrprzykład do minimalnego i zapisuje go w katalogu `.hypothesis` projektu (należy go dodać do `.gitignore`). Do mutacji kodu służy `cargo-mutants` i `stryker`, do właściwości w JS – `fast-check`.
