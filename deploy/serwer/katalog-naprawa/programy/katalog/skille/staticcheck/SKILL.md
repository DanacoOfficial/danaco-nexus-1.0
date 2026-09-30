---
name: staticcheck
description: >-
  Staticcheck 2026.2.1 — zaawansowana analiza statyczna Go: błędy logiczne (SA), uproszczenia (S1),
  styl (ST1) i nieużywany kod (U1000), 149 reguł z opisem przez -explain. Użyj przed scaleniem zmian
  w Go, gdy go vet nic nie widzi, a kod budzi wątpliwości: przestarzałe API, nieczytany wynik funkcji
  bez efektów ubocznych, nil zamiast context, nieskończona rekurencja, t.Fatal w gorutynie, zły format
  Printf. Wyzwalacze — staticcheck, SA1019, lint:ignore, staticcheck.conf, U1000, macierz tagów
  (-matrix). Wiele linterów naraz — golangci-lint; podatności zależności — govulncheck.
---

# staticcheck — zaawansowana analiza statyczna Go

## 1. Do czego służy i kiedy sięgać

`staticcheck` (projekt `honnef.co/go/tools`) analizuje pakiety Go bez uruchamiania ich i zgłasza:
- **SA** — błędy logiczne i prawdopodobne pomyłki (95 reguł): użycie przestarzałego API, wynik
  funkcji bez efektów ubocznych wyrzucony (`d.Add(…)` na `time.Time`), `nil` jako `context.Context`,
  nieskończona rekurencja, `t.Fatal` wywołane w gorutynie, zły format `Printf`,
  `strings.ToLower(a) == strings.ToLower(b)` zamiast `strings.EqualFold`;
- **S1** — uproszczenia kodu (35 reguł), np. porównanie z `true`;
- **ST1** — styl i nazewnictwo (18 reguł), np. wielka litera i kropka w komunikacie błędu;
- **U1000** — nieużywane nieeksportowane funkcje, typy, pola, stałe.

Każda reguła ma kod (`SA4017`) i opis (`staticcheck -explain SA4017`), a wynik jest deterministyczny
i szybki (z cache). Reguły QuickFix (QF) znane z `gopls` nie są dostępne w tym poleceniu
(`staticcheck -list-checks | grep -c QF` → 0).

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Relacja do staticcheck |
|---|---|
| `go vet` | wbudowane, wąskie; na próbce złapało tylko 1 z 10 problemów (format `Sprintf`) |
| `golangci-lint` 2.13.2 | agregator wielu linterów; zawiera staticcheck jako linter `staticcheck` (na próbce: te same 8 zgłoszeń w trybie `--enable-only staticcheck`). Wybierz go, gdy projekt ma `.golangci.yml`; samodzielny `staticcheck` — gdy chcesz tylko te reguły, `-explain`, `-matrix` i najprostszą konfigurację |
| `deadcode` | martwy kod całego programu od `main` (także funkcje eksportowane); U1000 działa w obrębie pakietu i tylko dla identyfikatorów nieeksportowanych |
| `govulncheck` | znane podatności w zależnościach i bibliotece standardowej — zupełnie inny cel |
| `gopls` | te same analizy w edytorze w czasie pisania |
| `gotestsum`, `dlv` | uruchamianie testów i debugowanie — już po analizie statycznej |

### Współpraca z `bramka`

`bramka` (v2, moduł `/danaco/programy/kod/bramka`) dla projektów Go uruchamia **tylko** `go vet`
(klucz `[go] vet` w `.bramka.toml`) oraz `go test` z mutacjami w trybie `--jakosc`; staticcheck nie
jest w niej wywoływany, a `.bramka.toml` odrzuca nieznane klucze, więc nie da się go tam dopisać.
Uruchamiaj go obok: w haku `lefthook`/`pre-commit`, w CI albo ręcznie przed `bramka --przed-scaleniem`.
Kolejność w praktyce: `staticcheck ./...` (sekundy, z cache ułamki sekund) → `bramka`.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `staticcheck` → `/danaco/programy/bin/staticcheck` → `/danaco/programy/kod/narzedzia/staticcheck/staticcheck` |
| Wersja | `staticcheck 2026.2.1 (0.8.1)`, moduł `honnef.co/go/tools@v0.8.1`, zbudowany Go 1.27.0 (`staticcheck -debug.version`) |
| Źródło | plik `ZRODLO`: wydanie `staticcheck_linux_amd64.tar.gz` z GitHuba (`dominikh/go-tools`); obok `LICENSE`, `LICENSE-THIRD-PARTY` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "staticcheck"` |
| Wymaga | `go` w `PATH` (lokalnie go1.26.0) — pakiety ładuje przez `go list` |

## 3. Pliki tymczasowe i cache

- Cache analiz: `$XDG_CACHE_HOME/staticcheck` = `/danaco/cache/konta/$USER/xdg/staticcheck` (po
  analizie `net/http` — 11 MB). Pierwszy przebieg `net/http` 2,6 s, powtórny 0,09 s.
- Kompilacja typów korzysta z `GOCACHE=/danaco/cache/go-build`. Wspólny `GOMODCACHE=/danaco/cache/go-mod`
  jest tylko do odczytu — przy brakujących modułach projektu uruchamiaj
  `GOMODCACHE="$TMPDIR/go-mod" staticcheck ./...` (sprzątanie: `go clean -modcache` z tą samą zmienną).
- Pliki wyników (`-f json`, `-f binary`) zapisuj do `$TMPDIR` = `/danaco/cache/konta/$USER/tmp` albo do
  katalogu raportów CI, nie do repozytorium i nie do `~`.

## 4. Pełny przegląd opcji

| Flaga | Znaczenie |
|---|---|
| `staticcheck [flagi] pakiety` | wzorce jak w `go list`: `./...`, `./cmd/...`, `net/http` |
| `-checks LISTA` | włączone reguły, np. `all`, `SA*`, `all,-ST1000,-SA1019`; domyślnie `inherit` (z konfiguracji) |
| `-fail LISTA` | które reguły ustawiają kod wyjścia ≠ 0 (domyślnie `all`); pozostałe tylko się wypisują |
| `-f text\|stylish\|json` | format; nieudokumentowany w pomocy, ale działający `-f binary` służy do `-merge` |
| `-explain KOD` | opis reguły, od kiedy jest, adres dokumentacji |
| `-list-checks` | wszystkie reguły z krótkim opisem (149) |
| `-go 1.x\|module` | wersja Go, względem której ocenia się kod (domyślnie z `go.mod`) |
| `-tests` | czy analizować pliki `_test.go` (domyślnie `true`) |
| `-tags a,b` | tagi budowania |
| `-matrix` | czyta ze stdin macierz konfiguracji budowania i łączy wyniki |
| `-merge PLIKI` | scala wyniki kilku przebiegów zapisanych `-f binary` |
| `-show-ignored` | pokazuje także zgłoszenia wyciszone dyrektywami |
| `-version`, `-debug.version` | wersja (i moduły, z których zbudowano) |

**Kod wyjścia:** 1, gdy jest zgłoszenie z reguły objętej `-fail`; 0 przy braku zgłoszeń albo gdy
zgłoszenia są tylko informacyjne (sprawdzone: `-fail 'SA*'` przy samych S1002/ST1005 → 0).

**Domyślny zestaw reguł:** wszystkie poza częścią ST (m.in. ST1000, ST1003, ST1016, ST1020–ST1023).
Na próbce `-checks all` dodało `ST1000` (brak komentarza pakietu) i `ST1016` (różne nazwy odbiorcy
metod: „f” i „x”).

## 5. Konfiguracja i wyciszanie

Plik `staticcheck.conf` (TOML) w katalogu modułu lub dowolnym nadrzędnym — ustawienia dziedziczą się
w dół drzewa:
```toml
checks = ["all", "-ST1000", "-SA1019"]
initialisms = ["ID", "URL", "NIP"]
```
Sprawdzone: z tym plikiem przebieg pokazał ST1016, a ukrył ST1000 i SA1019. Inne klucze:
`dot_import_whitelist`, `http_status_code_whitelist`, `initialisms` (dla ST1003).

Wyciszenie w kodzie (zawsze z uzasadnieniem po kodzie reguły):
```go
d.Add(14 * 24 * time.Hour) //lint:ignore SA4017 celowo - przykład
//lint:ignore U1000 zostawiona dla przyszłego eksportu KSeF
func zapomniana() {}
//lint:file-ignore ST1005 komunikaty zgodne z API zewnętrznym
```
Nieużywana dyrektywa jest zgłaszana: `this linter directive didn't match anything; should it be
removed? (staticcheck)` (sprawdzone dla `S1002` na czystej funkcji). Dyrektywa z nieistniejącym
kodem (np. `SA9999`) nie jest zgłaszana — literówka w kodzie reguły cicho nic nie robi.

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026 na module próbnym)

Moduł próbny w `$TMPDIR/proba-sc` (`go mod init danaco.pl/probasc`, `go 1.24` w `go.mod`), pakiet
`faktura` z typem `Faktura{Numer, Kwota, Zaplacona}` i celowymi usterkami.

### Przepis 1. Pierwszy przegląd modułu
```bash
cd "$TMPDIR/proba-sc" && staticcheck ./...
```
```
faktura/faktura.go:18:9: strings.Title has been deprecated since Go 1.18 … Use golang.org/x/text/cases instead.  (SA1019)
faktura/faktura.go:24:5: should omit comparison to bool constant, can be simplified to f.Zaplacona (S1002)
faktura/faktura.go:28:10: error strings should not be capitalized (ST1005)
faktura/faktura.go:28:10: error strings should not end with punctuation or newlines (ST1005)
faktura/faktura.go:44:2: Add doesn't have side effects and its return value is ignored (SA4017)
faktura/faktura.go:50:37: do not pass a nil Context, even if a function permits it; pass context.TODO … (SA1012)
faktura/faktura.go:52:39: infinite recursive call (SA5007)
faktura/faktura.go:54:6: func zapomniana is unused (U1000)
faktura/faktura.go:56:52: Printf format %d reads arg #2, but call has only 1 args (SA5009)
faktura/faktura.go:58:42: should use strings.EqualFold instead (SA6005)
```
0,54 s, kod wyjścia 1. `go vet ./...` na tym samym kodzie zgłosił tylko format `Sprintf`.
Najgroźniejsze: SA4017 (`d.Add` bez przypisania — termin płatności się nie zmienia), SA5007 i SA1012.

### Przepis 2. Zrozumienie reguły
```bash
staticcheck -explain SA4006
# A value assigned to a variable is never read before being overwritten. Forgotten error check or dead code?
# Available since 2017.1 … https://staticcheck.dev/docs/checks#SA4006
staticcheck -list-checks | grep '^SA1'      # przegląd grupy
```

### Przepis 3. Wybrane reguły i próg porażki
```bash
staticcheck -checks 'all,-ST1000' ./...          # wszystko poza komentarzem pakietu
staticcheck -checks 'SA*' ./...                  # tylko błędy logiczne
staticcheck -fail 'SA*' ./...                    # wszystko się wypisze, ale kod 1 tylko za SA
```
Wzorzec „najpierw raportuj, potem egzekwuj”: w istniejącym projekcie zacznij od `-fail 'SA*'`, a styl
(ST) porządkuj stopniowo.

### Przepis 4. Wersja Go ma znaczenie
```bash
staticcheck -go 1.17 ./... | grep -c SA1019      # 0 — strings.Title przestarzałe dopiero od 1.18
staticcheck ./... | grep -c SA1019               # 1 — wersja z go.mod (1.24)
```
Reguły przestarzałego API i sugestie nowych funkcji zależą od docelowej wersji — trzymaj poprawną
dyrektywę `go` w `go.mod`.

### Przepis 5. Testy też są analizowane
```go
func TestSuma(t *testing.T) {
	go func() { t.Fatal("w gorutynie") }()
}
```
```
faktura/faktura_test.go:6:2: the goroutine calls T.Fatal, which must be called in the same goroutine as the test (SA2002)
	faktura/faktura_test.go:7:3: call to T.Fatal
```
`-tests=false` pomija pliki `_test.go` (tu 0 zgłoszeń z testów) — używaj tylko świadomie.

### Przepis 6. Kod za tagami i kilka konfiguracji naraz
```bash
staticcheck ./... | grep -c tylko_prod            # 0 — plik z //go:build prod pominięty
staticcheck -tags prod ./... | grep tylko_prod    # zgłoszenie S1002 w tylko_prod.go
printf 'zwykly: -tags=\nprod: -tags=prod\n' | staticcheck -matrix ./...
# faktura/faktura.go:24:5: … [prod,zwykly] (S1002)
# faktura/tylko_prod.go:5:33: … [prod] (S1002)
printf 'linux: GOOS=linux\nwindows: GOOS=windows\n' | staticcheck -matrix ./...
```
W nawiasach kwadratowych — w których konfiguracjach wystąpiło zgłoszenie. Macierz łączy wyniki
poprawnie także dla U1000 (kod nieużywany tylko w części konfiguracji nie jest zgłaszany).

### Przepis 7. Łączenie przebiegów z różnych maszyn/konfiguracji
```bash
staticcheck -f binary ./... > "$TMPDIR/sc-linux.bin"
GOOS=windows staticcheck -f binary -tags prod ./... > "$TMPDIR/sc-win.bin"
staticcheck -merge "$TMPDIR/sc-linux.bin" "$TMPDIR/sc-win.bin"
```
Przydatne w CI, gdy każda konfiguracja buduje się w osobnym zadaniu.

### Przepis 8. JSON do dalszej obróbki
```bash
staticcheck -f json ./... > "$TMPDIR/sc.json"
jq -r '"\(.location.file):\(.location.line)\t\(.code)\t\(.severity)"' "$TMPDIR/sc.json"
jq -s 'group_by(.code) | map({kod: .[0].code, ile: length})' "$TMPDIR/sc.json"
```
Każda linia to obiekt: `code`, `severity` (`error`), `location{file,line,column}`, `end`, `message`
(ścieżki bezwzględne). Format `stylish` grupuje wyniki według plików — wygodny do czytania.

### Przepis 9. Konfiguracja projektu i wyciszenia
```bash
printf 'checks = ["all", "-ST1000"]\n' > staticcheck.conf
staticcheck ./...
staticcheck -show-ignored ./...     # kontrola, co jest wyciszone dyrektywami //lint:ignore
```
Przegląd wyciszeń raz na jakiś czas: `rg -n 'lint:(file-)?ignore' --type go`.

### Przepis 10. Tylko zmienione pakiety (szybka pętla)
```bash
git diff --name-only HEAD -- '*.go' | xargs -r -n1 dirname | sort -u | sed 's#^#./#' | xargs -r staticcheck
```
Dzięki cache pełny przebieg jest zwykle równie szybki, ale przy dużych repozytoriach ta pętla
ogranicza wynik do tego, co właśnie zmieniasz.

### Przepis 11. Pakiety biblioteki standardowej i zewnętrzne (nauka reguł)
```bash
cd /danaco/programy/kod/go/go/src && staticcheck net/http | head
# 39 zgłoszeń; 2,6 s pierwszy raz, 0,09 s z cache
```
Dobry sposób na zobaczenie reguł na prawdziwym kodzie bez ryzyka dla własnego projektu.

### Przepis 12. To samo przez golangci-lint (gdy projekt go używa)
```bash
golangci-lint run --enable-only staticcheck ./...     # 8 issues: * staticcheck: 8
```
Różnica liczby zgłoszeń względem samodzielnego `staticcheck` (10) wynika z domyślnych wykluczeń i
podziału reguł w golangci-lint — przy porównaniach patrz na kody reguł, nie na liczby.

### Przepis 13. Klasyczne błędy Go, które łapie od razu (drugi moduł próbny)
```go
func (l Licznik) Zwieksz() { l.n++ }                       // odbiorca przez wartość
func Mapa() { var m map[string]int; m["a"] = 1 }            // zapis do mapy nil
f, err := os.Open(nazwa); defer f.Close(); if err != nil {…} // defer przed sprawdzeniem błędu
func Dopisz(x []int) { x = append(x, 1) }                   // wynik append ginie
go func() { wg.Add(1); defer wg.Done() }()                  // Add wewnątrz gorutyny
```
```
p/p.go:10:30: ineffective assignment to field Licznik.n (SA4005)
p/p.go:14:2: assignment to nil map (SA5000)
p/p.go:19:2: should check error returned from os.Open() before deferring f.Close() (SA5001)
p/p.go:27:2: this value of x is never used (SA4006)
p/p.go:34:4: should call wg.Add(1) before starting the goroutine to avoid a race (SA2000)
```
Każdy z tych błędów kompiluje się bez ostrzeżeń, a `go vet` ich nie zgłasza; część (mapa nil,
wyścig `WaitGroup`) wychodzi dopiero w czasie działania.

### Przepis 14. Pojedynczy plik zamiast pakietu
```bash
staticcheck faktura/faktura.go     # działa jak dla pakietu złożonego z podanych plików
```
Uwaga: analiza tylko wskazanych plików nie widzi reszty pakietu (np. U1000 może zgłosić funkcję
używaną w innym pliku). Do decyzji używaj ścieżek pakietów (`./faktura` lub `./...`).

### Przepis 15. Wycofywanie własnego API komentarzem `Deprecated:`
```go
// StaryNumer zwraca numer w starym formacie.
//
// Deprecated: użyj NowyNumer; stary format nie spełnia wymagań KSeF.
func StaryNumer() string { return "F/1" }
```
Wywołanie z **innego** pakietu modułu:
```
q/q.go:5:26: danaco.pl/sc2/p.StaryNumer is deprecated: użyj NowyNumer; stary format nie spełnia wymagań KSeF.  (SA1019)
```
Wywołania wewnątrz tego samego pakietu nie są zgłaszane (sprawdzone). Akapit `Deprecated:` musi być
osobnym akapitem komentarza dokumentującego — to standardowy sposób, by staticcheck i `gopls`
prowadziły innych programistów do nowego API przed usunięciem starego.

## 6a. Reguły warte zapamiętania (opisy z `staticcheck -list-checks`)

| Kod | Co wykrywa |
|---|---|
| SA1000 | niepoprawne wyrażenie regularne |
| SA1006 | `Printf` z dynamicznym pierwszym argumentem i bez dalszych argumentów |
| SA1015 | `time.Tick` w sposób powodujący wyciek (poza testami, poleceniami i pętlami bez końca) |
| SA1026 | serializacja kanałów lub funkcji (JSON/XML) |
| SA1029 | niewłaściwy klucz w `context.WithValue` |
| SA2001 | pusta sekcja krytyczna — zapomniane `defer` przy `Unlock` |
| SA4000 | identyczne wyrażenia po obu stronach operatora |
| SA4004 | pętla kończy się bezwarunkowo po pierwszym obrocie |
| SA4009 | argument funkcji nadpisany przed pierwszym użyciem |
| SA4010 | wynik `append` nigdzie nie jest obserwowany |
| SA4023 | niemożliwe porównanie wartości interfejsu z `nil` |
| SA5008 | niepoprawny tag struktury (np. `json:"nazwa,omitempty"` z literówką) |
| SA6000 | `regexp.Match` w pętli zamiast `regexp.Compile` raz |
| SA9003 | pusta gałąź `if`/`else` |
| S1008, S1011, S1025, S1028, S1039 | uproszczenia: zwrot wyrażenia logicznego, jeden `append`, zbędne `Sprintf`/`Sprint`, `fmt.Errorf` |
| ST1017, ST1019 | warunki „Yoda”, podwójny import tego samego pakietu |

## 7. Integracja z innymi programami serwera

- **`lefthook`** (hak przed commitem) lub **`pre-commit`**: `staticcheck ./...` jako krok haka;
  `bramka` pozostaje osobną bramką testów.
- **`golangci-lint`**: jeśli projekt ma `.golangci.yml`, nie dubluj — włącz tam linter `staticcheck`.
- **`deadcode`**: po U1000 — martwy kod całoprogramowy i eksportowany.
- **`govulncheck`**: podatności; typowy zestaw CI: `go vet`, `staticcheck`, `govulncheck`, `gotestsum`.
- **`jq`**: obróbka `-f json` (przepis 8).
- **`gopls`**: te same analizy w edytorze.

### Hak `lefthook` (sprawdzony)
```yaml
# lefthook.yml w katalogu repozytorium
pre-commit:
  commands:
    staticcheck:
      glob: "*.go"
      run: staticcheck -fail 'SA*' ./...
```
`lefthook run pre-commit` (lefthook 2.1.14) uruchomił staticcheck, bo wśród plików dodanych do
indeksu był plik `.go` (`glob`), wypisał zgłoszenia, podsumował `🥊 staticcheck (0.06 seconds)` i
zakończył się kodem 1 — commit zostałby zatrzymany. Po `lefthook install` hak działa przy każdym
`git commit`.

### Wdrożenie w istniejącym projekcie — kolejność
1. `staticcheck -f json ./... > "$TMPDIR/sc-start.json"` i zliczenie po kodach (przepis 8) — obraz
   sytuacji bez naprawiania.
2. Najpierw SA (błędy): popraw lub wycisz z uzasadnieniem; w haku `-fail 'SA*'`.
3. Potem S1 (uproszczenia) — często mechaniczne, dobre na osobny commit.
4. Na końcu ST — ustal z zespołem w `staticcheck.conf`, które reguły stylu obowiązują.
5. Po każdej zmianie: `gotestsum -- -count=1 ./...` i `bramka` — poprawka stylu nie może zmienić działania.

## 8. Wydajność

- Próbka (1 pakiet): 0,54 s; `net/http` z zależnościami: 2,6 s i 13 s CPU (analiza równoległa),
  powtórnie 0,09 s z cache.
- Cache jest per konto w `$XDG_CACHE_HOME/staticcheck`; nie usuwaj go bez potrzeby.
- `-matrix` z N konfiguracjami kosztuje ~N przebiegów (bez cache wspólnego między konfiguracjami).
- Duże monorepozytoria: analizuj `./...` raz w CI, lokalnie zmienione pakiety (przepis 10).

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `directory prefix . does not contain main module` | uruchomione poza modułem | `cd` do katalogu z `go.mod` |
| `permission denied` w `/danaco/cache/go-mod/…` | brakujący moduł, wspólny cache tylko do odczytu | `GOMODCACHE="$TMPDIR/go-mod"` |
| Zgłoszenia SA1019 „znikają” lub „pojawiają się” | inna wersja Go (`-go`, dyrektywa w `go.mod`) | ustaw właściwą wersję |
| Plik z `//go:build …` nigdy nie analizowany | brak tagu | `-tags` lub `-matrix` |
| `//lint:ignore` nie działa | literówka w kodzie reguły (brak ostrzeżenia) albo zła linia | dyrektywa bezpośrednio nad linią/deklaracją, poprawny kod |
| `this linter directive didn't match anything` | wyciszenie już zbędne | usuń dyrektywę |
| Kod wyjścia 1 blokuje CI za styl | domyślne `-fail all` | `-fail 'SA*'` na okres przejściowy |
| Brak reguł QF | QuickFix istnieje tylko w `gopls` | użyj edytora z gopls |
| Inna liczba zgłoszeń niż w golangci-lint | inne domyślne ustawienia | porównuj po kodach reguł |

## 10. Checklista

- [ ] Uruchamiam w katalogu modułu: `staticcheck ./...`; dyrektywa `go` w `go.mod` jest aktualna.
- [ ] Rozumiem każdą regułę przed poprawką (`-explain`).
- [ ] Wyciszenia `//lint:ignore KOD uzasadnienie`, okresowo przeglądane (`-show-ignored`).
- [ ] Konfiguracja projektu w `staticcheck.conf`, nie w długich flagach w wielu miejscach.
- [ ] Kod z tagami/GOOS sprawdzony przez `-tags` lub `-matrix`.
- [ ] Raporty w `$TMPDIR` lub katalogu CI; cache w `$XDG_CACHE_HOME`.
- [ ] `bramka` uruchomiona osobno (testy), staticcheck w haku lub CI.

## 11. Ścieżka nauki

1. **Start:** przepis 1 na własnym projekcie; porównaj z `go vet`.
2. **Reguły:** przepis 2 — `-explain` dla każdego nowego kodu; przeczytaj grupy SA1 (API), SA4
   (bezużyteczny kod), SA5 (poprawność).
3. **Sterowanie:** przepisy 3 i 9 — `-checks`, `-fail`, `staticcheck.conf`, dyrektywy.
4. **Konfiguracje:** przepisy 4, 6, 7 — wersja Go, tagi, macierz, scalanie.
5. **Automatyzacja:** przepisy 8 i 10, integracja z `lefthook`/CI (sekcja 7).
6. **Zaawansowane:** porównanie z `golangci-lint` (przepis 12), dobór zestawu ST dla zespołu,
   analiza kodu biblioteki standardowej jako materiał do nauki (przepis 11).

## 12. Licencja

Staticcheck — licencja **MIT** (plik `LICENSE` obok binarki; zależności w `LICENSE-THIRD-PARTY`).
Swobodne użycie komercyjne.
