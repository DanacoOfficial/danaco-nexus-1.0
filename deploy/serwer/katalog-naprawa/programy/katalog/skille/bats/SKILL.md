---
name: bats
description: >-
  bats 1.13.0 (Bash Automated Testing System) — testy skryptów powłoki i nakładek: pliki .bats z
  blokami @test, polecenie run z $status/$output/$lines (także osobny $stderr), setup/teardown,
  katalog tymczasowy każdego testu, zaślepki poleceń przez PATH, filtry nazw i tagów, uruchamianie
  równoległe (-j z GNU parallel), wynik TAP, pretty, JUnit. Użyj do regresji skryptów wdrożeniowych,
  nakładek z /danaco/programy/bin i narzędzi CLI, gdy zmiana skryptu ma być sprawdzona automatycznie.
  Analiza statyczna skryptów — shellcheck; formatowanie — shfmt. Biblioteki bats-assert/bats-support
  nie są zainstalowane — w skillu są zamienniki.
---

# bats — testy skryptów Bash

## 1. Do czego służy i kiedy sięgać

bats uruchamia pliki `.bats` — zwykłe skrypty Bash z blokami `@test "opis" { … }`. Każdy test działa w
osobnym podprocesie; test przechodzi, jeśli wszystkie jego polecenia zakończą się kodem 0. Polecenie
`run` uruchamia sprawdzany program i zapamiętuje `$status` (kod wyjścia), `$output` (wyjście) i
`${lines[@]}` (linie) — dzięki temu można sprawdzać także programy, które **mają** kończyć się błędem.

Wynik z serwera — skrypt `brutto.sh` (kwota brutto w groszach, kody 2 i 3 dla złych argumentów), 7 testów,
0,25 s:
```
1..7
ok 1 23% od 10000 groszy
ok 2 stawka 8%
ok 3 brak argumentu -> kod 2 i komunikat na stderr
ok 4 litery zamiast liczby -> kod 3
ok 5 plik tymczasowy testu
not ok 6 celowo błędny
# (in test file test/brutto.bats, line 39)
#   `[ "$output" = "999" ]' failed
ok 7 pominięty # skip czeka na stawkę 5%
```
Kiedy sięgać: skrypty wdrożeniowe i porządkowe, nakładki `/danaco/programy/bin/*` (czy uruchamiają
właściwe środowisko), narzędzia CLI w Bash, regresja po refaktoryzacji skryptu, sprawdzenie kodów
wyjścia i komunikatów błędów.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Relacja | Kiedy wybrać |
|---|---|---|
| `bats` | **testy wykonania** skryptów (zachowanie, kody, wyjście) | czy skrypt działa, jak powinien |
| `shellcheck` | analiza statyczna (cudzysłowy, pułapki Bash); sprawdza też pliki `.bats` (na pliku próbnym: 0 uwag) | błędy w kodzie bez uruchamiania |
| `shfmt` | formatowanie skryptów | spójny styl |
| `pytest` | testy w Pythonie (można też wołać skrypty przez `subprocess`) | projekt w Pythonie, złożone dane testowe |
| `hurl`, `newman` | testy HTTP | API, nie skrypty |

### Współpraca z `bramka`

`bramka` wykrywa projekty Python, JS/TS, Go i Rust — testów `.bats` **nie uruchamia**, a `.bramka.toml`
nie przyjmuje własnych poleceń. Dla repozytoriów ze skryptami: `bats test/` w haku `pre-push` lub w CI
obok bramki; `shellcheck` w `pre-commit`. Test nakładek serwera (przepis 9) może z kolei sprawdzać, że
`bramka --help` działa.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `bats` → `/danaco/programy/bin/bats` → `/danaco/programy/kod/narzedzia/node-jakosc/node_modules/.bin/bats` (pakiet npm `bats` = bats-core) |
| Wersja | `Bats 1.13.0` |
| Biblioteki pomocnicze | **brak** `bats-support`, `bats-assert`, `bats-file` w `node_modules` — używaj zwykłych testów `[ … ]`/`[[ … ]]` lub własnego pliku pomocniczego (przepis 6) |
| Równoległość | `-j N` wymaga GNU parallel — jest (`/usr/bin/parallel`) |
| Rejestr | `/danaco/programy/katalog/rejestr/testy.json`, wpis `"polecenie": "bats"`, wywołanie `bats tests/` |

## 3. Pliki tymczasowe

- Każdy przebieg tworzy katalog `$TMPDIR/bats-run-XXXXXX` (sprawdzone:
  `/danaco/cache/konta/admin/tmp/bats-run-bLbZ6E/test/5` dla testu nr 5) i usuwa go po zakończeniu;
  `--no-tempdir-cleanup` zostawia go do diagnozy.
- W testach używaj **`$BATS_TEST_TMPDIR`** (osobny katalog na test) i `$BATS_FILE_TMPDIR` (na plik) —
  nigdy stałych ścieżek w `/tmp`, `~` czy katalogu projektu.
- `--filter-status failed` zapisuje dzienniki przebiegów w **katalogu testów**: `test/.bats/run-logs/`
  (sprawdzone: bez tego katalogu `Error: --filter-status needs '…/test/.bats/run-logs/' to save failed
  tests. Please create this folder, add it to .gitignore`). Dodaj `.bats/` do `.gitignore`.
- `--gather-test-outputs-in KATALOG` zapisuje wyjście każdego testu (`1-23% od 10000 groszy.log`, …) —
  katalog w `$TMPDIR`, musi być pusty.

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| `bats PLIK.bats` / `bats KATALOG` | uruchom plik / wszystkie `*.bats` w katalogu; `-r` — także podkatalogi |
| `-f, --filter REGEX`, `--negative-filter REGEX` | testy o pasującej / niepasującej nazwie |
| `--filter-tags LISTA` | testy z tagami (`A,B` = oba; `!C` = bez C; kilka flag = lub) |
| `--filter-status failed\|missed` | tylko testy nieudane (lub nowe) w poprzednim przebiegu |
| `-F, --formatter pretty\|tap\|tap13\|junit\|/ścieżka` | format wyjścia (w terminalu `pretty`, w potoku `tap`) |
| `--report-formatter TYP`, `-o, --output KATALOG` | dodatkowy raport do pliku (np. `report.xml`) |
| `-t`, `-p` | skróty TAP / pretty |
| `-T, --timing` | czas każdego testu |
| `-j, --jobs N` | równolegle (GNU parallel); `--no-parallelize-across-files`, `--no-parallelize-within-files` |
| `--abort` | przerwij po pierwszym nieudanym teście |
| `-c, --count` | tylko policz testy |
| `--print-output-on-failure` | pokaż `$output` przy porażce |
| `--show-output-of-passing-tests`, `--verbose-run` | wyjście także dla udanych / `run` zawsze wypisuje |
| `-x, --trace` | śledzenie poleceń jak `set -x` |
| `--gather-test-outputs-in KATALOG` | wyjścia testów do plików |
| `--no-tempdir-cleanup` | nie usuwaj katalogu tymczasowego |
| `--line-reference-format comma_line\|colon\|uri\|custom`, `--code-quote-style` | format odnośników i cytatów w raporcie |

**Kod wyjścia (sprawdzone):** 0 — wszystkie testy zaliczone (pominięte `skip` nie psują wyniku); 1 — co
najmniej jeden nieudany.

## 5. Składnia pliku `.bats` — najważniejsze elementy

```bash
#!/usr/bin/env bats
bats_require_minimum_version 1.5.0        # wymagane dla run -N i --separate-stderr

setup_file()     { export PATH="/danaco/programy/bin:$PATH"; }   # raz na plik
setup()          { load pomocnicze; }                            # przed każdym testem (pomocnicze.bash)
teardown()       { :; }                                          # po każdym teście
teardown_file()  { :; }                                          # raz na koniec pliku

@test "opis testu" {
  run polecenie argumenty          # $status, $output, ${lines[@]}
  [ "$status" -eq 0 ]
  [ "$output" = "oczekiwane" ]
}
```
| Element | Znaczenie |
|---|---|
| `run -3 polecenie` | test przechodzi tylko przy kodzie wyjścia 3 (sprawdzone) |
| `run --separate-stderr polecenie` | `$stderr` osobno od `$output` |
| `run !` / `run -N` | oczekiwany dowolny kod ≠ 0 / konkretny N |
| `load plik` | wczytuje `plik.bash` z katalogu testu |
| `skip "powód"` | pomija test (w wyniku `# skip powód`) |
| `# bats test_tags=stawki` | tagi testu (nad `@test`); `# bats file_tags=…` dla pliku |
| `$BATS_TEST_DIRNAME` | katalog pliku testu (do ścieżek względnych) |
| `$BATS_TEST_TMPDIR`, `$BATS_FILE_TMPDIR` | katalogi tymczasowe testu i pliku |
| `>&3` | wypisz komunikat do raportu (np. `echo "# info" >&3`) — zwykłe `echo` jest przechwytywane |

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

Projekt próbny `$TMPDIR/bt`: `bin/brutto.sh` (`set -euo pipefail`; bez argumentu → komunikat
„użycie” na stderr i kod 2; nie-liczba → kod 3), testy w `test/`.

### Przepis 1. Pierwsze testy skryptu
```bash
@test "23% od 10000 groszy" {
  run "$SKRYPT" 10000
  [ "$status" -eq 0 ]
  [ "$output" = "12300" ]
}
@test "brak argumentu -> kod 2 i komunikat na stderr" {
  run --separate-stderr "$SKRYPT"
  [ "$status" -eq 2 ]
  [[ "$stderr" == *"użycie"* ]]
  [ -z "$output" ]
}
@test "litery zamiast liczby -> kod 3" {
  run -3 "$SKRYPT" abc
}
```
```bash
bats test/          # wynik jak w sekcji 1, kod 1 przez test „celowo błędny”
```

### Przepis 2. Wybór testów
```bash
bats -f 'stawka' test/                  # ok 1 stawka 8%
bats --filter-tags stawki test/         # tylko testy z # bats test_tags=stawki
bats -c test/                           # 7 — liczba testów bez uruchamiania
```

### Przepis 3. Ponowne uruchomienie tylko nieudanych
```bash
mkdir -p test/.bats/run-logs && echo '.bats/' >> test/.gitignore
bats test/ > /dev/null
bats --filter-status failed test/
# 1..1
# not ok 1 celowo błędny
```

### Przepis 4. Diagnoza nieudanego testu
```bash
bats --print-output-on-failure -f 'celowo' test/
# #   `[ "$output" = "999" ]' failed
# # Last output:
# # 123
bats -x -f 'celowo' test/          # śledzenie poleceń testu
bats -T -f '23%' test/             # ok 1 23% od 10000 groszy in 7ms
```

### Przepis 5. Raport JUnit dla CI
```bash
bats -F junit test/ > "$TMPDIR/bt/junit.xml"
# <testsuites time="0.039"><testsuite name="brutto.bats" tests="7" failures="1" errors="0" skipped="1" …>
mkdir -p "$TMPDIR/bt/raport" && bats --report-formatter junit -o "$TMPDIR/bt/raport" test/
# raport/report.xml — a na ekranie zwykły wynik
```

### Przepis 6. Własne asercje zamiast bats-assert
```bash
# test/pomocnicze.bash — wczytywane przez `load pomocnicze`
SKRYPT="$BATS_TEST_DIRNAME/../bin/brutto.sh"
oczekuj_rownosci() {     # oczekuj_rownosci OCZEKIWANE RZECZYWISTE
  if [ "$1" != "$2" ]; then printf '# oczekiwano: %s\n# otrzymano:  %s\n' "$1" "$2" >&2; return 1; fi
}
oczekuj_zawiera() {      # oczekuj_zawiera TEKST FRAGMENT
  [[ "$1" == *"$2"* ]] || { printf '# brak fragmentu: %s\n' "$2" >&2; return 1; }
}
```
Czytelniejsze komunikaty przy porażce niż samo `[ … ]` — sprawdzone: raport pokazał `(from function
`oczekuj_rownosci' in file test/pomocnicze.bash, line 3, …)` i `# oczekiwano: 124`. Jeśli projekt potrzebuje pełnych bibliotek
(`bats-assert`, `bats-file`), dodaj je do repozytorium jako podmoduły git lub pakiety npm projektu —
na serwerze ich nie ma.

### Przepis 7. Zaślepka polecenia zewnętrznego (sieć, API)
```bash
# test/kurs.bats — bin/pobierz_kurs.sh woła curl do API NBP
setup() {
  ZASLEPKI="$BATS_TEST_TMPDIR/zaslepki"; mkdir -p "$ZASLEPKI"
  cat > "$ZASLEPKI/curl" <<'EOS'
#!/usr/bin/env bash
echo "$*" >> "$BATS_TEST_TMPDIR/curl.log"
echo '{"rates":[{"mid":4.2615}]}'
EOS
  chmod +x "$ZASLEPKI/curl"
  PATH="$ZASLEPKI:$PATH"
}
@test "kurs EUR z zaślepionego API" {
  run "$BATS_TEST_DIRNAME/../bin/pobierz_kurs.sh" eur
  [ "$status" -eq 0 ]
  [ "$output" = "1 EUR = 4.2615 PLN" ]
  grep -q '/rates/a/eur/' "$BATS_TEST_TMPDIR/curl.log"      # czy skrypt pytał o właściwy adres
}
```
Sprawdzone: test przechodzi bez sieci. Zaślepka w katalogu tymczasowym testu, dopisana na początek
`PATH`, zastępuje prawdziwe polecenie tylko w tym teście, a dziennik wywołań pozwala sprawdzić argumenty.

### Przepis 8. Testy równoległe
```bash
bats test/wolne.bats          # 4 testy po 1 s: 4,13 s
bats -j 4 test/wolne.bats     # 1,27 s
```
Testy równoległe muszą być niezależne: każdy we własnym `$BATS_TEST_TMPDIR`, bez wspólnych plików i
portów. `--no-parallelize-within-files` zostawia równoległość tylko między plikami.

### Przepis 9. Testy nakładek i narzędzi serwera
```bash
# test/nakladki.bats
setup_file() { export PATH="/danaco/programy/bin:$PATH"; }
@test "python-narzedzia uruchamia srodowisko narzedzia" {
  run python-narzedzia -c 'import sys; print(sys.prefix)'
  [ "$status" -eq 0 ]
  [ "$output" = "/danaco/programy/kod/python/srodowiska/narzedzia" ]
}
@test "python-narzedzia ma peewee" { run python-narzedzia -c 'import peewee'; [ "$status" -eq 0 ]; }
@test "bramka --help konczy sie kodem 0" {
  run bramka --help
  [ "$status" -eq 0 ]
  [[ "${lines[0]}" == bramka* ]]
}
```
```
ok 1 python-narzedzia uruchamia srodowisko narzedzia
ok 2 python-narzedzia ma peewee
ok 3 bramka --help konczy sie kodem 0
```
Taki zestaw to szybka kontrola po zmianach w `/danaco/programy/bin` (np. czy nakładka wskazuje właściwe
środowisko — typowy błąd to dowiązanie zamiast `exec`, które uruchamia interpreter bez pakietów).

### Przepis 10. Komunikaty w raporcie i pliki tymczasowe testu
```bash
@test "plik tymczasowy testu" {
  echo 5 > "$BATS_TEST_TMPDIR/x"
  [ -f "$BATS_TEST_TMPDIR/x" ]
  echo "# katalog: $BATS_TEST_TMPDIR" >&3        # widoczne w raporcie
}
# wynik: # katalog: /danaco/cache/konta/admin/tmp/bats-run-bLbZ6E/test/5
```

### Przepis 11. Wyjścia wszystkich testów do plików
```bash
mkdir -p "$TMPDIR/bt/wyjscia"
bats --gather-test-outputs-in "$TMPDIR/bt/wyjscia" test/brutto.bats
ls "$TMPDIR/bt/wyjscia"      # 1-23% od 10000 groszy.log  2-stawka 8%.log  3-brak argumentu -> kod 2 …log
```

### Przepis 12. Kontrola statyczna plików testów
```bash
shellcheck test/brutto.bats; echo $?      # 0 — shellcheck rozumie składnię bats
```

### Przepis 13. Potoki w `run` — pułapka
```bash
@test "run z potokiem - pulapka" {
  run echo "koszyk" | grep -q "nie-ma-tego"     # grep dostaje wyjście `run`, a nie `echo` — test zawodzi
}
@test "run bash -c z potokiem" {
  run bash -c 'echo koszyk | grep -c kosz'
  [ "$output" = "1" ]
}
@test "bats_pipe" {
  run bats_pipe echo koszyk \| grep -c kosz      # wbudowany pomocnik bats do potoków
  [ "$output" = "1" ]
}
```
Sprawdzone: pierwszy test „not ok” — `run` przechwytuje wyjście polecenia, więc potok za nim nie widzi
danych, a kod wyjścia potoku to kod `grep`. Potok sprawdzaj przez `bash -c '…'` albo `bats_pipe` z
escapowanym `\|`.

### Przepis 14. Przygotowanie wspólne dla całego zestawu (`setup_suite`)
```bash
# test/setup_suite.bash (w katalogu podanym bats)
setup_suite()    { export WSPOLNE_DANE="$BATS_SUITE_TMPDIR/dane.txt"; echo "przygotowane" > "$WSPOLNE_DANE"; }
teardown_suite() { :; }
# test/a.bats
@test "dane z setup_suite" { [ "$(cat "$WSPOLNE_DANE")" = "przygotowane" ]; }
```
```bash
bats test/      # ok 1 dane z setup_suite
```
`setup_suite` wykonuje się raz przed wszystkimi plikami (np. uruchomienie usługi testowej, przygotowanie
danych), `teardown_suite` — na końcu. `$BATS_SUITE_TMPDIR` to katalog tymczasowy całego przebiegu.

### Przepis 15. TAP 13 dla systemów CI
```bash
bats -F tap13 test/
# TAP version 13
# 1..3
# not ok 1 run z potokiem - pulapka
#   ---
#   message: |
#     (in test file potok.bats, line 3) …
#   ...
```
TAP 13 dodaje blok YAML z komunikatem porażki — czytelny dla parserów TAP w CI. Zwykły `tap` wybierany
jest automatycznie, gdy wyjście nie jest terminalem.

### Przepis 16. Test, który znalazł prawdziwy błąd — zera wiodące w arytmetyce Bash
```bash
./bin/brutto.sh 010      # 9   ← Bash czyta 010 jako liczbę ósemkową (8)
./bin/brutto.sh 08       # ./bin/brutto.sh: linia 7: 08: wartość za duża na podstawę (błędny znacznik to "08")
```
```bash
# test/zera.bats
@test "zero wiodące: 010 groszy to 10, nie 8" {
  run "$SKRYPT" 010
  [ "$output" = "12" ]
}
@test "zero wiodące: 08 nie może wywrócić skryptu" {
  run --separate-stderr "$SKRYPT" 08
  [ "$status" -eq 0 ]
}
```
Oba testy „not ok”. Poprawka w skrypcie — wymuszenie podstawy 10:
```bash
echo $(( 10#$netto + 10#$netto * 10#$stawka / 100 ))
```
Po zmianie oba testy przechodzą, a stare testy nadal działają. Kwoty z plików CSV, numery z zerami
wiodącymi (NIP-y, kody pocztowe, numery dokumentów) to w skryptach Danaco realne dane — każdy taki
przypadek warto mieć jako test regresji.

### Przepis 17. Przerwanie po pierwszej porażce i zachowanie katalogu przebiegu
```bash
bats --abort test/brutto.bats
# ok 1 … ok 5, not ok 6 celowo błędny      ← test 7 („pominięty”) nie został już uruchomiony
bats --no-tempdir-cleanup -f '23%' test/brutto.bats
# ok 1 23% od 10000 groszy
# BATS_RUN_TMPDIR: /danaco/cache/konta/admin/tmp/bats-run-jibO0G
ls /danaco/cache/konta/admin/tmp/bats-run-jibO0G
# 1-brutto.bats.src  bats-gather-tests.trace  file  gather-tests.out  suite …
```
`--abort` skraca czekanie w długich zestawach (np. gdy pierwszy test wykazał, że środowisko nie działa).
Zachowany katalog przebiegu zawiera przetworzony plik testu (`*.src` — to, co bats faktycznie wykonał) i
katalogi tymczasowe testów; po diagnozie usuń go ręcznie (sam katalog `$TMPDIR` sprząta się po 2 dniach).

### Przepis 18. Nazwy plików ze spacjami — test i analiza statyczna razem
```bash
# bin/rozmiary_zle.sh:  for f in $@;   do wc -c < "$f"; done
# bin/rozmiary.sh:      for f in "$@"; do wc -c < "$f"; done
setup() { printf 'abc' > "$BATS_TEST_TMPDIR/faktura 01.txt"; }
@test "nazwa ze spacją - wersja zła"   { run …/rozmiary_zle.sh "$BATS_TEST_TMPDIR/faktura 01.txt"; [ "$output" = "3" ]; }
@test "nazwa ze spacją - wersja dobra" { run …/rozmiary.sh     "$BATS_TEST_TMPDIR/faktura 01.txt"; [ "$output" = "3" ]; }
```
Wynik: `not ok 1 … wersja zła`, `ok 2 … wersja dobra`. Ten sam błąd shellcheck wskazuje bez
uruchamiania (`bin/rozmiary_zle.sh:2:10: error: Double quote array expansions to avoid re-splitting
elements. [SC2068]`). Zasada: shellcheck łapie klasę błędu, bats potwierdza zachowanie na realnych
danych (np. plikach klienta „Faktura 01.pdf”).

## 7. Integracja z innymi programami serwera

- **`shellcheck`**, **`shfmt`** — jakość i styl skryptów oraz plików `.bats`.
- **`parallel`** — równoległe uruchamianie (`-j`).
- **`lefthook`**/**`pre-commit`** — `bats test/` w `pre-push`, `shellcheck` w `pre-commit`.
- **`gotestsum`**/**`pytest`** — gdy logika wyrośnie z Bash, testy przenosi się do języka programu.
- **`bramka`** — testy kodu aplikacji; bats — skryptów wokół niej.

## 8. Wydajność

- 7 testów skryptu — 0,25 s; narzut to start `bash` dla każdego testu (kilka ms, `-T` pokazuje 7 ms).
- Najwięcej kosztują prawdziwe zależności (sieć, bazy) — zaślepiaj je (przepis 7), a testy integracyjne
  trzymaj w osobnym pliku z tagiem i uruchamiaj rzadziej.
- `-j` przyspiesza wolne testy liniowo z liczbą zadań (4 × 1 s → 1,27 s).

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Test przechodzi mimo złego wyniku | brak asercji po `run` (sam `run` nie zawodzi) | zawsze sprawdzaj `$status`/`$output` |
| `$output` zawiera też komunikaty błędów | stdout i stderr połączone | `run --separate-stderr` (wymaga `bats_require_minimum_version 1.5.0`) |
| `echo` w teście nie widać | wyjście testu jest przechwytywane | `echo "# …" >&3` albo `--show-output-of-passing-tests` |
| `Error: --filter-status needs '…/.bats/run-logs/'` | brak katalogu dzienników | utwórz i dodaj do `.gitignore` |
| `bats_load_safe: Could not find '…/brak_pliku'[.bash]` | brak pliku `nazwa.bash` obok testu | `load nazwa` bez rozszerzenia, plik w katalogu testu (lub ścieżka względem `$BATS_TEST_DIRNAME`) |
| Testy zależne od kolejności/plików psują się przy `-j` | wspólny stan | `$BATS_TEST_TMPDIR`, brak wspólnych zasobów |
| Brak `assert_output` | brak bibliotek bats-assert | własne funkcje (przepis 6) lub biblioteki w repozytorium |
| Prawdziwe wywołania sieci w testach | brak zaślepek | zaślepka przez `PATH` (przepis 7) |
| `run cmd \| grep …` zawsze zawodzi | potok dostaje wyjście `run`, nie `cmd` | `run bash -c 'cmd \| grep …'` albo `bats_pipe` (przepis 13) |
| `08: wartość za duża na podstawę` w skrypcie | zera wiodące w `$(( ))` to liczby ósemkowe | `10#$zmienna` (przepis 16) |
| Katalogi `bats-run-*` w `$TMPDIR` | przebiegi z `--no-tempdir-cleanup` | usuń po diagnozie |

## 10. Checklista

- [ ] Każdy test: `run` + sprawdzenie kodu i wyjścia; ścieżki przez `$BATS_TEST_DIRNAME`.
- [ ] Przypadki błędne (kody ≠ 0, komunikaty na stderr) też przetestowane (`run -N`, `--separate-stderr`).
- [ ] Pliki tymczasowe tylko w `$BATS_TEST_TMPDIR`; `.bats/` w `.gitignore`.
- [ ] Zależności zewnętrzne zaślepione; testy integracyjne otagowane.
- [ ] Raport JUnit w CI; `shellcheck` na skryptach i testach.
- [ ] Testy nakładek serwera po zmianach w `/danaco/programy/bin`.
- [ ] Dane „trudne” w testach: zera wiodące, spacje w nazwach plików, puste argumenty, polskie znaki.

## 11. Ścieżka nauki

1. **Start:** sekcja 5 i przepis 1 — `@test`, `run`, `$status`, `$output`.
2. **Błędy i wyjście:** `run -N`, `--separate-stderr`, `>&3` (przepisy 1, 10).
3. **Organizacja:** przepisy 2, 3, 6 — filtry, tagi, ponowne uruchomienie, pomocnicze funkcje.
4. **Izolacja:** przepis 7 — zaślepki poleceń; `setup`/`teardown`.
5. **CI:** przepisy 5, 8, 11 — JUnit, równoległość, zapis wyjść.
6. **Zaawansowane:** przepis 9 (testy infrastruktury serwera), własne formatery (`-F /ścieżka`), testy
   skryptów z `set -euo pipefail` w trudnych przypadkach (puste zmienne, potoki).

## 12. Licencja

bats-core — licencja **MIT**; swobodne użycie komercyjne.
