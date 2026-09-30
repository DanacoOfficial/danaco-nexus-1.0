---
name: ast-grep
description: >-
  ast-grep 0.45.3 (i wycofywany alias `sg`) — wyszukiwanie i przepisywanie kodu po drzewie składni
  (tree-sitter), nie po tekście: wzorce wyglądające jak kod z meta-zmiennymi `$X` i `$$$ARGS`,
  28 języków (TypeScript, JavaScript, Python, Go, Rust, Java, Kotlin, PHP, Bash, YAML i inne),
  reguły YAML z komunikatem, wagą i poprawką `fix`, testy reguł ze snapshotami, wynik JSON, SARIF
  i adnotacje GitHub, mapa symboli `outline`. Sięgaj po ten skill przy „refaktoryzacja wzorca
  składniowego”, „zmień wywołanie funkcji w całym repo”, „znajdź wszystkie użycia konstrukcji”,
  „zmiana sygnatury w wielu miejscach”, „zakaż wzorca w kodzie regułą”, „grep, ale bez trafień
  w komentarzach i stringach”, „codemod bez pisania wtyczki”, a także gdy skrypt albo instrukcja
  woła `sg`. Bramka (`bramka --jakosc`) używa ast-grep do wykrywania testów-wydmuszek w JS/TS.
---

# ast-grep 0.45.3 — wyszukiwanie i przepisywanie kodu po strukturze składni

ast-grep parsuje pliki parserami tree-sitter i dopasowuje wzorce, które same są fragmentami kodu
z „dziurami” (meta-zmiennymi). Na serwerze Danaco to jedna binarka z pakietu npm `@ast-grep/cli`,
działa lokalnie, bez sieci i bez zapisu czegokolwiek poza plikami, które każesz mu zmienić.

## 1. Do czego służy i kiedy go używać

- **Wyszukiwanie konstrukcji języka**, a nie napisu: wzorzec `console.log($$$A)` znajduje każde
  wywołanie z dowolnymi argumentami, ale pomija `console.log` w komentarzu i w stringu (sprawdzone
  29.09.2026 na pliku z oboma przypadkami — 3 trafienia, zero fałszywych).
- **Przepisywanie w wielu plikach** (`-r` + `-U`): zmiana API, sygnatury, przestarzałej konstrukcji.
  Najpierw podgląd w postaci diffu, potem zapis.
- **Reguły projektu** (`sgconfig.yml`, katalog `rules/`, `ast-grep scan`): zakazane wzorce z komunikatem
  i wagą, automatyczna poprawka `fix`, testy reguł (`ast-grep test`) — linter pisany deklaratywnie.
- **Dane dla agenta**: `--json=stream` daje po jednym obiekcie na trafienie z plikiem, zakresem
  i wartościami meta-zmiennych; `outline` wypisuje symbole plików bez czytania ich w całości.
- Rejestr wymienia ast-grep jako obowiązkowy dla działu `kod` i pracy równoległej (pole
  `obowiazkowy_dla`): przy pracy na kodzie wzorzec strukturalny ma pierwszeństwo przed regexem.

### Kiedy NIE używać — alternatywy na tym serwerze

| Zadanie | Lepsze narzędzie |
|---|---|
| Szukanie napisu, nazwy pliku, fragmentu komentarza | `rg` (ripgrep 15.2) — szybszy, bez parsowania |
| Zamiana tekstu w plikach (nie kodu) | `sd` (regex Rust) albo `comby` (szablony z nawiasami, dowolny język) |
| Skanowanie bezpieczeństwa z gotowymi zestawami reguł (SQLi, XSS, sekrety) | `semgrep` 1.177, `opengrep` 1.30 |
| Zmiana nazwy z uwzględnieniem zakresu i typów | `gopls` (Go, `rename`), serwery LSP języków |
| Codemod JS/TS wymagający logiki w kodzie (warunki, stan, importy) | `jscodeshift` |
| Formatowanie po przepisaniu | `prettier`, `biome`, `gofmt`/`goimports`, `ruff format` |
| Lint i typy | `eslint`, `ruff`, `golangci-lint`, `tsc` — ast-grep nie zna typów |
| Porównanie dwóch wersji pliku po składni | `difft` (Difftastic) |
| Powielony kod | `jscpd` |

ast-grep widzi wyłącznie składnię: nie odróżni dwóch zmiennych o tej samej nazwie w różnych
zakresach, nie dopisze importu, nie sprawdzi typu. Po każdym przepisaniu uruchom formater,
kompilator lub linter języka (przepisy 3–5).

## 2. Ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `ast-grep` → `/danaco/programy/kod/node/bin/ast-grep` (dowiązanie, bez nakładki i bez zmiennych) |
| Program | `/danaco/programy/kod/node/lib/node_modules/@ast-grep/cli/ast-grep` — ELF x86-64, 52 MB (wszystkie gramatyki w środku) |
| Alias `sg` | `/danaco/programy/kod/node/bin/sg` → osobna mała binarka (439 KB) z tego samego pakietu; wypisuje na stderr `WARNING: sg is deprecated. Use ast-grep instead.` i działa jak `ast-grep` |
| Systemowe `sg` | `/usr/bin/sg` → `newgrp` (zmiana grupy). Katalog `kod/node/bin` stoi w PATH przed `/usr/bin`, więc w sesji z `sciezki.sh` wygrywa ast-grep; w PATH bez programów Danaco `sg` to `newgrp` — w skryptach pisz `ast-grep` |
| Wersja | `ast-grep --version` → `ast-grep 0.45.3` (pakiet `@ast-grep/cli` 0.45.3, licencja MIT) |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`: wpisy `ast-grep` (wywołanie `ast-grep run -p 'wzorzec' -l ts`, `obowiazkowy_dla: kod, praca-rownolegla`) i `sg` (`kiedy_NIE_uzywac`: w skryptach pełna nazwa) |
| Konfiguracja projektu | `sgconfig.yml` w katalogu projektu lub wyżej (szukany w górę od katalogu bieżącego) albo `-c ŚCIEŻKA`; ścieżki `ruleDirs` liczone względem pliku konfiguracji |
| Języki (`-l`) | Bash, C, Cpp, CSharp, Css, Dart, Elixir, Go, Haskell, Hcl, Html, Java, JavaScript, Json, Kotlin, Lua, Markdown, Nix, Php, Python, Ruby, Rust, Scala, Solidity, Swift, Tsx, TypeScript, Yaml; akceptowane też skróty (`ts`, `py`, `js`) i nazwy małymi literami |

## 3. Pliki tymczasowe i pamięć podręczna

- ast-grep nie ma pamięci podręcznej ani pliku stanu. Próba z `HOME` i `XDG_CACHE_HOME` ustawionymi na
  pusty katalog (29.09.2026): po `run` i `scan` katalog nadal pusty. Zapisuje tylko pliki źródłowe
  przy `-U`/`--update-all`, snapshoty testów (`ast-grep test -U`) i szkielety z `ast-grep new`.
- Eksperymenty z regułami i kopie kodu do próbnych przepisań trzymaj w `$TMPDIR`
  (`/danaco/cache/konta/$USER/tmp`, sprzątany po 2 dniach nieużywania), np.
  `mkdir -p "$TMPDIR/sg-proba" && cp -r src "$TMPDIR/sg-proba/"`. Nigdy w `~` (zamknięty do zapisu)
  i nie w repozytorium, jeśli to tylko próba.
- `ast-grep new project -y` wpisuje do `sgconfig.yml` **ścieżki bezwzględne** katalogu, w którym go
  uruchomiono (sprawdzone: `ruleDirs: - /danaco/cache/.../rules`). Szkielet założony w `$TMPDIR`
  i przeniesiony do projektu wskazywałby katalog, który za 2 dni zniknie — zamień na względne
  (`rules`, `rule-tests`, `utils`), przepis 9.
- Wynik do dalszej obróbki (JSON, SARIF) zapisuj w `$TMPDIR` albo w katalogu artefaktów projektu,
  nie obok źródeł.

## 4. Przegląd opcji i podkomend

| Podkomenda | Do czego |
|---|---|
| `run` (domyślna) | jednorazowe wyszukanie (`-p`) i przepisanie (`-r`, `-U`) z wiersza poleceń |
| `scan` | reguły z pliku (`-r reguła.yml`), z tekstu (`--inline-rules`) albo z projektu (`sgconfig.yml`) |
| `test` | testy reguł: przypadki `valid`/`invalid` i snapshoty w `rule-tests/__snapshots__` |
| `new project\|rule\|test\|util` | szkielety plików; `-y` bez pytań, `-l` język |
| `outline` | symbole plików: klasy, funkcje, importy, eksporty, sygnatury |
| `lsp` | serwer języka (stdio) dla edytorów — reguły projektu jako diagnostyka (w edytorze niesprawdzone) |
| `completions` | skrypt uzupełniania powłoki |

Najważniejsze opcje `run` i `scan` (z `--help` wersji 0.45.3):

| Opcja | Działanie |
|---|---|
| `-p, --pattern` | wzorzec; `$X` — jeden węzeł, `$$$X` — zero lub więcej węzłów, `$_` — węzeł bez przechwytywania |
| `-r, --rewrite` | zamiennik (`run`); w regułach pole `fix` |
| `-U, --update-all` | zapisz zmiany bez pytania (bez tej opcji tylko diff) |
| `-i, --interactive` | przegląd zmian po kolei w trybie pełnoekranowym — tylko dla człowieka przy terminalu |
| `-l, --lang` | język wzorca; wymagany przy `--stdin` i `--debug-query` |
| `-k, --kind` | szukaj po typie węzła gramatyki (`class_declaration`, `call_expression`…) |
| `--selector KIND` | z wzorca z kontekstem wybierz węzeł danego typu (przepis 5) |
| `--strictness` | `cst`, `smart` (domyślna), `ast`, `relaxed`, `signature`, `template` — jak ściśle porównywać |
| `--debug-query=ast\|cst\|pattern\|sexp` | drzewo wzorca — nauka nazw węzłów |
| `--json[=pretty\|stream\|compact]` | wynik strukturalny; `stream` — jeden obiekt w linii |
| `--files-with-matches` | tylko nazwy plików z trafieniem |
| `--globs '!**/gen/**'` | włącz/wyklucz ścieżki (można powtarzać) |
| `--no-ignore vcs\|hidden\|dot\|…` | nie respektuj `.gitignore`, plików ukrytych itd. |
| `-A/-B/-C N` | linie kontekstu wokół trafienia |
| `-j, --threads N` | liczba wątków (0 = automatycznie) |
| `--inspect summary` | na stderr: czy znaleziono projekt, ile plików przeskanowano i pominięto |
| `--stdin` | kod z wejścia standardowego |
| `scan -r/--inline-rules/--filter REGEX` | wybór reguł; `--min-severity` |
| `scan --error/--warning/--info/--hint/--off[=ID]` | nadpisanie wagi reguł z linii poleceń |
| `scan --format github\|sarif`, `--report-style rich\|medium\|short` | format raportu |
| `scan --max-results N`, `--include-metadata` | limit trafień, metadane reguły w JSON |

Kody wyjścia (sprawdzone): `run` — 0 są trafienia, 1 brak trafień; `scan` — 0 bez błędów (także gdy są
ostrzeżenia), 1 gdy jest diagnostyka o wadze `error`; 3 — błąd użycia (brak `sgconfig.yml` przy
`scan` bez `-r`, `--stdin` bez `--lang`); `test` — 4 przy nieudanym teście lub niezgodnym snapshocie.

Pola reguły YAML: `id`, `language`, `rule` (reguły atomowe `pattern`, `kind`, `regex`; relacyjne
`inside`, `has`, `precedes`, `follows` z `stopBy` i `field`; złożone `all`, `any`, `not`, `matches`),
`constraints` (warunki na meta-zmienne), `message`, `note`, `severity` (`error`, `warning`, `info`,
`hint`, `off`; bez pola raport pokazuje `help`), `fix`, `utils`, `files`/`ignores`.

## 5. Przepisy krok po kroku

Przepisy sprawdzono 29.09.2026 na ast-grep 0.45.3, na małym projekcie w `$TMPDIR` z plikami
TypeScript (`src/serwis.ts`, `src/api.ts`), Python (`py/rabaty.py`) i Go (`go/main.go`).
Przygotowanie katalogu na próby:

```bash
mkdir -p "$TMPDIR/sg-proba" && cd "$TMPDIR/sg-proba"
cp -r /sciezka/do/projektu/src .        # albo małe pliki napisane ręcznie
```

### Przepis 1. Pierwsze wyszukiwanie wzorca

```bash
ast-grep run -p 'console.log($$$A)' src/
```

Wynik: `src/serwis.ts:9:`, `:11:` i `:22:` — wywołania w metodzie, w `if` i na najwyższym poziomie.
Komentarz `// console.log("...")` i string `"console.log(ukryte)"` w tym samym pliku nie zostały
dopasowane. `$$$A` łapie dowolną liczbę argumentów; wzorzec `console.log($A)` znalazłby tylko
wywołania z dokładnie jednym argumentem. Brak trafień kończy się kodem 1 — w skryptach nie traktuj
go jako awarii.

### Przepis 2. Podgląd przepisania i zapis — pułapka ze średnikiem

```bash
ast-grep run -p 'var $N = $V' -r 'let $N = $V' src/serwis.ts --color never    # tylko diff
ast-grep run -p 'var $N = $V;' -r 'let $N = $V;' -U src/                       # zapis
```

Bez średnika we wzorcu diff pokazał `-var licznik = 0;` → `+let licznik = 0` — **średnik zniknął**,
bo dopasowany węzeł obejmował średnik, a zamiennik go nie zawierał. Ze średnikiem we wzorcu
i zamienniku: `Applied 2 changes` i `let licznik = 0;`. Zawsze oglądaj diff przed `-U`, a po zapisie
uruchom formater (`prettier --check .` na tych plikach: `All matched files use Prettier code style!`).

### Przepis 3. Luźna równość w TypeScript (`==` → `===`)

```bash
ast-grep run -p '$A == $B' -r '$A === $B' src/ --color never | grep '│[-+]'
ast-grep run -p '$A == $B' -r '$A === $B' -U src/
prettier --check src/
```

Wynik podglądu: `if (odp.status == 200)` → `===` w `api.ts` i `if (ktory == 2)` w `serwis.ts`;
po zapisie `Applied 2 changes`. Wzorzec `$A == $B` nie dopasuje `===` ani `!=` — to inne operatory
w drzewie. Wynik to zmiana semantyki (brak konwersji typów), więc po niej uruchom testy.

### Przepis 4. Python: `== None` i `type() ==` z kontrolą przez ruff

```bash
ruff check --select E711,E721 py/ --output-format concise      # przed: 2 błędy
ast-grep run -l py -p '$X == None' -r '$X is None' -U py/
ast-grep run -l py -p 'type($X) == $T' -r 'isinstance($X, $T)' -U py/
ruff check --select E711,E721 py/                               # po: All checks passed!
```

Wynik: `if klient == None:` → `if klient is None:`, `if type(kwota) == int:` → `if isinstance(kwota, int):`;
`python3 -c "import ast; ast.parse(open('py/rabaty.py').read())"` potwierdził poprawną składnię.
ruff sam tych zmian nie wprowadził (`No fixes available`), więc ast-grep uzupełnia go przy masowych
poprawkach. `isinstance` akceptuje też podklasy — to celowa różnica znaczeniowa, sprawdź testy.

### Przepis 5. Go: wywołanie `pakiet.Funkcja(...)` — kontekst i `--selector`

```bash
ast-grep run -l go -p 'fmt.Println($$$A)' .              # 0 trafień, kod 1!
ast-grep run -l go -p 'fmt.Println($$$A)' --debug-query=pattern .
ast-grep run -l go -p 'func f() { fmt.Println($$$A) }' --selector call_expression .
ast-grep run -l go -p 'func f() { fmt.Println($$$A) }' --selector call_expression \
  -r 'log.Println($$$A)' -U .
go build -o /dev/null . ; goimports -w main.go && go build -o /dev/null .
```

W Go sam wzorzec `fmt.Println($$$A)` parsuje się jako **konwersja typu** (`type_conversion_expression`
z `qualified_type`), więc nie trafia w wywołania — `--debug-query=pattern` to pokazuje. Wzorzec
z dwoma argumentami `fmt.Println($A, $B)` parsuje się już jako wywołanie. Pewny sposób: wzorzec
w kontekście funkcji i `--selector call_expression` — znalazł `main.go:20: fmt.Println("wynik", w)`.
Po przepisaniu `go build` zgłosił `"fmt" imported and not used` i `undefined: log`: ast-grep nie
zarządza importami. `goimports -w` usunął `fmt`, dodał `log` i kompilacja przeszła.

### Przepis 6. Reguła YAML z komunikatem, wagą i kodem wyjścia

```yaml
# reguly/open-bez-with.yml
id: open-bez-with
language: Python
severity: warning
message: open() poza blokiem with - plik może zostać otwarty po błędzie
note: Użyj `with open(...) as f:`
rule:
  pattern: open($$$ARGS)
  not:
    inside:
      kind: with_statement
      stopBy: end
```

```bash
ast-grep scan -r reguly/open-bez-with.yml py/                          # warning, kod 0
ast-grep scan -r reguly/open-bez-with.yml --error=open-bez-with py/    # error, kod 1
ast-grep scan -r reguly/open-bez-with.yml py/ --report-style short
```

Wynik: `warning[open-bez-with]` z podkreśleniem `f = open(sciezka, "w")` w linii 12 i notatką. Z wagą
`error` (w pliku albo przez `--error=ID`) raport kończy się `Error: 1 error(s) found in code.` i kodem 1
— tak reguła blokuje CI. Ostrzeżenia nie zmieniają kodu wyjścia. `--report-style short` daje jedną
linię na trafienie (`plik:linia:kolumna: waga[id]: komunikat`).

### Przepis 7. `inside` i `has` — dlaczego reguła nic nie znajduje

```yaml
rule:
  pattern: console.log($$$A)
  inside:
    kind: method_definition
    stopBy: end          # bez tej linii: 0 trafień
```

Bez `stopBy: end` reguła sprawdza tylko bezpośredniego rodzica węzła (tu blok `{ }` albo instrukcję
wyrażeniową, nie metodę) i nie zwróciła nic, mimo że `console.log` stoi w metodzie `start()`. Ze
`stopBy: end` — 2 trafienia (linie 9 i 11). To samo dotyczy `has` (szukanie w głąb potomków): bez
`stopBy: end` sprawdza tylko dzieci. Domyślnie dopisuj `stopBy: end`, chyba że celowo chodzi
o najbliższego rodzica lub dziecko.

### Przepis 8. JSON dla agenta i skryptów

```bash
ast-grep run -p 'console.log($$$A)' src/ --json=stream \
  | jq -r '[.file, .range.start.line+1, .text] | @tsv'
ast-grep run -p '$A == $B' src/ --json=stream \
  | jq -c '{plik:.file, A:.metaVariables.single.A.text, B:.metaVariables.single.B.text}'
ast-grep run -p 'console.log($$$ARGS)' src/ --json=stream | jq -c '[.metaVariables.multi.ARGS[].text]'
```

Każdy obiekt ma pola `file`, `range` (linie i kolumny liczone od 0, offsety bajtowe), `text`, `lines`,
`language`, `charCount`, `metaVariables` (`single`, `multi`, `transformed`). Wynik:
`{"plik":"src/api.ts","A":"odp.status","B":"200"}`. Uwaga: lista `multi` zawiera także przecinki
(`["ktory", ",", "licznik"]`) — odfiltruj je przed liczeniem argumentów. `--json=compact` to jedna
tablica (wygodna dla `jq length`), `stream` pozwala przetwarzać wynik w trakcie.

### Przepis 9. Projekt reguł z testami i snapshotami

```bash
mkdir -p "$TMPDIR/reguly-projektu" && cd "$TMPDIR/reguly-projektu"
ast-grep new project -y
printf 'ruleDirs:\n- rules\ntestConfigs:\n- testDir: rule-tests\nutilDirs:\n- utils\n' > sgconfig.yml
ast-grep new rule bez-console-log -l typescript -y      # szkielet rules/bez-console-log.yml
```

Uzupełnij regułę (`pattern: console.log($$$ARGS)`, `fix: logger.debug($$$ARGS)`, `severity: warning`)
i test `rule-tests/bez-console-log-test.yml`:

```yaml
id: bez-console-log
valid:
  - "logger.debug('x')"
  - "// console.log('w komentarzu')"
  - "const s = 'console.log(1)'"
invalid:
  - "console.log('x')"
  - "console.log(a, b)"
```

```bash
ast-grep test --skip-snapshot-tests    # PASS, kod 0 — sprawdza tylko valid/invalid
ast-grep test                          # FAIL ...WW, kod 4 — brak snapshotów
ast-grep test -U                       # zapisuje rule-tests/__snapshots__/bez-console-log-snapshot.yml
ast-grep test                          # PASS
ast-grep scan                          # reguły projektu na bieżącym drzewie
```

Wynik: przypadek `valid`, który jednak pasuje, daje `[Noisy] Expect bez-console-log to report no issue`
i kod 4; w podsumowaniu litery `N` (noisy), `W` (snapshot niezgodny/brak), `U` (zaktualizowany), `.` (OK).
`scan` w podkatalogu projektu też znalazł `sgconfig.yml` (szuka w górę). Snapshoty zapisują dokładne
zakresy i poprawki — przejrzyj je przed zatwierdzeniem, bo `-U` akceptuje wszystko.

### Przepis 10. Warunki na meta-zmiennych i pułapka z `$$$`

Cel: dosłowne hasła i tokeny w argumentach nazwanych.

```yaml
# źle: constraints filtrują PO dopasowaniu, $$$ nie wraca, by spróbować kolejnego argumentu
rule:
  pattern: $F($$$, $K=$V, $$$)
constraints:
  K: { regex: '(?i)(haslo|token|klucz|secret)' }
  V: { kind: string }
```

Na pliku z `polacz(host="db", haslo="tajne123")` i `wyslij(token="abc", tryb="x")` ta reguła zgłosiła
tylko `wyslij` — w `polacz` wzorzec przypisał `$K=host`, warunek odrzucił trafienie i hasło przeszło
niezauważone. Poprawna wersja celuje w sam węzeł argumentu:

```yaml
id: sekrety-w-kodzie
language: Python
severity: error
message: Klucz przekazany dosłownie - pobierz go z os.environ
rule:
  kind: keyword_argument
  all:
    - has: { field: name, regex: '(?i)^(haslo|token|klucz|secret)' }
    - has: { field: value, kind: string }
```

Wynik: trafienia w liniach 1 i 3, `haslo=os.environ["HASLO"]` (linia 2) pominięte, kod 1. Do skanowania
sekretów w całych repozytoriach służą `semgrep`/`opengrep`; taka reguła to szybka blokada wzorca
specyficznego dla projektu.

### Przepis 11. Nazwy węzłów: `--debug-query` i `--kind`

```bash
ast-grep run -p 'if err != nil { panic(err) }' --lang go --debug-query=ast .
ast-grep run --lang ts --kind class_declaration src/
```

`--debug-query=ast` wypisał drzewo wzorca (`if_statement` → `condition: binary_expression`
→ `consequence: block` → `call_expression`…) i **wykonał też wyszukiwanie** w podanej ścieżce
(znalazł oba bloki `if err != nil { panic(err) }` w `main.go`). Bez `--lang` kończy się błędem
`the following required arguments were not provided: --lang`. Nazwy węzłów z tego drzewa wpisujesz
potem do `kind:`, `inside:`, `has:` i `--selector`.

### Przepis 12. Mapa symboli projektu (`outline`)

```bash
ast-grep outline src/ --color never
ast-grep outline src/serwis.ts --view signatures --items all --color never
ast-grep outline py/rabaty.py --json=compact | jq -r '.[0].items[] | "\(.symbolType) \(.name)"'
```

Wynik: `api.ts → function: pobierz`, `serwis.ts → class: Serwis, function: powitaj`; widok sygnatur
z numerami linii (`2: import { pobierz } from "./api";`, `7: export class Serwis {`,
`17: export function powitaj(imie: string): string {`). JSON zawiera `symbolType`, `name`, `signature`,
`range`, `astKind`, `isExported`. Dla agenta to tani sposób orientacji w dużym pliku przed czytaniem.

### Przepis 13. Kod z potoku (`--stdin`)

```bash
printf 'x = eval(dane)\nprint(eval("2+2"))\n' | ast-grep run -p 'eval($X)' --lang python --stdin
```

Wynik: `STDIN:1:x = eval(dane)` i `STDIN:2:print(eval("2+2"))`. Bez `--lang`:
`Error: Language must be specified for code from StdIn.`, kod 3. Przydatne dla fragmentów kodu
z generatora, diffu albo odpowiedzi modelu — bez zapisywania pliku.

### Przepis 14. Raport do CI: adnotacje GitHub i SARIF

```bash
ast-grep scan -r reguly/open-bez-with.yml py/ --format github
ast-grep scan -c sgconfig.yml --format sarif > "$TMPDIR/ast-grep.sarif"
```

Wynik `--format github`: `::warning file=py/rabaty.py,line=12,endLine=12,title=open-bez-with::open()
poza blokiem with…` — GitHub Actions zamienia takie linie w adnotacje. SARIF z wersji 0.45.3 ma
w polu najwyższego poziomu `version` wartość `0.45.3` (wersja programu), a nie `2.1.0` wymagane przez
specyfikację SARIF, i nie ma pola `$schema`; narzędzie importujące może go odrzucić — w razie
potrzeby popraw przez `jq '.version="2.1.0"'` (poprawka nie była sprawdzana z żadnym importerem).

### Przepis 15. Które pliki są skanowane: `.gitignore`, `--globs`, lista plików

```bash
ast-grep run -p 'console.log($A)' .                          # poza repo git: także build/
ast-grep run -p 'console.log($A)' --no-ignore vcs .          # w repo git: także pliki z .gitignore
ast-grep run -p 'console.log($$$A)' --globs '!**/serwis.ts' src/
ast-grep run -p 'console.log($$$A)' --files-with-matches src/
ast-grep run -p 'x' -l js --inspect summary DUŻY_KATALOG 2>&1 >/dev/null | tail -2
```

Sprawdzone: `.gitignore` z wpisem `build/` działa **tylko w repozytorium git** — w zwykłym katalogu
`build/b.js` został przeszukany, po `git init` już nie, a `--no-ignore vcs` przywrócił go do wyników.
`--globs '!…'` wyklucza ścieżki (tu: 0 trafień, kod 1). `--inspect summary` pisze na stderr
`scannedFileCount=757,skippedFileCount=5` — szybka kontrola, czy skan objął to, co trzeba.

### Przepis 16. Testy-wydmuszki JS/TS tak jak w bramce (`--inline-rules`)

```bash
REG='id: bez-asercji
language: typescript
rule:
  any:
    - pattern: it($N, $$$)
    - pattern: test($N, $$$)
  not:
    has:
      stopBy: end
      any:
        - pattern: expect($$$)
        - pattern: assert($$$)
---
id: tautologia
language: typescript
rule:
  pattern: expect($A).toBe($A)'
ast-grep scan --inline-rules "$REG" --json=stream testy/rabat.test.ts | jq -r '[.ruleId, .range.start.line+1] | @tsv'
```

Wynik na pliku z trzema testami: `bez-asercji 9` (test `dziala` tylko wywołuje funkcję)
i `tautologia 15` (`expect(a).toBe(a)`); poprawny test z `expect(w).toBe(90)` nie został zgłoszony.
Kilka reguł w jednym tekście oddziela `---`. Tak samo `bramka --jakosc` szuka wydmuszek w zmienionych
plikach testów JS/TS (sekcja 6).

## 6. Integracja z innymi programami serwera

- **`bramka`** (`/danaco/programy/bin/bramka`): w trybie `--jakosc` (i `--przed-scaleniem`) dla JS/TS
  moduł `/danaco/programy/kod/bramka/bramka/jezyk_js.py` (funkcja `_wydmuszki`) woła
  `ast-grep scan --inline-rules <reguły> --json=stream <zmienione pliki testów>` z czterema regułami:
  `bez-asercji`, `tautologia`, `pominiecie` (`.skip`, `.todo`, `.only`, `xit`, `xdescribe`)
  i `oczekiwanie-bez-dopasowania`. Zgłasza tylko trafienia w zmienionych liniach; linia z komentarzem
  `bramka: wydmuszka-ok` jest pomijana. Gdy ast-grep nie jest dostępny w PATH, ta część kontroli
  zostaje pominięta. Python (wydmuszki przez własny parser bramki), Go i Rust nie używają ast-grep.
  Własnych reguł ast-grep bramka nie uruchamia, a `.bramka.toml` nie przyjmuje dodatkowych poleceń —
  reguły projektu (`ast-grep scan`) wpinaj obok bramki.
- **`lefthook`** (hak gita) — sprawdzone w repozytorium próbnym z `sgconfig.yml` i regułą `bez-console-log`:

  ```yaml
  # lefthook.yml
  pre-commit:
    commands:
      ast-grep:
        glob: "*.{ts,tsx,py,go}"
        run: ast-grep scan --error {staged_files}
  ```

  `--error` podnosi wszystkie reguły do wagi `error`, więc `lefthook run pre-commit` zakończył się
  `exit status 1` i commit nie powstał. Pierwsza próba padła z `IO error … utils: No such file or
  directory` (`exit status 6`): `sgconfig.yml` wskazywał katalog `utils`, którego nie było — git nie
  przechowuje pustych katalogów, więc zostaw w nich `.gitkeep` albo usuń wpis z konfiguracji.
- **`watchexec`**: `watchexec -e ts,py -- ast-grep scan --report-style short` — reguły po każdym zapisie.
- **Formatery i kompilatory po `-U`**: `prettier --check`/`--write` (przepis 2), `ruff check` i `ruff format`
  (przepis 4), `goimports -w` + `go build` (przepis 5), `tsc --noEmit` dla TypeScript.
- **`rg`** do zawężenia listy plików przed kosztownym skanem: `rg -l 'Println' -t go | xargs ast-grep run …`.
- **`semgrep`/`opengrep`**: gotowe zestawy reguł bezpieczeństwa; ast-grep dla reguł specyficznych dla
  projektu i szybkich codemodów.
- **`difft`**: przegląd zmian po masowym przepisaniu (`GIT_EXTERNAL_DIFF=difft git diff`) — pokazuje
  zmianę składniową zamiast szumu formatowania.
- **`jq`** do obróbki `--json`, **CI GitHub** — `--format github` (przepis 14).

## 7. Wydajność

| Pomiar (29.09.2026, serwer obciążony innymi zadaniami) | Wynik |
|---|---|
| mały projekt (4 pliki), `run` albo `scan` | 0,01–0,04 s |
| `wrangler` z `node_modules` Node: 757 plików JS (≈15 MB w samym `wrangler-dist`), `-j 2` | 1,5 s, 364 MB RAM, 37 trafień |
| to samo, `-j 8` | 0,8 s, 495 MB RAM |
| `test` z jedną regułą i snapshotami | 0,01 s |

- Czas rośnie z objętością kodu i liczbą reguł, a pamięć z wielkością pojedynczych plików
  (pakiety z wielomegabajtowymi plikami JS podnoszą RSS do setek MB).
- Na współdzielonym serwerze ustaw `-j 2`–`-j 4`; domyślne `-j 0` bierze wszystkie rdzenie.
- Zawężaj ścieżki (`src/` zamiast `.`), `--globs '!**/node_modules/**'` poza repozytorium git (tam
  `.gitignore` nie działa) i `--files-with-matches`, gdy potrzebujesz tylko listy plików.
- `--max-results N` w `scan` przerywa skan po N trafieniach — dobre do szybkiego „czy w ogóle występuje”.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Reguła z `inside`/`has` nic nie znajduje | bez `stopBy: end` sprawdzany jest tylko bezpośredni rodzic/dziecko | dopisz `stopBy: end` (przepis 7) |
| Po `-r` zniknął średnik | średnik należał do dopasowanego węzła | dodaj `;` do wzorca i zamiennika (przepis 2) |
| Wzorzec `pakiet.Funkcja($$$A)` w Go nie trafia (kod 1) | parsuje się jako konwersja typu | kontekst `func f() { … }` + `--selector call_expression` (przepis 5) |
| `go build`: `imported and not used` / `undefined` po przepisaniu | ast-grep nie zmienia importów | `goimports -w`; w innych językach formater/linter z naprawą importów |
| Reguła z `constraints` pomija część przypadków | warunki filtrują po dopasowaniu, `$$$` nie próbuje innych argumentów | celuj w węzeł (`kind: keyword_argument` + `has`) (przepis 10) |
| `Error: No ast-grep project configuration is found.`, kod 3 | `scan` bez `-r`/`--inline-rules` poza projektem | `-c ścieżka/sgconfig.yml` albo `ast-grep new project` |
| `Language must be specified for code from StdIn.`, kod 3 | `--stdin` bez `--lang` | dodaj `--lang python` itd. |
| `--debug-query` kończy się błędem o `--lang` | tryb diagnostyczny wymaga jawnego języka | dodaj `--lang` |
| `ast-grep test`: `FAIL … WW`, kod 4 | brak lub nieaktualne snapshoty | przejrzyj zmianę, `ast-grep test -U` |
| `[Noisy] Expect … to report no issue` | przypadek `valid` pasuje do reguły | zawęź regułę albo popraw przypadek testowy |
| Pliki z `.gitignore` pojawiają się w wynikach | katalog nie jest repozytorium git | `--globs '!build/**'` albo pracuj w repo |
| `sg: WARNING … deprecated` w logach | użyto aliasu `sg` | pisz `ast-grep`; ostrzeżenie idzie na stderr, JSON na stdout pozostaje poprawny |
| `sg` wypisuje `Składnia: sg <grupa>` | PATH bez katalogów Danaco, działa `/usr/bin/sg` (`newgrp`) | wczytaj `sciezki.sh` albo pisz `ast-grep` |
| Skrypt zawiesza się albo drukuje sekwencje sterujące | `-i` (tryb interaktywny) bez terminala | w automatyzacji tylko podgląd + `-U` |
| Import SARIF odrzucony | pole `version` = `0.45.3` | popraw `jq '.version="2.1.0"'` (przepis 14) |
| `sgconfig.yml` wskazuje nieistniejący katalog | `new project -y` zapisał ścieżki bezwzględne | zamień na względne (przepis 9) |
| `IO error for operation on …/utils: No such file or directory`, kod 6 | katalog z `ruleDirs`/`utilDirs` nie istnieje (np. pusty katalog nie trafił do gita) | utwórz katalog z `.gitkeep` albo usuń wpis z `sgconfig.yml` |

## 9. Checklista

- [ ] Wzorzec sprawdzony najpierw bez `-r`: liczba trafień zgodna z oczekiwaną (`--json=compact | jq length`).
- [ ] Dla nietypowej składni obejrzane drzewo `--debug-query --lang …`; w Go wywołania przez kontekst i `--selector`.
- [ ] `inside`/`has` mają `stopBy: end`, chyba że celowo chodzi o najbliższy węzeł.
- [ ] Przepisanie: diff przejrzany, dopiero potem `-U`; średniki i przecinki objęte wzorcem.
- [ ] Po `-U`: formater, kompilator/linter (`goimports`, `ruff`, `prettier`, `tsc`) i testy.
- [ ] Reguły projektu mają testy `valid`/`invalid` i snapshoty; `ast-grep test` przechodzi.
- [ ] `sgconfig.yml` ma ścieżki względne; reguły blokujące mają `severity: error`.
- [ ] Zakres skanu sprawdzony (`--inspect summary`), poza gitem wykluczone `node_modules`/`build`.
- [ ] W skryptach `ast-grep`, nie `sg`; bez `-i`; kod 1 z `run` obsłużony jako „brak trafień”.
- [ ] Próby i kopie kodu w `$TMPDIR`, nie w `~` ani w repozytorium.

## 10. Ścieżka nauki

1. **Wzorce i meta-zmienne.** Przepis 1: znajdź `console.log($A)` i `console.log($$$A)` i porównaj
   liczbę trafień; dodaj komentarz i string z tym samym tekstem i upewnij się, że nie są zgłaszane.
2. **Bezpieczne przepisanie.** Przepisy 2–4: jedna zmiana w TypeScript i jedna w Pythonie, zawsze
   diff → `-U` → formater/linter. Ćwiczenie: znajdź sposób, by `var` → `let` zachowało średniki.
3. **Drzewo składni.** Przepisy 5 i 11: dla trzech wzorców (`if` w Go, wywołanie metody w TS, dekorator
   w Pythonie) obejrzyj `--debug-query=ast` i zapisz nazwy węzłów; napraw wzorzec Go przez `--selector`.
4. **Reguły relacyjne.** Przepisy 6, 7 i 10: reguła `open` poza `with`, reguła `console.log` tylko
   w metodach, reguła na argumenty nazwane. Sprawdź każdą z i bez `stopBy: end`.
5. **Projekt reguł.** Przepis 9: `sgconfig.yml`, trzy reguły z testami i snapshotami, jedna z `fix`;
   `ast-grep scan --format github` jako krok CI i hak `lefthook`.
6. **Automatyzacja dla agenta.** Przepisy 8, 12, 13 i 16: `outline` do orientacji, `--json=stream`
   + `jq` do raportów, `--stdin` dla fragmentów, `--inline-rules` do reguł jednorazowych; porównaj
   swoje reguły wydmuszek z regułami bramki (`grep -n '_REGULY' -A45 /danaco/programy/kod/bramka/bramka/jezyk_js.py`).
7. **Poziom zaawansowany.** `utils` (reguły wielokrotnego użytku), `transform` i `rewriters` w `fix`,
   `--strictness` (sprawdzone: na `licz(1, /* komentarz */ 2)` wzorzec `licz(1, 2)` trafia przy
   `smart` i `relaxed`, nie trafia przy `cst` i `ast`), serwer `ast-grep lsp` w edytorze.

## 11. Licencja

ast-grep — licencja MIT (`package.json` pakietu `@ast-grep/cli` 0.45.3); użycie komercyjne dozwolone.

## Polecenie comby

`comby` (`/danaco/programy/bin/comby`) wyszukuje i zamienia kod strukturalnie, dla dowolnego języka: szablon z dziurami `:[nazwa]` rozumie nawiasy, cudzysłowy i komentarze, więc zmienia wywołania z zagnieżdżonymi argumentami tam, gdzie wyrażenie regularne zawodzi. Do wzorców opartych o drzewo składni konkretnego języka służy `ast-grep`; comby wygrywa przy językach bez gramatyki i przy szybkich, jednorazowych przepisaniach.

```
comby 'oblicz(:[a], :[b])' 'oblicz(:[b], :[a])' .py -d src -diff
```

| Opcja | Znaczenie |
|---|---|
| `-d KATALOG` | katalog do przeszukania (domyślnie bieżący) |
| `.py`, `.ts` (przyrostek po szablonach) | pliki o tym rozszerzeniu |
| `-diff` | podgląd zmian jako diff, bez zapisu |
| `-in-place` | zapis zmian do plików |
| `-stdin` `-stdout` | praca na standardowym wejściu i wyjściu (przy stdin potrzebny `-matcher .generic` lub przyrostek) |
| `-matcher .generic` | język ogólny, gdy nie ma wsparcia dla rozszerzenia |

Próba: `echo 'f(1, 2)' | comby 'f(:[a], :[b])' 'f(:[b], :[a])' -stdin -stdout -matcher .generic` zwraca `f(2, 1)`. Zawsze najpierw `-diff`, potem `-in-place`, a przed zapisem – czyste drzewo git.
