---
name: tokei
description: >-
  tokei 15.0.0 — szybkie statystyki kodu: pliki, linie, kod, komentarze i puste linie według języka
  (338 języków), także języki osadzone w Markdown (bloki kodu), z poszanowaniem .gitignore i
  .tokeignore; widok per plik, sortowanie, filtr języków, wykluczenia, JSON i strumień rekordów,
  ponowne wczytanie wyniku. Użyj, gdy trzeba poznać rozmiar i skład językowy repozytorium, porównać
  moduły, przygotować liczby do audytu lub wyceny albo szybko obejrzeć nieznany projekt. Złożoność i
  szacunek kosztu COCOMO — scc; złożoność funkcji Pythona — radon.
---

# tokei — ile i jakiego kodu jest w repozytorium

## 1. Do czego służy i kiedy sięgać

tokei przechodzi drzewo katalogów, rozpoznaje język każdego pliku (rozszerzenie, nazwa, shebang) i
liczy linie: **kod**, **komentarze**, **puste**. Wynik to tabela według języków z sumą, a na życzenie —
statystyki każdego pliku. Działa wielowątkowo i bardzo szybko: biblioteka standardowa Go (7 695 plików,
2,85 mln linii) — 0,08 s.

Przykład z serwera — moduł `bramka` (Python):
```
 Language              Files        Lines         Code     Comments       Blanks
 Python                   13         2797         2452           45          300
 Total                    13         2797         2452           45          300
```
Kiedy sięgać: pierwsze spojrzenie na nieznane repozytorium („co to za projekt i jak duży”), audyt i
wycena (rozmiar per język i per moduł), porównanie przed/po refaktoryzacji, kontrola, czy w repozytorium
nie ma niechcianych plików (np. zależności, wygenerowanego kodu). tokei mówi wyłącznie „ile” —
nie ocenia jakości, złożoności ani pokrycia testami.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Porównanie na tym samym kodzie (moduł `bramka`) | Kiedy wybrać |
|---|---|---|
| `tokei` 15.0.0 | kod 2 452, komentarze 45, puste 300; docstringi Pythona liczone jako **kod** | rozmiar i skład, JSON/strumień, języki osadzone w Markdown |
| `scc` 4.1.0 | kod 2 410, komentarze 90, puste 297 (docstringi jako komentarze), **złożoność** 1 102, szacunek COCOMO: „Estimated Cost to Develop (organic) $68 039, Schedule 4,95 months, People 1,22” | złożoność i wycena, raporty dla kierownictwa |
| `radon raw` | LOC 2 717, SLOC 2 340, komentarze 81, `Multi` (docstringi) osobno — tylko Python | metryki Pythona z podziałem na docstringi |
| `radon cc`, `lizard` | złożoność funkcji | gdzie jest trudny kod, a nie ile go jest |
| `fd`/`find` + `wc -l` | surowe linie bez podziału | szybka suma bez rozpoznawania języków |

Liczby z różnych narzędzi różnią się, bo inaczej klasyfikują linie mieszane i docstringi — w raportach
podawaj narzędzie i wersję.

### Współpraca z `bramka`

`bramka` nie korzysta z tokei. Przydatne połączenie: przed `bramka --jakosc` na dużej zmianie `tokei -f`
dla zmienionych katalogów pokazuje skalę zmian (ile kodu testy muszą pokryć), a w raporcie jakości —
proporcję kodu testów do kodu źródłowego (`tokei src tests`).

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `tokei` → `/danaco/programy/bin/tokei` → `/danaco/programy/kod/narzedzia/tokei/bin/tokei` |
| Wersja | `tokei 15.0.0 compiled with serialization support: json` (formaty wyjścia: tabela, JSON; bez YAML/CBOR) |
| Języki | `tokei -l` — 338 pozycji z rozszerzeniami |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "tokei"`, wywołanie `tokei --sort code .` |
| Pliki wykluczeń | `.gitignore`, `.ignore`, `.tokeignore` (także z katalogów nadrzędnych) |

## 3. Pliki tymczasowe i cache

tokei nie ma cache i niczego nie zapisuje. Wyniki JSON do porównań trzymaj w `$TMPDIR` =
`/danaco/cache/konta/$USER/tmp` albo w katalogu raportów (np. `raporty/tokei-2026-09.json`), nie w `~`.

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| `tokei [ŚCIEŻKI]` | domyślnie bieżący katalog |
| `-f, --files` | dodatkowo statystyki każdego pliku |
| `-s, --sort files\|lines\|blanks\|code\|comments`, `-r, --rsort …` | sortowanie języków (i plików przy `-f`) malejąco / rosnąco |
| `-t, --types LISTA` | tylko wskazane języki (`-t Python,Go`) |
| `-e, --exclude WZORZEC` | wykluczenia (powtarzalne; glob jak w `.gitignore`) |
| `--hidden` | także pliki i katalogi ukryte |
| `--no-ignore`, `--no-ignore-parent`, `--no-ignore-dot`, `--no-ignore-vcs` | ignoruj pliki wykluczeń (wszystkie / z katalogów wyżej / `.ignore`+`.tokeignore` / `.gitignore`) |
| `-C, --compact` | bez wierszy języków osadzonych |
| `-o, --output json` | wynik JSON (w tej kompilacji tylko JSON) |
| `-i, --input PLIK\|stdin` | wczytanie wcześniejszego wyniku JSON |
| `--streaming simple\|json` | rekord (język, ścieżka, linie, kod, komentarze, puste) na plik, bez sumowania |
| `-n, --num-format plain\|commas\|dots\|underscores` | separator tysięcy (nie łączy się z `-o`) |
| `-c, --columns N` | szerokość tabeli |
| `-l, --languages` | lista obsługiwanych języków |
| `-v`, `-vv`, `-vvv` | dziennik (np. `-v` pokazuje nieznane rozszerzenia) |

## 5. Jak tokei klasyfikuje linie (sprawdzone)

| Plik | Zawartość | Wynik tokei | Wynik scc |
|---|---|---|---|
| `a.py` | `def f():` / `return 1  # komentarz` / pusta / `"""docstring` / `wieloliniowy"""` | kod 4, komentarze 0, puste 1 | kod 2, komentarze 2, puste 1 |
| `m.rs` | `fn main() { /* komentarz */ println!("x"); }` / `// linia` | kod 1, komentarze 1 | kod 1, komentarze 1 |

- Linia z kodem i komentarzem na końcu (`return 1  # komentarz`) jest **kodem**.
- Docstring Pythona tokei liczy jako kod, scc — jako komentarz: stąd rozbieżność 45 vs 90 komentarzy na
  module `bramka`.
- W Markdown tekst to „komentarze” (kod = 0), a bloki kodu (```` ```bash ````) liczą się jako **języki
  osadzone** (przepis 6).

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

### Przepis 1. Pierwsze spojrzenie na projekt
```bash
tokei /ścieżka/projektu
tokei --sort code /ścieżka/projektu          # języki od największej liczby linii kodu
tokei -n commas /danaco/programy/kod/go/go/src -t Go
#  Go                    7,695    2,848,727    2,233,994      394,052      220,681
```

### Przepis 2. Uwaga na zależności i środowiska w katalogu
```bash
tokei /danaco/programy/kod/bramka | tail -2
#  Total                  1736       639764       518570        75236        45958     ← z node_modules i środowiskiem Pythona
tokei /danaco/programy/kod/bramka -e node -e srodowisko | tail -2
#  Total                    14         2999         2617           50          332     ← sam kod bramki
```
Katalog bez repozytorium git (albo bez `.gitignore`) liczy **wszystko**, także `node_modules`, `.venv`,
`vendor`. Wykluczaj je `-e` albo plikiem `.tokeignore`. W repozytorium git tokei sam pomija to, co w
`.gitignore`.

### Przepis 3. Które pliki są największe
```bash
tokei bramka -f -s code | sed -n '4,9p'
#  bramka/jezyk_python.py               435          381           11           43
#  bramka/jezyk_js.py                   396          363            6           27
#  bramka/py_mutator.py                 389          325            7           57
#  bramka/wspolne.py                    289          234            5           50
```
Kolumny przy plikach: linie, kod, komentarze, puste. Największe pliki to naturalni kandydaci do
podziału (zestaw z `radon cc`, który pokazuje złożoność).

### Przepis 4. Wykluczenia i pliki ukryte (sprawdzone na repozytorium próbnym)
```bash
# src/a.py, build/b.py (w .gitignore), .ukryty/c.py, src/m.rs
tokei .                              # Python 1 plik, Rust 1 plik, Total 2
tokei . --no-ignore --hidden         # Python 3 pliki, Total 4
printf 'src/m.rs\n' > .tokeignore
tokei .                              # Total 1 — Rust pominięty
```
`.tokeignore` ma składnię `.gitignore` i działa tylko dla tokei — dobre miejsce na wykluczenie kodu
wygenerowanego, który jest w repozytorium, ale nie powinien zawyżać statystyk.

### Przepis 5. JSON do skryptów i raportów
```bash
tokei bramka -o json > "$TMPDIR/tokei.json"
python3 -c "import json; d=json.load(open('$TMPDIR/tokei.json')); p=d['Python']; print(list(d), {k: p[k] for k in ('code','comments','blanks')}, len(p['reports']))"
# ['Python', 'Total'] {'code': 2452, 'comments': 45, 'blanks': 300} 13
jq -r '.Python.reports[] | "\(.stats.code)\t\(.name)"' "$TMPDIR/tokei.json" | sort -rn | head -3
```
Każdy język ma sumy (`code`, `comments`, `blanks`), listę `reports` (plik: `name`, `stats`) i `children`
(języki osadzone). `Total` to suma.

### Przepis 6. Dokumentacja w Markdown — tekst i osadzony kod
```bash
cd /danaco/programy/katalog/skille
tokei . -t Markdown | head -6
#  Markdown                695       161563            0       136477        25086
#  |- BASH                 399         7844         7000          780           64
#  |- C                     10          220          171           47            2
tokei . -t Markdown -C | tail -2
#  Total                   695       176029        13029       137577        25423
```
W skillach katalogu: 136 tys. linii tekstu (kolumna „Comments”) i przykłady kodu w wielu językach — m.in.
BASH w 399 plikach (7 000 linii kodu), a także Python, YAML, JSON, TOML. `-C` ukrywa wiersze osadzonych
języków, ale dolicza je do sumy.

### Przepis 7. Strumień rekordów (np. do bazy lub arkusza)
```bash
tokei bramka --streaming simple > "$TMPDIR/tokei.txt"
head -3 "$TMPDIR/tokei.txt"
# # language   path   lines   code   comments   blanks
#     Python bramka/__main__.py   5   3   0   2
tokei bramka --streaming json > "$TMPDIR/tokei.jsonl"
# {"language":"Python","stats":{"name":"bramka/__init__.py","stats":{"blanks":0,"blobs":{},"code":1,"comments":0}}}
duckdb -c "select count(*), sum(stats.stats.code) from read_json_auto('$TMPDIR/tokei.jsonl')"
```
Pułapka (sprawdzona): `tokei --streaming … | head` kończy się komunikatem Rusta `thread '<unnamed>'
panicked … failed printing to stdout: Broken pipe` — wynik jest poprawny, ale na stderr pojawia się
szum. Zapisuj strumień do pliku albo filtruj bez przerywania (`grep`, `awk`).

### Przepis 8. Porównanie w czasie (przed/po)
```bash
tokei src -o json > "$TMPDIR/tokei-przed.json"
# … zmiany …
tokei src -o json > "$TMPDIR/tokei-po.json"
jq -n --slurpfile a "$TMPDIR/tokei-przed.json" --slurpfile b "$TMPDIR/tokei-po.json" \
  '[$a[0], $b[0]] | map(.Total.code) | {przed: .[0], po: .[1], zmiana: (.[1] - .[0])}'
tokei -i "$TMPDIR/tokei-przed.json"        # ponowne wyświetlenie zapisanego wyniku jako tabeli
```
Sprawdzone: `tokei -i plik.json` odtwarza tabelę z zapisanego wyniku (tu: Python 1 plik, Total 2) — bez
ponownego skanowania.

### Przepis 9. Proporcja testów do kodu
```bash
tokei src -o json | jq '.Total.code'       # kod produkcyjny
tokei tests -o json | jq '.Total.code'     # kod testów
tokei . -e tests -e test -e '*_test.go' --sort code
```
Sama liczba linii testów nie mówi o jakości — do tego `bramka --jakosc` (pokrycie i mutacje) — ale
zerowa lub bardzo niska proporcja to szybki sygnał w audycie.

### Przepis 10. Nieznane rozszerzenia
```bash
tokei -v "$TMPDIR/lc" 2>&1 | grep -i unknown | head -3
# [… WARN  tokei::language::language_type] Unknown extension: log
# [… WARN  tokei::language::language_type] Unknown extension: pyc
```
`-v` wypisuje pliki o nierozpoznanych rozszerzeniach — przydatne, gdy suma „nie zgadza się” z
oczekiwaniem (np. szablony `.tpl`, pliki `.inc`). Pliki `.pyc` w wyniku to sygnał, że katalog
`__pycache__` nie jest wykluczony (a w repozytorium powinien być w `.gitignore`).

### Przepis 11. Porównanie z scc (złożoność i wycena)
```bash
scc bramka
# Python  13  2 797  297  90  2 410  1 102
# Estimated Cost to Develop (organic) $68 039 / Schedule 4,95 months / People 1,22
scc -f json bramka | jq -c '.[] | {Name, Code, Comment, Complexity}'
# {"Name":"Python","Code":2410,"Comment":90,"Complexity":1102}
```
scc dodaje liczbę rozgałęzień (prostą miarę złożoności) i szacunek COCOMO. Model COCOMO opiera się na
liczbie linii i założeniach z lat 80. — w wycenach dla klienta traktuj go jako punkt odniesienia, nie
jako wycenę.

### Przepis 12. Zestawienie modułów w jednym katalogu
```bash
cd /danaco/programy/kod
for d in bramka narzedzia/node-jakosc python/srodowiska; do
  printf '%-28s ' "$d"
  tokei "$d" -e node_modules -e srodowisko -e site-packages -o json | jq -r '.Total.code'
done
# bramka                       3883
# narzedzia/node-jakosc        4179
# python/srodowiska            1152
```
Ten sam wzorzec dla monorepozytorium (`services/*`, `packages/*`) daje tabelę rozmiarów do raportu; z
`jq` można wyciągnąć także język dominujący w każdym module.

### Przepis 13. Tylko zmienione pliki (przegląd zmiany)
```bash
git diff --name-only | xargs -r tokei -f
#  Go                        1           68           48            5           15
#  faktura/faktura.go                    68           48            5           15
git diff --name-only origin/main | xargs -r tokei --sort code
```
Pokazuje rozmiar plików dotkniętych zmianą (nie samą różnicę linii — tę podaje `git diff --stat`).
Przydatne, gdy duża zmiana dotyka dużych plików: sygnał, by przejrzeć ją dokładniej.

### Przepis 14. Czy język jest rozpoznawany
```bash
tokei -l | grep -i -E 'typst|svelte|vue|hcl|dockerfile|nix|zig'
# ┃ Dockerfile   dockerfile, dockerignore ┃
# ┃ HCL          hcl, tf, tfvars          ┃
# ┃ Nix  nix ┃  ┃ Svelte  svelte ┃  ┃ Typst  typ ┃  ┃ Vue  vue ┃  ┃ Zig  zig ┃
```
Terraform liczy się jako HCL (`.tf`, `.tfvars`), a Typst po rozszerzeniu `.typ`.

### Przepis 15. Rozmiar projektu w kolejnych wersjach (tagi git)
```bash
for t in v1.0 v2.0; do
  git worktree add -q "$TMPDIR/tk-$t" "$t"
  printf '%s ' "$t"
  tokei "$TMPDIR/tk-$t" -o json | jq -c '{kod: .Total.code, jezyki: ([to_entries[] | select(.key!="Total") | .key])}'
  git worktree remove --force "$TMPDIR/tk-$t"
done
# v1.0 {"kod":2,"jezyki":["Python"]}
# v2.0 {"kod":83,"jezyki":["Python","TypeScript"]}
```
`git worktree` wyciąga każdą wersję do osobnego katalogu w `$TMPDIR` bez przełączania gałęzi w
repozytorium roboczym (po pętli `git worktree list` pokazuje z powrotem tylko jeden katalog). Wynik to
szereg czasowy rozmiaru i pojawiania się nowych języków — np. do raportu rocznego dla klienta albo do
pokazania, że refaktoryzacja faktycznie zmniejszyła kod.

### Przepis 16. Język dominujący i udział procentowy
```bash
tokei . -e node -e srodowisko -o json | jq -r '
  (.Total.code) as $t | to_entries[] | select(.key != "Total")
  | "\(.key)\t\(.value.code)\t\((.value.code * 1000 / $t | floor) / 10)%"' | sort -t$'\t' -k2 -rn
```
W katalogu `bramka` (bez `node` i środowiska) wynik to jeden wiersz `Python 2617 100%`. Dla katalogu
programów serwera (`/danaco/programy/katalog` bez skilli):
```
JSON        20071   96.4%     ← rejestr programów w plikach JSON
Python        618    2.9%     ← skrypty budujące indeks
Shell         110    0.5%
Markdown        0      0%     ← tekst liczony jako komentarze (sekcja 5)
```
Przy takich danych dobrze jest oddzielić pliki danych (JSON, YAML, CSV) od kodu (`-t Python,Shell`), bo
„96% JSON” mówi o rejestrze, a nie o kodzie do utrzymania.

### Przepis 17. Konfiguracja CI w katalogach ukrytych
```bash
tokei . -t YAML | grep YAML              # YAML  14 plików
tokei . -t YAML --hidden | grep YAML     # YAML  16 plików — doszły .github/workflows/ci.yml (dwa repozytoria próbne)
tokei . --hidden -f -t YAML | grep workflows
#  ./.github/workflows/ci.yml            10           10            0            0
#  |l/.github/workflows/ci.yml           10           10            0            0   ← ścieżka skrócona do szerokości kolumny
```
Bez `--hidden` pliki w `.github/`, `.gitlab/`, `.circleci/` są pomijane — w audycie potoków CI zawsze
dodawaj tę flagę. Długie ścieżki w widoku `-f` są obcinane od lewej (`|l/…`); pełne nazwy daje szersza
tabela (`-c 200` — sprawdzone: `./al/.github/workflows/ci.yml` w całości), JSON lub `--streaming`.

## 6a. Liczby do raportu z audytu — wzór

| Pozycja | Polecenie |
|---|---|
| rozmiar kodu według języków | `tokei . -e vendor -e node_modules --sort code` |
| 10 największych plików | `tokei . -f -s code -o json \| jq -r '[.[] \| .reports? // empty \| .[]] \| sort_by(-.stats.code)[:10][] \| "\(.stats.code)\t\(.name)"'` |
| udział kodu testów | przepis 9 |
| pliki CI i infrastruktury | `tokei . --hidden -t YAML,HCL,Dockerfile -f` |
| złożoność i szacunek | `scc .` (przepis 11) |

W opisie zawsze: data, wersja narzędzia (`tokei 15.0.0`), lista wykluczeń — bez tego liczb nie da się
powtórzyć ani porównać z kolejnym audytem.

## 7. Integracja z innymi programami serwera

- **`scc`** — złożoność i COCOMO (przepis 11).
- **`radon`**, **`lizard`** — złożoność funkcji; tokei — rozmiar plików, które warto sprawdzić.
- **`jq`**, **`duckdb`** — analiza JSON i strumieni (przepisy 5, 7, 8).
- **`git`** — statystyki per katalog zmienionych plików: `git diff --name-only main | xargs tokei`.
- **`fd`** — lista plików do liczenia (`fd -e py | xargs tokei`), gdy wykluczenia są skomplikowane.
- **`bramka`** — jakość testów; tokei — ich ilość (przepis 9).

## 8. Wydajność

- 7 695 plików Go (2,85 mln linii): 0,08 s (0,38 s CPU, wiele wątków); scc na tym samym: 0,04 s.
- Katalog z `node_modules` i środowiskiem Pythona (1 736 plików, 640 tys. linii): 0,03 s — szybkość nie
  jest problemem; problemem są błędne liczby bez wykluczeń.
- Dysk sieciowy lub bardzo wiele małych plików spowalnia głównie przechodzenie katalogów.

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Setki tysięcy linii JavaScript w projekcie Pythona | `node_modules`/środowiska w katalogu bez `.gitignore` | `-e node_modules -e .venv`, `.tokeignore` |
| Liczby inne niż w scc/radon | inne reguły klasyfikacji (docstringi, linie mieszane) | podawaj narzędzie; porównuj tylko wyniki tego samego |
| Markdown „bez kodu” | tekst liczony jako komentarze, bloki kodu jako osadzone języki | czytaj wiersze `|-` lub użyj `-C` |
| `failed printing to stdout: Broken pipe` | `--streaming` przerwane przez `head` | zapisuj do pliku |
| Brak plików ukrytych (`.github`) | domyślnie pomijane | `--hidden` |
| `error: invalid value 'yaml' for '--output <output>': This version of tokei was compiled without any 'yaml' serialization support` | kompilacja tylko z JSON | `-o json` (i ewentualnie `yq -P` do YAML) |
| `-n commas` z `-o json` | nieobsługiwane razem | formatowanie tylko dla tabeli |
| Nierozpoznane pliki | nietypowe rozszerzenia | `-v`, ewentualnie zgłoszenie mapowania |
| Ścieżki w `-f` zaczynają się od `|l/…` | obcięcie do szerokości kolumny | `-c 200` albo JSON/`--streaming` |
| Liczby „skaczą” między przebiegami CI | różne katalogi robocze (artefakty budowania, `node_modules`) | te same wykluczenia w `.tokeignore`, liczenie na czystym checkout |

## 10. Checklista

- [ ] Wykluczone zależności, środowiska, kod generowany i `__pycache__` (`-e`, `.tokeignore`, `.gitignore`).
- [ ] W raporcie: narzędzie i wersja, data, lista wykluczeń, języki posortowane po kodzie, największe pliki (`-f -s code`).
- [ ] Wyniki JSON zapisane do porównań w czasie (`$TMPDIR` lub katalog raportów).
- [ ] Złożoność z `scc`/`radon`, jakość testów z `bramka --jakosc` — tokei tylko o rozmiarze.
- [ ] Strumienie zapisywane do pliku (bez `| head`).
- [ ] Pliki danych (JSON, CSV) raportowane osobno od kodu; katalogi CI liczone z `--hidden`.

## 11. Ścieżka nauki

1. **Start:** przepis 1 — tabela języków, sortowanie.
2. **Poprawne liczby:** przepisy 2, 4, 10 — wykluczenia, pliki ukryte, nieznane rozszerzenia; sekcja 5.
3. **Szczegóły:** przepis 3 — pliki; przepis 6 — Markdown i języki osadzone.
4. **Automatyzacja:** przepisy 5, 7, 8 — JSON, strumień, porównania, `-i`.
5. **Audyt:** przepisy 9, 11 — testy vs kod, złożoność i wycena z scc.
6. **Zaawansowane:** zestawienia per katalog modułów (przepis 12), rozmiar w kolejnych tagach przez
   `git worktree` (przepis 15), udziały języków (przepis 16), analiza strumienia w `duckdb` (przepis 7),
   wzór liczb do audytu (sekcja 6a).

## 12. Licencja

tokei — licencja **MIT lub Apache-2.0** (do wyboru); swobodne użycie komercyjne.
