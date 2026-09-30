---
name: radon
description: >-
  radon 6.0.1 — metryki kodu Pythona: złożoność cyklomatyczna funkcji i klas z rangami A–F (cc),
  indeks utrzymywalności plików A–C (mi), metryki surowe LOC/SLOC/komentarze (raw) i Halsteada (hal);
  wynik tekstowy, JSON, Markdown, XML, Code Climate. Użyj, gdy trzeba znaleźć najbardziej złożone
  funkcje do refaktoryzacji, porównać złożoność przed i po zmianie, ustalić próg w bramce jakości
  albo opisać stan kodu w audycie. radon nie kończy się błędem przy przekroczeniu progu — do bramki
  jq na JSON, ruff C901 lub lizard. Wiele języków naraz — lizard; linie kodu repozytorium — tokei, scc.
---

# radon — metryki złożoności kodu Pythona

## 1. Do czego służy i kiedy sięgać

radon analizuje pliki `.py` (i opcjonalnie notatniki `.ipynb`) bez uruchamiania kodu i liczy:
- **cc** — złożoność cyklomatyczną (McCabe) każdej funkcji, metody i klasy, z rangą:
  **A** 1–5, **B** 6–10, **C** 11–20, **D** 21–30, **E** 31–40, **F** 41+ (w wynikach z serwera:
  `D (29)`, `E (34)`, `F (48)`, `F (57)`);
- **mi** — indeks utrzymywalności pliku (0–100) z rangą **A** > 19, **B** 10–19, **C** < 10
  (sprawdzone: `jezyk_python.py - C (8.26)`, `jezyk_go.py - B (17.94)`, `glowny.py - A (26.98)`);
- **raw** — LOC, LLOC, SLOC, komentarze, docstringi, puste linie, odsetki komentarzy;
- **hal** — metryki Halsteada (słownik, długość, objętość, trudność, wysiłek, szacowane błędy).

Kiedy sięgać:
- „które funkcje najpierw przepisać?” — ranking cc od najgorszych (przepis 2);
- przegląd kodu i audyt jakości: średnia złożoność, pliki o niskim MI;
- porównanie przed/po refaktoryzacji (przepis 9);
- próg złożoności w CI (przepis 7).

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Porównanie na module `bramka` (2 717 linii Pythona) | Kiedy wybrać |
|---|---|---|
| `radon cc` | liczy także operatory `and`/`or` i warunki w wyrażeniach listowych: `analizuj` **57**, `JS.uruchom` **40**; 0,06 s | pełny obraz złożoności, rangi, MI, Halstead |
| `ruff` (reguła C901, mccabe) | liczy tylko rozgałęzienia sterowania: `analizuj` **29**, `JS.uruchom` **16**; przy progu 30 „All checks passed!” | bramka w linterze, który i tak działa (bramka uruchamia ruff) |
| `lizard` 1.24.0 | wiele języków; CCN jak radon (`analizuj` 57 CCN), plus NLOC, liczba parametrów, tokeny; `-C 30` → kod 1 | repozytoria wielojęzyczne, prosta bramka z kodem wyjścia |
| `tokei`, `scc` | liczą linie kodu/komentarzy według języka (scc dodaje złożoność i COCOMO) | rozmiar i skład repozytorium, nie funkcje |
| `pyinstrument`, `austin` | profilowanie czasu wykonania | gdy problemem jest wydajność, nie struktura |

Uwaga: liczby z różnych narzędzi **nie są porównywalne** — próg „15” w ruff to coś innego niż „15”
w radon. Wybierz jedno narzędzie do bramki i trzymaj się jego skali.

### Współpraca z `bramka`

`bramka` uruchamia `ruff check` na zmienionych plikach Pythona (klucz `[python] lint`), ale nie włącza
reguły C901 sama — to zależy od konfiguracji ruff projektu (`[tool.ruff.lint] select = ["C901"]`,
`[tool.ruff.lint.mccabe] max-complexity = N`). radon działa obok: w audycie, w raporcie przeglądu,
jako dodatkowy krok CI (przepis 7). `bramka --jakosc` mierzy pokrycie i mutacje zmienionych linii —
wysoka złożoność często tłumaczy, dlaczego trudno tam o 100% pokrycia.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `radon` → nakładka `/danaco/programy/bin/radon` (`exec …/python-analiza-kodu/srodowisko/bin/radon "$@"`) |
| Środowisko | `/danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko` (Python 3.13.15; także `pip-audit`, `codespell`, `yamllint`, `pre-commit`, `pyinstrument`, `austin`, `locust`) |
| Wersja | `6.0.1` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "radon"`, wywołanie `radon cc -s -n C src/` |
| Konfiguracja | sekcja `[radon]` w `radon.cfg` (sprawdzone: `cc_min = D`, `show_complexity = True` działają bez flag), także `setup.cfg`/`tox.ini` |

## 3. Pliki tymczasowe i cache

radon nie ma cache i niczego nie zapisuje poza plikiem z `-O`. Raporty i pliki porównań zapisuj do
`$TMPDIR` = `/danaco/cache/konta/$USER/tmp` albo do katalogu raportów CI, nie do repozytorium i nie do `~`.
Analiza nie importuje kodu — bezpieczna także dla cudzych, nieznanych projektów.

## 4. Pełny przegląd poleceń i opcji

### `radon cc` — złożoność cyklomatyczna
| Opcja | Znaczenie |
|---|---|
| `-n, --min R` / `-x, --max R` | pokaż tylko rangi od R / do R (domyślnie A–F) |
| `-s, --show-complexity` | pokaż liczbę obok rangi (`E (34)`) |
| `-a, --average` | średnia z **wyświetlonych** bloków |
| `--total-average` | średnia ze **wszystkich** bloków, niezależnie od `-n`/`-x` |
| `-o, --order SCORE\|LINES\|ALPHA` | kolejność bloków w pliku |
| `-e, --exclude GLOB` | pomija pliki pasujące do wzorców (w cudzysłowie, po przecinku) |
| `-i, --ignore GLOB` | nie wchodzi do katalogów o pasujących nazwach (domyślnie pomija ukryte) |
| `--no-assert` | nie liczy instrukcji `assert` |
| `--show-closures` | pokazuje funkcje zagnieżdżone i klasy wewnętrzne |
| `-j, --json`, `--md`, `--xml` (CCM), `--codeclimate` | formaty |
| `-O, --output-file PLIK` | zapis do pliku |
| `--include-ipynb`, `--ipynb-cells` | notatniki Jupyter (całe / komórki) |

Litery bloków: `F` funkcja, `M` metoda, `C` klasa (ranga klasy = średnia jej metod).

### `radon mi` — indeks utrzymywalności
`-n/-x` (rangi A–C), `-s` (wartość liczbowa), `-m/--multi` (napisy wielowierszowe nie liczą się jako
komentarze), `--sort`, `-j`, `-e`, `-i`, `-O`, `--include-ipynb`, `--ipynb-cells`.

### `radon raw` — metryki surowe
`-s/--summary` (podsumowanie całości; w JSON pomijane), `-j`, `-e`, `-i`, `-O`, notatniki.
Pola: `LOC` (wszystkie linie), `LLOC` (logiczne), `SLOC` (źródłowe), `Comments`, `Single comments`,
`Multi` (docstringi/napisy wielowierszowe), `Blank`, odsetki `C % L`, `C % S`, `C + M % L`.

### `radon hal` — Halstead
`-f/--functions` (osobno dla funkcji najwyższego poziomu), `-j`, `-e`, `-i`, `-O`, notatniki.
Pola: `h1`, `h2` (unikalne operatory/operandy), `N1`, `N2` (wystąpienia), `vocabulary`, `length`,
`calculated_length`, `volume`, `difficulty`, `effort`, `time`, `bugs`.

**Kod wyjścia:** zawsze 0 przy udanej analizie (sprawdzone: `radon cc -n F` na kodzie z blokami F → 0).
radon **raportuje**, nie egzekwuje. Błąd składni w pliku nie przerywa analizy reszty — sprawdzone:
`zly.py` dostaje wpis `ERROR: invalid syntax (<unknown>, line 1)`, a kolejne pliki są analizowane dalej
(kod wyjścia nadal 0). W skryptach szukaj więc także słowa `ERROR` w wyniku, a liczba bloków w
podsumowaniu (`146 blocks … analyzed`) służy za kontrolę kompletności.

## 5. Jak radon liczy złożoność (sprawdzone na pliku próbnym)

| Konstrukcja | Wynik | Wyjaśnienie |
|---|---|---|
| `def prosta(x): return x + 1` | A (1) | baza = 1 |
| jedno `if` | A (2) | +1 za rozgałęzienie |
| `if a and b or c:` | A (4) | +1 `if`, +2 za operatory logiczne |
| `for` z `if` w środku + `while` | A (4) | każda pętla i warunek +1 |
| `try` z dwoma `except` | A (3) | +1 za każdy `except` |
| `[x for x in xs if x if x > 2]` | A (4) | +1 wyrażenie listowe, +1 za każdy `if` w nim |
| `assert x > 0` | A (2), z `--no-assert` A (1) | `assert` to ukryte rozgałęzienie |
| `return n * 1.23 if n else 0` (metoda) | A (2) | wyrażenie warunkowe +1 |
| klasa z jedną taką metodą | A (3) | ranga klasy wynika z jej metod |

Dlatego funkcje z długimi warunkami logicznymi dostają w radon dużo wyższą liczbę niż w mccabe/ruff.

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

### Przepis 1. Pierwsze spojrzenie na projekt
```bash
B=/danaco/programy/kod/bramka/bramka
radon cc -a -s "$B" | tail -2
# 146 blocks (classes, functions, methods) analyzed.
# Average complexity: B (7.739726027397261)
radon mi -s "$B"
# …/jezyk_python.py - C (8.26)   …/jezyk_go.py - B (17.94)   …/glowny.py - A (26.98) …
radon raw -s "$B" | tail -12
# ** Total **  LOC: 2717  LLOC: 2208  SLOC: 2340  Comments: 81  Blank: 298  (C % L): 3%
```
Trzy liczby do raportu: średnia złożoność (B), pliki z rangą MI C, odsetek komentarzy (3%).

### Przepis 2. Lista funkcji do refaktoryzacji
```bash
radon cc -s -n C "$B"
# …/jezyk_python.py
#     M 76:4 Python.uruchom - F (48)
#     M 215:4 Python._jakosc - D (22)
# …/py_wydmuszki.py
#     F 164:0 analizuj - F (57)
# …/jezyk_js.py
#     M 94:4 JS.uruchom - E (40)
```
0,06 s dla 2 717 linii. `-n C` ukrywa proste bloki (A, B); do rozmowy o priorytetach wystarcza
`-n D` albo `-n E`.

### Przepis 3. Ranking najgorszych w całym projekcie (JSON + jq)
```bash
radon cc -j "$B" | jq -r 'to_entries[] | .key as $f | .value[] | select(.complexity > 30)
  | "\($f | split("/") | last):\(.lineno) \(.name) \(.complexity) \(.rank)"'
# jezyk_go.py:50 uruchom 34 E
# jezyk_js.py:94 uruchom 40 E
# jezyk_python.py:76 uruchom 48 F
# py_zaleznosci.py:166 _importy_pliku 31 E
# py_wydmuszki.py:164 analizuj 57 F
```
Struktura JSON (sprawdzona): `{plik: [ {type, rank, complexity, name, lineno, endline, col_offset, classname, closures} ]}`; dla klas dodatkowo `methods`.

### Przepis 4. Wynik do przeglądu (Markdown) i do systemów
```bash
radon cc --md -n C "$B" > "$TMPDIR/zlozonosc.md"
# | Filename | Name | Type | Start:End Line | Complexity | Classification |
radon cc --codeclimate -n D "$B"/jezyk_go.py
# {"type": "issue", "check_name": "Complexity", "description": "Cyclomatic complexity is too high in method uruchom. (34)", …}
radon cc --xml "$B" > "$TMPDIR/ccm.xml"        # format CCM: <ccm><metric><complexity>…</complexity><unit>…</unit>…
radon mi -j "$B"                                # {"…/glowny.py": {"mi": 26.98…, "rank": "A"}, …}
```
Format Code Climate zgłasza tylko bloki z rangą powyżej A (dla pliku z samymi A — pusty wynik).

### Przepis 5. Wykluczenia (testy, migracje, kod generowany)
```bash
radon cc -s -n C -i 'tests,migrations,.venv' -e '*_pb2.py,*/generated/*' src/
```
`-i` działa na nazwach katalogów (radon do nich nie wchodzi), `-e` na ścieżkach plików. Kod
generowany i migracje zawyżają średnie, a nikt ich nie refaktoryzuje ręcznie.

### Przepis 6. Średnia uczciwa i średnia „z tego, co widać”
```bash
radon cc -s -n C -a "$B" | tail -1           # średnia tylko z bloków C–F (zawyżona)
radon cc -s -n C --total-average "$B" | tail -1   # Average complexity: B (7.739…) — ze wszystkich 146 bloków
```

### Przepis 7. Bramka CI z progiem (radon sam nie zwraca błędu)
```bash
radon cc -j src/ | jq -e '[.[][] | select(.complexity > 30)] | length == 0' > /dev/null \
  || { echo "Funkcje o złożoności > 30:"; radon cc -s -n E src/; exit 1; }
```
Sprawdzone na `bramka`: warunek fałszywy → kod 1. Alternatywy z własnym kodem wyjścia:
`lizard -C 30 src/` (kod 1 przy przekroczeniu) albo ruff z `select = ["C901"]` i
`max-complexity` (kod 1; inna skala liczenia — sekcja 1).

### Przepis 8. Dopuszczalny stan i próg na nowe funkcje
Na istniejącym projekcie zamiast jednego progu dla wszystkiego: zapisz bazę i blokuj tylko pogorszenia.
```bash
radon cc -j src/ | jq -r '.[][] | "\(.name)\t\(.complexity)"' | sort > "$TMPDIR/cc-baza.tsv"
# … po zmianach:
radon cc -j src/ | jq -r '.[][] | "\(.name)\t\(.complexity)"' | sort > "$TMPDIR/cc-teraz.tsv"
join -t $'\t' "$TMPDIR/cc-baza.tsv" "$TMPDIR/cc-teraz.tsv" | awk -F'\t' '$3 > $2 {print "wzrost:", $1, $2, "→", $3}'
```

### Przepis 9. Porównanie przed i po refaktoryzacji
```bash
git stash -q && radon cc -s --total-average src/ | tail -1 && git stash pop -q
radon cc -s --total-average src/ | tail -1
radon mi -s src/modul.py
```
Albo porównaj dwie rewizje: `git worktree add "$TMPDIR/stara" HEAD~5` i uruchom radon w obu katalogach.

### Przepis 10. Funkcje zagnieżdżone i asercje
```bash
radon cc -s zag.py                   # F 1:0 zewnetrzna - A (3)
radon cc -s --show-closures zag.py   # + F 2:4 zewnetrzna.filtr - A (3)
radon cc -s --no-assert tests/       # testy bez kar za assert (z_assert: A (2) → A (1))
```
Sprawdzone: złożoność funkcji wewnętrznej (`filtr` z warunkiem `x > 0 and x < 10`) **nie jest
doliczana** do funkcji zewnętrznej — bez `--show-closures` jej nie zobaczysz, więc funkcja „A (3)”
może ukrywać skomplikowaną logikę w środku. Klasa zdefiniowana wewnątrz funkcji nie pojawiła się w
wyniku nawet z tą flagą.

### Przepis 11. Halstead dla pojedynczych funkcji
```bash
radon hal -f probka.py | head -8
# probka.py:
#     prosta:
#         h1: 1  h2: 2  N1: 1  N2: 2  vocabulary: 3  length: 3 …
radon hal probka.py | grep -E 'volume|difficulty|bugs'
#     volume: 107.03  difficulty: 3.0  bugs: 0.036
```
Metryki Halsteada przydają się do porównań w obrębie jednego projektu (np. który moduł ma największą
„objętość”); jako wartości bezwzględne są mało intuicyjne.

### Przepis 12. Duży kod — biblioteka standardowa Pythona jako test
```bash
L=/danaco/programy/kod/python/uv/wersje/cpython-3.13-linux-x86_64-gnu/lib/python3.13     # 1 037 plików .py
radon cc -s -n E -i 'test,tests,idlelib' "$L" | grep -c -E ' - [EF] \('                 # 61 bloków E/F, 3,3 s
radon cc -s -n F -i 'test,tests,idlelib' "$L" | grep -E ' - F \(' | sort -t'(' -k2 -rn | head -3
#     F 511:0 _parse - F (123)
#     F 516:0 _strptime - F (76)
#     M 133:4 shlex.read_token - F (72)
radon mi -n C -i 'test,tests' "$L" | wc -l                                              # 57 plików, ale 1 min 54 s!
```
`cc` jest szybkie (sekundy na tysiąc plików), **`mi` jest wolne** (liczy Halsteada dla całych plików) —
w CI ograniczaj `mi` do zmienionych plików.

### Przepis 13. Tylko zmienione pliki
```bash
git diff --name-only --diff-filter=AM origin/main -- '*.py' | xargs -r radon cc -s -n C
git diff --name-only --diff-filter=AM origin/main -- '*.py' | xargs -r radon mi -s
```

### Przepis 14. Konfiguracja projektu zamiast długich flag
```ini
# radon.cfg w katalogu projektu
[radon]
cc_min = D
show_complexity = True
exclude = tests/*,migrations/*
```
```bash
radon cc .
# jezyk_go.py
#     M 50:4 Go.uruchom - E (34)        ← tylko rangi od D, z liczbą — bez żadnej flagi
```
Klucze odpowiadają długim nazwom opcji (`cc_min` = `--min` dla `cc`, `show_complexity` = `-s`).
Konfiguracja w repozytorium sprawia, że każdy (i CI) widzi ten sam raport.

### Przepis 15. Refaktoryzacja z pomiarem — przykład z VAT
Funkcja `stawka_vat(kategoria, kraj, firma)` z drabinką `if/elif` (stawki 5/8/23% w Polsce, odwrotne
obciążenie dla firm z DE/FR) → wersja ze słownikiem stawek i wczesnymi powrotami:
```bash
radon cc -s przed.py po.py
# przed.py   F 1:0 stawka_vat - C (11)
# po.py      F 4:0 stawka_vat - A (4)
```
Zgodność sprawdzona na wszystkich 40 kombinacjach wejść (5 kategorii × 4 kraje × 2 typy klienta) prostą
pętlą porównującą wyniki obu wersji. Wzorzec: **najpierw test równoważności, potem zmiana, potem
pomiar**. Najczęstsze techniki obniżania złożoności: słownik zamiast łańcucha `elif`, wczesny `return`
zamiast zagnieżdżeń, wydzielenie warunku do funkcji o nazwie opisującej regułę biznesową,
zastąpienie powtórzonych warunków (`kraj in ("DE", "FR") and firma` / `and not firma`) jednym
rozgałęzieniem.

### Przepis 16. Notatniki Jupyter (środowisko radon nie ma `nbformat`)
```bash
radon cc -s --include-ipynb analiza.ipynb          # (nic) — brak pakietu nbformat, bez komunikatu
jupyter nbconvert --to script --output-dir "$TMPDIR/nb" analiza.ipynb
# [NbConvertApp] Writing 67 bytes to …/nb/analiza.txt    ← notatnik bez metadanych języka → .txt
jupyter nbconvert --to script --output-dir "$TMPDIR/nb" analiza2.ipynb
# [NbConvertApp] Writing 67 bytes to …/nb/analiza2.py    ← z language_info.name = python → .py
radon cc -s "$TMPDIR/nb/analiza2.py"                     # F 1:0 f - A (4)
```
`jupyter` jest na serwerze (`/danaco/programy/bin/jupyter`). Notatniki bez metadanych `language_info`
(np. generowane skryptami) eksportują się do `.txt`, którego radon nie analizuje — sprawdź
rozszerzenie wyniku.

## 6a. Jak opisać wynik w audycie (wzór na danych `bramka`)

| Obserwacja | Liczba z radon | Znaczenie dla zespołu |
|---|---|---|
| Średnia złożoność | B (7,74) ze 146 bloków | typowy, zdrowy poziom dla narzędzia CLI |
| Bloki E/F | 5 (`analizuj` 57, `Python.uruchom` 48, `JS.uruchom` 40, `Go.uruchom` 34, `_importy_pliku` 31) | skupienie złożoności w metodach „uruchom” — kandydaci do rozbicia na kroki |
| Pliki MI rangi C | 1 (`jezyk_python.py`, 8,26) | plik najtrudniejszy w utrzymaniu; zmiany wymagają testów |
| Komentarze | 3% linii | niski udział — przy złożonych funkcjach warto dopisać opisy reguł |

Zasady: podawaj narzędzie i skalę („radon cc, ranga E = 31–40”), pokaż 3–5 najgorszych miejsc z
plikiem i linią, zestaw złożoność z pokryciem testami (`bramka --jakosc`) — złożona funkcja bez testów
to ryzyko, złożona i dobrze przetestowana — dług do spłaty w planie, nie alarm.

## 7. Integracja z innymi programami serwera

- **`ruff`** (0.16.7) — C901 w linterze uruchamianym przez `bramka`; radon do raportów i rankingów.
- **`lizard`** — wielojęzyczna złożoność z kodem wyjścia (`-C`, `-w` ostrzeżenia w formacie kompilatora).
- **`jq`** — progi i rankingi z JSON (przepisy 3, 7, 8).
- **`gotestsum`**/**`pytest`** + **`bramka --jakosc`** — złożone funkcje najczęściej mają luki w
  testach; radon wskazuje, gdzie dopisać testy przed refaktoryzacją.
- **`tokei`**, **`scc`** — kontekst rozmiaru repozytorium w raporcie z audytu.
- **`pyinstrument`** — gdy złożona funkcja jest też wolna, profil pokaże, czy warto ją ruszać najpierw.

## 8. Wydajność

- `cc`: 2 717 linii w 0,06 s; 1 037 plików biblioteki standardowej w 2,2–3,3 s.
- `mi`: te same 1 037 plików — 1 min 54 s. Dla dużych projektów licz `mi` tylko dla zmienionych plików.
- `raw` i `hal` — pośrodku; `hal -f` dla wielu plików potrafi dać bardzo długi wynik (filtruj `grep`).
- `-i` z katalogami zależności (`.venv`, `node_modules`, `site-packages`) oszczędza najwięcej czasu.

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Bramka „przechodzi” mimo funkcji F | radon zawsze zwraca 0 | przepis 7 (jq), lizard `-C`, ruff C901 |
| Liczby inne niż w ruff/lizard | inne zasady liczenia | jedna skala na projekt; opisz, które narzędzie |
| Średnia nagle wysoka | `-a` liczy tylko wyświetlone bloki | `--total-average` |
| Analiza bardzo wolna | `mi` na dużym drzewie albo przeszukiwanie `.venv` | `cc` zamiast `mi`, `-i '.venv,node_modules'` |
| Brak wyników dla notatników, nawet z `--include-ipynb` | środowisko radon nie ma pakietu `nbformat` (sprawdzone: `ModuleNotFoundError`) — radon po cichu nic nie wypisuje | eksport notatnika do `.py` (`jupyter nbconvert --to script`) i analiza pliku |
| `grep` nie łapie rang | bez `-s` linia kończy się rangą bez liczby | dodaj `-s` albo filtruj JSON |
| Wpis `ERROR: invalid syntax` przy pliku | radon nie parsuje niepoprawnego kodu (reszta jest analizowana) | najpierw `ruff check`/`python -m py_compile` |
| Testy zawyżają średnią | `assert` liczony jako rozgałęzienie | `--no-assert` lub `-i tests` |

## 10. Checklista

- [ ] Ranking `radon cc -s -n C` dla projektu i średnia `--total-average`.
- [ ] Pliki z MI rangi C wskazane w raporcie (tylko tam, gdzie `mi` nie trwa za długo).
- [ ] Wykluczone: testy (albo `--no-assert`), migracje, kod generowany, `.venv`.
- [ ] Próg w CI przez jq/lizard/ruff — z jasno opisaną skalą.
- [ ] Na starym kodzie — baza i blokada pogorszeń zamiast twardego progu.
- [ ] Przed refaktoryzacją złożonej funkcji — testy (`bramka --jakosc`) i test równoważności (przepis 15).
- [ ] Funkcje wewnętrzne sprawdzone `--show-closures` — nie są doliczane do funkcji zewnętrznej.
- [ ] Notatniki analizowane po eksporcie do `.py` (przepis 16), bo `--include-ipynb` tu nie działa.

## 11. Ścieżka nauki

1. **Start:** przepis 1 — trzy liczby o projekcie; sekcja 5 — jak powstaje wynik.
2. **Priorytety:** przepisy 2 i 3 — ranking funkcji.
3. **Raportowanie:** przepis 4 — Markdown, JSON, Code Climate, XML.
4. **Porządek w wyniku:** przepisy 5, 6, 10 — wykluczenia, średnie, zagnieżdżenia, asercje.
5. **Bramki:** przepisy 7, 8, 13 — próg, baza, zmienione pliki.
6. **Zaawansowane:** Halstead (przepis 11), skala i wydajność (przepis 12), porównania rewizji
   (przepis 9) i łączenie z profilem wykonania (`pyinstrument`).

## 12. Licencja

radon — licencja **MIT**; swobodne użycie komercyjne.
