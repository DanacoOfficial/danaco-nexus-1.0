---
name: gotestsum
description: >-
  Uruchamia testy Go (go test -json pod spodem) i pokazuje czytelny wynik — linia na pakiet lub na
  test, zebrane porażki i błędy kompilacji na końcu — oraz tworzy raport JUnit XML, zapis zdarzeń
  JSON, powtórki nieudanych testów (--rerun-fails) i listę najwolniejszych testów (tool slowest). Użyj
  zamiast gołego go test, gdy wynik ma trafić do rozmowy lub CI, gdy trzeba odróżnić test niestabilny
  od prawdziwego błędu, znaleźć wolne testy albo przerwać przebieg po N porażkach. Wyzwalacze — flaky
  test, raport JUnit, który test padł, cached, setup failed, build failed.
---

# gotestsum — czytelne uruchamianie testów Go

## 1. Do czego służy i kiedy sięgać

`gotestsum` to nakładka na `go test`: uruchamia `go test -json`, odbiera strumień zdarzeń i
wyświetla go w wybranym formacie. Zamiast dziesiątek linii `=== RUN`/`--- PASS` z `go test -v`
dostajesz linię na pakiet (albo na test), a na końcu zebrane w jednym miejscu wszystkie
niepowodzenia (`=== Failed`) i błędy kompilacji/konfiguracji (`=== Errors`), plus podsumowanie
`DONE 8 tests, 2 failures in 0.302s`.

Mocne strony:
- **sekcja `=== Failed`** — wszystkie nieudane testy z komunikatami, niezależnie od kolejności
  wykonania pakietów; nie trzeba przewijać logu;
- **formaty** — od kropek po zdania (`testdox`), także grupowanie logów dla GitHub Actions;
- **JUnit XML** (`--junitfile`) i pełny zapis zdarzeń (`--jsonfile`) bez własnego parsera;
- **`--rerun-fails`** — powtarza tylko nieudane testy i zapisuje raport powtórek: odróżnia test
  niestabilny (raz pada, raz przechodzi) od prawdziwego błędu (pada zawsze);
- **`gotestsum tool slowest`** — lista testów wolniejszych niż próg, opcjonalnie z automatycznym
  wstawieniem `t.Skip` w trybie `-short`;
- wszystkie flagi `go test` (`-race`, `-cover`, `-run`, `-count`, `-short`, `-timeout`) przechodzą
  bez zmian po `--`; narzut względem gołego `go test` jest niemierzalny (sekcja 8).

### Kiedy NIE używać (alternatywy na serwerze)

| Sytuacja | Lepiej |
|---|---|
| Szybkie „czy przechodzi” w skrypcie, wynik liczy się tylko jako kod wyjścia | `go test ./...` (tak robi `bramka`) |
| Szczegółowe pokrycie linia po linii | `go test -coverprofile=… ` + `go tool cover -func/-html` |
| Debugowanie pojedynczego testu krok po kroku | `dlv test ./pakiet -- -test.run TestX` (skill `dlv`) |
| Analiza statyczna, martwy kod | `golangci-lint`, `deadcode`, `govulncheck` |
| Testy Rusta | `cargo nextest` (używa go `bramka`) |
| Testy Pythona/JS | `pytest`, `vitest`/`jest` |

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `gotestsum` → dowiązanie `/danaco/programy/bin/gotestsum` → `/danaco/programy/kod/go/narzedzia/gotestsum` |
| Wersja | `gotestsum version v1.13.0` |
| Wymaga | `go` w `PATH`: `/danaco/programy/kod/go/go/bin/go`, `go version go1.26.0 linux/amd64` |
| Rejestr | `/danaco/programy/katalog/rejestr/testy.json`, wpis `"polecenie": "gotestsum"` |
| Sąsiednie narzędzia w tym katalogu | `deadcode`, `dlv`, `goimports`, `gopls` |
| Dla `-race` | `gcc` (`/usr/bin/gcc`), `CGO_ENABLED=1` — oba dostępne |

Przed pracą: `. /danaco/programy/katalog/sciezki.sh`. W sesjach bez zmiennych cache wczytaj też
`. /etc/profile.d/51-danaco-cache.sh` (ustawia katalogi Go opisane w sekcji 3).

## 3. Pliki tymczasowe i cache

`gotestsum` sam nie ma cache — korzysta z cache `go`:

| Zmienna Go | Wartość na serwerze | Co tam trafia |
|---|---|---|
| `GOCACHE` | `/danaco/cache/go-build` | skompilowane pakiety **i wyniki testów** (stąd „(cached)”) |
| `GOMODCACHE` | `/danaco/cache/go-mod` | pobrane moduły |
| `GOPATH` | `/danaco/cache/go` | |
| `GOPROXY` | `https://proxy.golang.org,direct` | |
| `GOTOOLCHAIN` | `auto` | |

Zasady:
- raporty (`wyniki.xml`, `przebieg.json`, `pokrycie.out`) zapisuj do katalogu roboczego zadania w
  `$TMPDIR` = `/danaco/cache/konta/$USER/tmp` albo do katalogu raportów projektu (np. `build/`
  wpisany w `.gitignore`) — nie do `~`;
- próbne moduły Go zakładaj w `$TMPDIR` (`mkdir -p "$TMPDIR/proba-go" && cd … && go mod init …`);
- nie czyść `GOCACHE` bez potrzeby (`go clean -cache` usuwa wspólny cache kompilacji); żeby
  ominąć zapamiętane wyniki testów, wystarczy `-count=1`.

## 4. Składnia: flagi `gotestsum` PRZED `--`, flagi `go test` PO `--`

```
gotestsum [flagi gotestsum] -- [flagi i pakiety go test]
gotestsum --format testname --junitfile wyniki.xml -- -race -cover ./...
```
Bez `--` i bez argumentów `gotestsum` testuje bieżący katalog (`./...` trzeba podać jawnie, jeśli
chcesz całe drzewo). Flaga `go test` postawiona przed `--` kończy się błędem nierozpoznanej flagi
`gotestsum`.

## 5. Pełny przegląd opcji (v1.13.0, z `gotestsum --help`)

### Wyjście na ekran
| Flaga | Znaczenie |
|---|---|
| `-f, --format` | format (tabela niżej); domyślnie `pkgname`; też zmienna `GOTESTSUM_FORMAT` |
| `--format-icons` | `default` (✓ ∅ ✖), `hivis` (✅ ➖ ❌), `text` (PASS SKIP FAIL), `codicons`/`octicons`/`emoticons` (wymagają czcionek Nerd Fonts) |
| `--format-hide-empty-pkg` | nie pokazuje pakietów bez testów (∅) |
| `--hide-summary` | ukrywa sekcje podsumowania: `skipped,failed,errors,output` |
| `--no-color` | wyłącza kolory (domyślnie włączone przy terminalu) |
| `--debug` | logi diagnostyczne samego gotestsum |

| Format | Wygląd (sprawdzony) |
|---|---|
| `pkgname` | `✓  kalk (302ms)`, `✖  siec (1ms)`, `∅  pusty` |
| `pkgname-and-test-fails` | jak wyżej + pełny wydruk nieudanych testów przy pakiecie |
| `testname` | `PASS kalk.TestBrutto/vat23 (0.00s)`, `FAIL siec.TestZly (0.00s)`, `EMPTY pusty` |
| `testdox` | `✓ Brutto vat 23 (0.00s)` — nazwa testu zamieniona na zdanie |
| `dots`, `dots-v2` | znak na test (v2: linia na pakiet) |
| `github-actions` | `testname` z grupowaniem logów GitHub Actions |
| `standard-quiet`, `standard-verbose` | jak `go test` / `go test -v`, z podsumowaniem gotestsum |

### Pliki raportów
| Flaga | Znaczenie |
|---|---|
| `--junitfile PLIK` | JUnit XML (też `GOTESTSUM_JUNITFILE`) |
| `--junitfile-project-name NAZWA` | atrybut `name` w `<testsuites>` |
| `--junitfile-testsuite-name full\|relative\|short` | nazwa pakietu w `<testsuite>` (domyślnie pełna ścieżka modułu) |
| `--junitfile-testcase-classname full\|relative\|short` | pole `classname` w `<testcase>` |
| `--junitfile-hide-empty-pkg`, `--junitfile-hide-skipped-tests` | pomija puste pakiety / pominięte testy |
| `--jsonfile PLIK` | wszystkie zdarzenia `go test -json` (także `output`) |
| `--jsonfile-timing-events PLIK` | tylko zdarzenia pass/skip/fail — mniejszy plik do `tool slowest` |

### Sterowanie przebiegiem
| Flaga | Znaczenie |
|---|---|
| `--packages "LISTA"` | pakiety do testu (rozdzielone spacją); wymagane przy `--rerun-fails` z flagami po `--` |
| `--rerun-fails[=N]` | powtarza nieudane testy do N razy (samo `--rerun-fails` = 2) |
| `--rerun-fails-max-failures N` | nie powtarzaj, gdy w pierwszym przebiegu padło więcej niż N testów (domyślnie 10) |
| `--rerun-fails-report PLIK` | raport: test → liczba przebiegów i porażek |
| `--rerun-fails-run-root-test` | przy porażce podtestu powtarza cały test nadrzędny |
| `--rerun-fails-abort-on-data-race` | nie powtarza, gdy wykryto wyścig danych |
| `--max-fails N` | kończy przebieg po N porażkach |
| `--post-run-command "POLECENIE"` | uruchamia polecenie po testach ze zmiennymi `TESTS_TOTAL`, `TESTS_FAILED`, `TESTS_SKIPPED`, `TESTS_ERRORS` (i ścieżkami plików raportów, jeśli ustawione) |
| `--raw-command` | nie dokleja `go test -json`; po `--` podajesz polecenie, które samo wypisuje JSON |
| `--watch`, `--watch-chdir`, `--watch-clear` | tryb ciągły przy zmianach plików `.go` (do pracy interaktywnej, nie w zadaniach wsadowych) |

### Podkomendy
| Podkomenda | Działanie |
|---|---|
| `gotestsum tool slowest --jsonfile P [--threshold 100ms]` | wypisuje testy wolniejsze niż próg (mediana przy powtórzeniach) |
| `gotestsum tool slowest … --skip-stmt testing.Short` | **modyfikuje pliki `_test.go`**: wstawia `if testing.Short() { t.Skip(…) }` do wolnych testów |
| `gotestsum help` | pomoc |

**Kod wyjścia:** 0 — wszystko przeszło (także po udanych powtórkach); 1 — porażki, błędy
kompilacji lub konfiguracji; komunikaty `ERROR …` na końcu (np. przerwanie przez `--max-fails`).

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026 na module próbnym)

Moduł próbny w `$TMPDIR/proba-gts` (`go mod init danaco.pl/probagts`): pakiet `kalk` (testy
tabelaryczne z podtestami, wolny test 300 ms), `siec` (test zawsze padający i test niestabilny),
`pusty` (bez testów), `wyscig` (wyścig danych), `zepsuty` (błąd kompilacji).

### Przepis 1. Podstawowe uruchomienie całego modułu
```bash
cd "$TMPDIR/proba-gts" && gotestsum -- ./...
```
```
✖  siec (1ms)
✓  kalk (302ms)

=== Failed
=== FAIL: siec TestZly (0.00s)
    siec_test.go:9: oczekiwano 5, jest 4
…
DONE 8 tests, 2 failures in 0.302s
```
Kod wyjścia 1. Liczba „tests” obejmuje podtesty (`TestBrutto` + 3 przypadki = 4).

### Przepis 2. Wyniki świeże, a nie z cache
Drugie uruchomienie bez zmian w kodzie pokazuje `✓  kalk (cached)` i `DONE 6 tests in 0.000s` —
`go test` odtwarza zapamiętany wynik z `GOCACHE`. Przy testach zależnych od środowiska, plików,
sieci albo czasu wymuś wykonanie:
```bash
gotestsum -- -count=1 ./...
```

### Przepis 3. Który test dokładnie padł — `testname`
```bash
gotestsum --format testname -- -count=1 ./...
```
```
PASS kalk.TestBrutto/vat23 (0.00s)
PASS kalk.TestBrutto (0.00s)
PASS kalk.TestWolny (0.30s)
EMPTY pusty
FAIL siec.TestZly (0.00s)
```
Dla nieudanych testów format dołącza ich pełne wyjście (`=== RUN`, komunikat, `--- FAIL`).

### Przepis 4. Wynik do rozmowy z osobą nietechniczną — `testdox`
```bash
gotestsum --format testdox -- ./kalk
```
```
danaco.pl/probagts/kalk:
 ✓ Brutto (0.00s)
 ✓ Brutto vat 23 (0.00s)
 ✓ Suma (0.00s)
```
Działa najlepiej, gdy nazwy testów i podtestów są opisowe (`TestBrutto/zwolniony` → „Brutto
zwolniony”). Format ustawiony na stałe dla sesji: `export GOTESTSUM_FORMAT=testdox`.

### Przepis 5. Raport JUnit dla CI
```bash
gotestsum --junitfile build/junit.xml --junitfile-project-name probagts \
  --junitfile-testsuite-name short --junitfile-testcase-classname short -- -count=1 ./...
```
```xml
<testsuites name="probagts" tests="8" failures="2" errors="0" time="0.302289">
  <testsuite tests="6" failures="0" time="0.302000" name="kalk" timestamp="2026-09-29T08:29:53Z">
    <properties><property name="go.version" value="go1.26.0 linux/amd64"></property></properties>
    <testcase classname="kalk" name="TestSuma" time="0.000000"></testcase>
```
Bez `short` nazwy to pełne ścieżki modułu (`danaco.pl/probagts/kalk`). Decyzję automatyczną opieraj
na atrybutach `failures`/`errors` w `<testsuites>` (np. `xmllint --xpath 'string(/testsuites/@failures)' build/junit.xml`),
a nie na tekście z konsoli.

### Przepis 6. Test niestabilny czy prawdziwy błąd — `--rerun-fails`
```bash
gotestsum --rerun-fails=2 -- -count=1 ./...
# ERROR when go test args are used with --rerun-fails the list of packages to test must be specified by the --packages flag

gotestsum --rerun-fails=2 --packages=./... --rerun-fails-report=build/powtorki.txt -- -count=1
```
Wynik: `DONE 3 runs, 11 tests, 4 failures`, w sekcji Failed wpisy `TestZly (re-run 1)` i
`(re-run 2)`, a raport:
```
danaco.pl/probagts/siec.TestNiestabilny: 2 runs, 1 failures
danaco.pl/probagts/siec.TestZly: 3 runs, 3 failures
```
Interpretacja: `TestNiestabilny` przeszedł przy powtórce — niestabilny (szukaj zależności od
kolejności, czasu, plików, współbieżności); `TestZly` padł 3 z 3 razy — prawdziwy błąd. Kod
wyjścia jest 0 tylko wtedy, gdy każdy test w końcu przeszedł. Gdy w pierwszym przebiegu pada
więcej niż 10 testów, powtórek nie ma (`--rerun-fails-max-failures`) — to zwykle awaria, nie
niestabilność.

### Przepis 7. Szybka bramka — przerwij po pierwszej porażce
```bash
gotestsum --max-fails 1 -- -count=1 ./...
# … DONE 7 tests, 2 failures in 0.002s
# ERROR ending test run because max failures was reached
```
Próg sprawdzany jest na strumieniu zdarzeń — pakiet, który już wystartował, może dopisać jeszcze
kilka wyników (tu 2 porażki przy progu 1), ale kolejne pakiety nie są czekane.

### Przepis 8. Wyścigi danych
```bash
gotestsum --format testname -- -count=1 -race ./wyscig
# WARNING: DATA RACE … testing.go:1712: race detected during execution of test
# FAIL wyscig.TestLicz (0.00s)
gotestsum --rerun-fails=2 --rerun-fails-abort-on-data-race --packages=./wyscig -- -count=1 -race
# ERROR rerun aborted because previous run had a data race
```
Wyścig to błąd kodu, nie niestabilność — `--rerun-fails-abort-on-data-race` nie pozwala, żeby
szczęśliwa powtórka „zamaskowała” go w CI. `-race` spowalnia testy kilkukrotnie i wymaga cgo
(`gcc` jest na serwerze).

### Przepis 9. Najwolniejsze testy
```bash
gotestsum --jsonfile build/przebieg.json -- -count=1 ./...
gotestsum tool slowest --jsonfile build/przebieg.json --threshold 100ms
# danaco.pl/probagts/kalk TestWolny 300ms
```
Z `--skip-stmt testing.Short` narzędzie **zmienia pliki źródłowe** — wstawia na początku wolnych
testów:
```go
if testing.Short() {
    t.Skip("too slow for testing.Short")
}
```
Zrób to tylko na czystym drzewie git (żeby zobaczyć zmianę w `git diff`), bo wstawia instrukcję
nawet do testu, który już ma własne sprawdzenie `testing.Short()` (sprawdzone — powstał duplikat).
Potem `gotestsum -- -short ./...` pomija wolne testy (`SKIP kalk.TestWolny`).

### Przepis 10. Pokrycie w linii pakietu i szczegóły
```bash
gotestsum -- -count=1 -cover -coverprofile=build/pokrycie.out ./kalk
# ✓  kalk (303ms) (coverage: 75.0% of statements)
go tool cover -func=build/pokrycie.out
# kalk.go:3: Suma 100.0%   kalk.go:4: Brutto 66.7%   total: (statements) 75.0%
go tool cover -html=build/pokrycie.out -o build/pokrycie.html
```

### Przepis 11. Akcja po testach (powiadomienie, próg)
```bash
gotestsum --post-run-command 'sh -c "test \$TESTS_FAILED -eq 0 || echo \"PADŁO: \$TESTS_FAILED z \$TESTS_TOTAL\""' -- ./...
```
Dostępne zmienne (sprawdzone): `TESTS_TOTAL`, `TESTS_FAILED`, `TESTS_SKIPPED`, `TESTS_ERRORS`.

### Przepis 12. Odtworzenie raportu z zapisanego JSON (bez ponownego uruchamiania)
```bash
go test -json -count=1 ./kalk > build/surowe.json          # np. zapisane wcześniej w CI
gotestsum --raw-command --format testname -- cat build/surowe.json
gotestsum --raw-command --junitfile build/junit.xml -- cat build/surowe.json
```

### Przepis 13. Wybrane testy i podtesty
```bash
gotestsum --format testname -- -count=1 -run 'TestBrutto/vat23' ./kalk
gotestsum --format testname -- -count=1 -run 'TestBrutto' -skip 'TestBrutto/zwolniony' ./kalk
# PASS kalk.TestBrutto/vat23, PASS kalk.TestBrutto/vat8, PASS kalk.TestBrutto — bez „zwolniony”
```
Wzorce `-run` i `-skip` są wyrażeniami regularnymi dopasowywanymi osobno do każdego poziomu nazwy
(rozdzielonego `/`). Pułapka sprawdzona na serwerze: `-skip 'zwolniony'` **nie** pomija podtestu —
pierwszy poziom wzorca porównywany jest z nazwą `TestBrutto`, która do niego nie pasuje. Trzeba
podać pełną ścieżkę `TestBrutto/zwolniony`.

### Przepis 14. Krótszy wynik — tylko to, co ważne
```bash
gotestsum --hide-summary=output -- -count=1 ./siec
# ✖  siec (2ms) / === Failed / === FAIL: siec TestZly (0.00s) / … — nazwy bez komunikatów
gotestsum --hide-summary=failed,output -- -count=1 ./siec
# ✖  siec (2ms) / DONE 2 tests, 2 failures in 0.002s   (kod wyjścia nadal 1)
```
Przydatne w długich przebiegach, gdy szczegóły i tak trafiają do `--junitfile`/`--jsonfile`.

## 6a. Jak pisać testy, żeby raport był czytelny

- **Podtesty z nazwami opisowymi** (`t.Run("zwolniony", …)`) — w `testname` widać
  `kalk.TestBrutto/zwolniony`, w `testdox` „Brutto zwolniony”. Spacje w nazwie Go zamienia na `_`.
- **Komunikat porażki z wartościami**: `t.Errorf("Brutto(%d,%d)=%d, chce %d", …)` — w sekcji Failed
  zobaczysz plik, linię i konkretne liczby, bez uruchamiania debuggera.
- **`t.Fatal` vs `t.Error`**: `Fatal` przerywa test (kolejne sprawdzenia się nie wykonają), `Error`
  zbiera wszystkie rozbieżności w jednym przebiegu.
- **`t.Log`** pojawia się w wyniku tylko przy porażce albo z `-v` (format `standard-verbose`).
- **Testy wolne** oznaczaj `if testing.Short() { t.Skip(…) }` — `gotestsum -- -short ./...` w pętli
  pracy, pełny zestaw w CI.
- **Testy zależne od plików tymczasowych** — `t.TempDir()` (katalog w `$TMPDIR`, usuwany po teście),
  a nie stałe ścieżki; to najczęstsza przyczyna testów niestabilnych przy równoległym `-p`.

## 7. Integracja z innymi programami serwera

- **`bramka`** (`/danaco/programy/bin/bramka`) — dla projektów z `go.mod` uruchamia `go vet ./...` i
  `go test ./...` (bez gotestsum). `gotestsum` stosuj, gdy potrzebny czytelny raport albo JUnit;
  kod wyjścia jest równoważny.
- **`golangci-lint`, `govulncheck`, `deadcode`** — przed testami: lint i podatności; typowa kolejność:
  `go vet ./... && golangci-lint run && gotestsum --junitfile build/junit.xml -- -race -count=1 ./...`.
- **`dlv`** — gdy `gotestsum` wskaże test, debuguj go: `dlv test ./siec -- -test.run '^TestZly$'`.
- **`xmllint`** — odczyt liczników z JUnit (przepis 5).
- **`jq`** — analiza pliku `--jsonfile`, np. testy z porażką:
  `jq -r 'select(.Action=="fail" and .Test) | .Package+" "+.Test' build/przebieg.json`.
- **`hyperfine`** — porównanie czasu całego zestawu testów przed/po zmianie.
- **`gopls`** — w edytorze; nie ma związku z raportem, ale te same testy uruchamia przez `go test`.

## 8. Wydajność

- Narzut `gotestsum` jest pomijalny: `hyperfine` na pakiecie `kalk` — `go test -count=1` 384,3 ms,
  `gotestsum -- -count=1` 385,3 ms (1,00 ± 0,02).
- Czas zależy od `go test`: kompilacja pakietów (cache w `/danaco/cache/go-build`), `-race`
  (kilkukrotnie wolniej), `-count=1` (bez cache wyników), `-p N` (liczba pakietów równolegle,
  domyślnie liczba rdzeni — 32).
- `--rerun-fails` uruchamia `go test` ponownie tylko dla nieudanych testów (osobny proces na każdą
  rundę), więc koszt to głównie ponowna kompilacja pakietów z porażkami.
- Wolne testy znajdziesz przepisem 9; w pętli pracy stosuj `-short`, pełny zestaw w bramce.

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `ERROR when go test args are used with --rerun-fails the list of packages …` | pakiety podane po `--` razem z `--rerun-fails` | `--packages=./...`, po `--` tylko flagi |
| `unknown flag: --race` / nierozpoznana flaga | flaga `go test` przed `--` | przenieś za `--` |
| `FAIL ./... [setup failed]` + `directory prefix . does not contain main module` | uruchomione poza modułem Go | `cd` do katalogu z `go.mod` |
| `FAIL ./nieistnieje [setup failed]` + `stat …: directory not found` | literówka w ścieżce pakietu | popraw ścieżkę |
| `[build failed]` w Failed + błąd kompilacji w `=== Errors` | kod się nie kompiluje | napraw kompilację (`go build ./...`, `go vet`) |
| `(cached)` i `0.000s`, test „nie reaguje” na zmianę danych | cache wyników `go test` | `-count=1` |
| Po powtórkach kod 0, a test był czerwony | test niestabilny przeszedł w powtórce | czytaj `--rerun-fails-report`, naprawiaj przyczynę |
| Brak powtórek mimo `--rerun-fails` | > 10 porażek w 1. przebiegu | napraw awarię albo podnieś `--rerun-fails-max-failures` |
| `ERROR rerun aborted because previous run had a data race` | wyścig danych | napraw synchronizację (przepis 8) |
| Ikony jako prostokąty | `codicons`/`octicons`/`emoticons` bez czcionki | `--format-icons text` lub `default` |
| `git diff` pokazuje nowe `t.Skip` | `tool slowest --skip-stmt` zmienia pliki | przejrzyj zmianę, usuń duplikaty |
| `-race requires cgo` | `CGO_ENABLED=0` w środowisku | `CGO_ENABLED=1` (na serwerze domyślnie 1) |

## 10. Checklista

- [ ] Jestem w katalogu z `go.mod`; `go` i `gotestsum` w `PATH` (`sciezki.sh`).
- [ ] Flagi `gotestsum` przed `--`, flagi `go test` po `--`.
- [ ] `-count=1`, gdy wynik ma odzwierciedlać bieżący stan (nie cache).
- [ ] Raporty (`junit.xml`, `przebieg.json`, `pokrycie.out`) w `build/` lub `$TMPDIR`, nie w `~`.
- [ ] Przy `--rerun-fails`: `--packages`, raport powtórek, `--rerun-fails-abort-on-data-race` przy `-race`.
- [ ] Decyzje automatyczne na podstawie kodu wyjścia lub atrybutów JUnit, nie tekstu.
- [ ] Niestabilne testy zgłoszone/naprawione, a nie tylko „przepuszczone” powtórką.
- [ ] Po `tool slowest --skip-stmt` przejrzany `git diff`.

## 11. Ścieżka nauki

1. **Start:** przepis 1 i 2 — czytanie `✓/✖/∅`, sekcji Failed/Errors, znaczenie `(cached)` i `-count=1`.
2. **Formaty:** przepisy 3–4, `--format-icons`, `--format-hide-empty-pkg`, `--hide-summary`.
3. **CI:** przepis 5 (JUnit), przepis 11 (akcja po testach), przepis 12 (odtwarzanie z JSON).
4. **Niezawodność:** przepis 6 (niestabilne testy), 8 (wyścigi), 7 (szybka bramka).
5. **Wydajność testów:** przepis 9 (`tool slowest`), `-short`, `-p`, pomiar `hyperfine`.
6. **Zaawansowane:** analiza `--jsonfile` przez `jq`, `--rerun-fails-run-root-test` dla podtestów
   tabelarycznych, połączenie z `dlv` przy trudnych porażkach, tryb `--watch` przy pracy lokalnej.

## 12. Licencja

`gotestsum` (projekt gotest.tools / gotestyourself) — licencja **Apache-2.0**; swobodne użycie
komercyjne. Formater `testdox` korzysta z biblioteki `gotestdox` (MIT).
