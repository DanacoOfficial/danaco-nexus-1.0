---
name: bat
description: >-
  bat 0.26.1 — wyświetlanie plików z podświetlaniem składni (183 języki), numerami linii,
  znacznikami zmian git, zakresami linii z kontekstem i widocznymi znakami niedrukowalnymi. W potoku
  zachowuje się jak cat (czysty tekst), z -n dodaje numery, z --decorations/--color=always pełny
  wygląd. Użyj, gdy trzeba pokazać fragment pliku z numerami przy analizie błędu (plik:linia z
  kompilatora, testu, lintera), sprawdzić zmiany względem git (--diff), znaleźć tabulatory, CRLF i
  twarde spacje (-A) albo dać podgląd w fzf. Przetwarzanie tekstu — cat, sed; diff dwóch wersji — delta, difft.
---

# bat — podgląd plików z podświetlaniem i numerami linii

## 1. Do czego służy i kiedy sięgać

bat to „cat ze skrzydłami”: czyta pliki (albo stdin), rozpoznaje język po rozszerzeniu, nazwie lub
pierwszej linii i wypisuje treść z:
- podświetlaniem składni (183 języki według `bat -L`, m.in. Go, Rust, TypeScript, Vue, Svelte, SQL,
  TOML, YAML, Dockerfile, Terraform/HCL, Nix, Zig, Markdown),
- numerami linii, nagłówkiem z nazwą i rozmiarem pliku, siatką,
- znacznikami zmian względem git (`+`, `~`, `_`) w lewym marginesie,
- zakresami linii (`-r 35::1` — linia 35 z jedną linią kontekstu) i podświetleniem wskazanych linii (`-H`),
- widocznymi znakami specjalnymi (`-A`: tabulator `├─┤`, spacja `·`, `␍␊` dla CRLF, `␀`).

**Najważniejsza cecha w pracy agenta:** gdy wyjście nie jest terminalem (potok, plik, przechwycenie
przez narzędzie), bat automatycznie przechodzi w tryb „jak cat” — bez kolorów, bez numerów, bez
nagłówków, bez pagera (sprawdzone: `bat plik | cat -A` daje czysty tekst). Żeby dostać numery linii w
potoku, trzeba `-n`; pełny wygląd — `--decorations=always` i/lub `--color=always`.

Kiedy sięgać:
- błąd wskazuje `plik:linia` (kompilator, `gotestsum`, `staticcheck`, `ruff`, `pytest`) — pokaż
  fragment z numerami i kontekstem;
- trzeba zobaczyć, które linie pliku zmieniły się względem git, bez pełnego diffa;
- „niewidzialne” problemy: tabulatory zamiast spacji, CRLF, spacje na końcu, bajty NUL;
- podgląd w `fzf` (tryb interaktywny) i ładne wyświetlanie dla człowieka w terminalu.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Kiedy zamiast bat |
|---|---|
| `cat`, `head`, `tail`, `sed -n 'A,Bp'` | przetwarzanie tekstu w potoku, skrypty — szybsze i bez niespodzianek (bat w potoku i tak działa jak cat) |
| `less` | przewijanie długich plików przez człowieka (bat używa go jako pagera w terminalu) |
| `delta` | czytelny **diff** dwóch wersji lub `git diff` z podświetleniem; bat `--diff` pokazuje cały plik lub fragmenty ze znacznikami zmian, nie treść usuniętych linii |
| `difft` | diff strukturalny rozumiejący składnię |
| `pygmentize` (środowisko `python-narzedzia`) | kolorowanie do **HTML**/LaTeX/RTF do dokumentów; bat koloruje tylko w terminalu (ANSI) |
| `rg -n` | szukanie w treści z numerami linii |
| `pandoc` | konwersja/renderowanie Markdown (bat tylko koloruje źródło) |

### Współpraca z `bramka`

`bramka` nie wywołuje bat. Praktyczne połączenie: `bramka --json` zwraca kroki i opisy błędów z
`plik:linia` — do obejrzenia miejsca używaj `bat -n -r LINIA::5 plik`. W trybie `--czuwaj` (pętla
`watchexec`) bat nie jest potrzebny.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `bat` → `/danaco/programy/bin/bat` → `/danaco/programy/kod/narzedzia/bat/bat` |
| Wersja | `bat 0.26.1 (979ba22)` |
| Źródło | plik `ZRODLO`: `bat-v0.26.1-x86_64-unknown-linux-musl.tar.gz` (statyczna binarka musl); obok `LICENSE-APACHE`, `LICENSE-MIT` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "bat"`, wywołanie `bat --paging=never -n --line-range 40:80 plik.py` |
| Plik konfiguracji | `bat --config-file` → `~/.config/bat/config` (nie istnieje) |
| Katalog konfiguracji | `bat --config-dir` → `~/.config/bat` (nie istnieje) |
| Cache składni/motywów | `bat --cache-dir` → `/danaco/cache/konta/$USER/xdg/bat` (z `XDG_CACHE_HOME`; nie istnieje, dopóki nie zbudujesz własnego) |
| Diagnostyka | `bat --diagnostic` — wersja, system, zmienne `BAT_*`, `LANG`, `LESS` |

## 3. Pliki tymczasowe, cache i konfiguracja

- bat niczego nie zapisuje przy zwykłym wyświetlaniu.
- Własne składnie i motywy wymagają `bat cache --build` — wynik (`syntaxes.bin` ~1 MB, `themes.bin`,
  `metadata.yaml`) zapisuj do `$TMPDIR` lub katalogu projektu (`--target`) i wskazuj zmienną
  `BAT_CACHE_PATH` (przepis 12). Nie buduj cache w `~`.
- Konfigurację trzymaj w pliku projektu lub `$TMPDIR` i wskazuj `BAT_CONFIG_PATH` (przepis 11) —
  konto i tak nie założy nowych plików bezpośrednio w `~`.
- Zmienne: `BAT_STYLE`, `BAT_THEME`, `BAT_TABS`, `BAT_PAGER`, `BAT_PAGING`, `BAT_OPTS`,
  `BAT_CONFIG_PATH`, `BAT_CACHE_PATH` (wszystkie widoczne w `bat --diagnostic`; domyślnie nieustawione).
  Kolejność pierwszeństwa stylu: wiersz poleceń > `BAT_STYLE` > plik konfiguracji (sprawdzone).

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| `-n, --number` | tylko numery linii (działa także w potoku) |
| `-p, --plain` | bez dekoracji; `-pp` dodatkowo bez pagera |
| `-A, --show-all` | znaki niedrukowalne; `--nonprintable-notation caret\|unicode` |
| `-r, --line-range N:M` | zakres: `30:40`, `:40`, `40:`, `40`, `-10:` (ostatnie 10), `30:+10`, `35::5` (35 ± 5), `30:40:2` (z kontekstem 2); można powtarzać |
| `-H, --highlight-line N:M` | podświetlenie tła wskazanych linii |
| `-d, --diff` | tylko linie zmienione względem git (+ kontekst `--diff-context N`) |
| `-l, --language JĘZYK` | wymuszenie języka (np. dla stdin) |
| `--file-name NAZWA` | nazwa w nagłówku (i do rozpoznania języka) dla stdin |
| `-m, --map-syntax 'glob:Nazwa'` | przypisanie składni do wzorca (np. `'*.build:Python'`) |
| `--style KOMPONENTY` | `default`, `full`, `auto`, `plain`, `changes`, `header`/`header-filename`, `header-filesize`, `grid`, `rule`, `numbers`, `snip`; `+x`/`-x` modyfikuje zestaw |
| `--decorations auto\|never\|always` | czy dekoracje w potoku |
| `--color auto\|never\|always`, `-f` | kolory; `-f` = kolory i dekoracje zawsze |
| `--paging auto\|never\|always`, `--pager POLECENIE` | pager (w potoku wyłączony) |
| `--theme NAZWA`, `--theme-light`, `--theme-dark`, `--list-themes` | motywy (m.in. GitHub, Monokai Extended, Nord, Dracula, gruvbox, Solarized, base16, ansi) |
| `--tabs N` | szerokość tabulatora przy dekoracjach (domyślnie 4; `0` = bez zamiany) |
| `--wrap auto\|never\|character`, `-S` | zawijanie / obcinanie długich linii |
| `--terminal-width N` | szerokość przy braku terminala |
| `-s, --squeeze-blank`, `--squeeze-limit N` | zwijanie pustych linii |
| `--strip-ansi auto\|never\|always` | usuwanie kodów ANSI z wejścia |
| `--binary no-printing\|as-text` | zachowanie dla plików binarnych |
| `--italic-text`, `-u/--unbuffered`, `--set-terminal-title` | pomocnicze |
| `-L, --list-languages` | języki i rozszerzenia |
| `--completion SHELL`, `--acknowledgements`, `--diagnostic` | uzupełnianie powłoki, licencje, diagnostyka |
| `bat cache --build [--source DIR] [--target DIR] [--blank]`, `bat cache --clear` | budowa/czyszczenie cache składni i motywów |

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Pliki próbne: `faktura/faktura.go` z modułu Go w `$TMPDIR/proba-sc`, repozytorium `$TMPDIR/proba-th`.

### Przepis 1. Fragment wokół linii z komunikatu błędu
```bash
bat -n -r 35::1 faktura/faktura.go
#   34     s := 0
#   35     for _, f := range fs {
#   36         s = s + f.Kwota
```
`N::K` to linia N z K liniami kontekstu po obu stronach — wprost z `plik:35` w komunikacie. Kilka
miejsc naraz: `bat -n -r 10::2 -r 50::2 plik`.

### Przepis 2. Numery w potoku i tabulatory
```bash
bat -r 18:18 faktura/faktura.go | od -c | head -1      # \t r e t u r n …  — oryginalny tabulator
bat -n -r 18:18 faktura/faktura.go | od -c | head -1   # „  18     return …” — tabulator zamieniony na 4 spacje
bat -n --tabs=0 -r 18:18 faktura/faktura.go            # numery i oryginalny tabulator
```
Uwaga przy kopiowaniu fragmentów do poprawek (np. w narzędziu edycji): z numerami bat rozwija
tabulatory do spacji — do dokładnego odtworzenia wcięć używaj `--tabs=0` albo czystego wyjścia.

### Przepis 3. Pełny wygląd także poza terminalem
```bash
bat --decorations=always --color=never --style=full -r 17:18 faktura/faktura.go --terminal-width 60
# ─────┬────────────────────────
#      │ File: faktura/faktura.go
#      │ Size: 1.2 KB
# ─────┼────────────────────────
#   17 │ func (f Faktura) Opis() string {
#   18 │     return strings.Title(f.Numer)
```
Sam `--style=numbers,header` w potoku **nic nie zmienia** (sprawdzone) — dekoracje są wyłączone,
dopóki nie dodasz `--decorations=always`.

### Przepis 4. Tylko ostatnie linie lub od miejsca do końca
```bash
bat -n -r -2: faktura/faktura.go      # dwie ostatnie linie z numerami (66, 67)
bat -n -r 40: faktura/faktura.go      # od 40 do końca
bat -n -r 30:+10 faktura/faktura.go   # 30–40
```

### Przepis 5. Które linie zmieniły się względem git
```bash
cd "$TMPDIR/proba-th"
bat --diff --decorations=always --color=never konfig.py
#    1 + │ # naglowek
#    2   │ GITHUB_TOKEN = os.environ["GITHUB_TOKEN"]
#    4 + │ NOWA = 1
bat --diff --diff-context=0 --decorations=always --color=never konfig.py
#    1 + │ # naglowek
#  ...   │ ─ ─ ─ 8< ─ ─ ─
#    4 + │ NOWA = 1
```
Porównanie idzie względem **indeksu** git (zmiany już dodane `git add` nie są pokazywane —
sprawdzone: po `git add` wynik był pusty). Treści usuniętych linii bat nie pokazuje (tylko znacznik
`_`); do tego służy `delta` lub `git diff`.

### Przepis 6. Znaki niewidoczne: CRLF, tabulatory, spacje na końcu, NUL
```bash
printf 'a\tb  \r\nzażółć\x00\n' > znaki.txt
bat -A znaki.txt
# a├─┤b··␍␊
# za\u{17c}\u{f3}\u{142}\u{107}␀␊
```
Pułapka (sprawdzona): `-A` pokazuje także **polskie litery jako kody** `\u{…}` — nie myl tego z
błędnym kodowaniem pliku. Do sprawdzania samych końców linii i tabulatorów bez tego efektu: `cat -A`
(pokaże `^I`, `^M$`) lub `rg -n '\r$'`.

### Przepis 7. Stdin z językiem i nazwą
```bash
git show HEAD~1:konfig.py | bat -l python -n
printf 'SELECT 1;\n' | bat --file-name zapytanie.sql --decorations=always --color=never
curl -s https://api.example.com/x | bat -l json --color=always      # tylko dla człowieka w terminalu
```

### Przepis 8. Nietypowe rozszerzenia
```bash
bat -m '*.build:Python' --color=always reguly.build
bat -L | grep -i terraform      # Terraform:tf,tfvars,hcl — sprawdzenie nazw i rozszerzeń
```
Prawa strona `-m` to **nazwa** składni z `bat -L` (np. `'Git Ignore'`, `'Danaco Log'`), nie rozszerzenie.

### Przepis 9. Wyróżnienie linii w prezentacji fragmentu
```bash
bat --decorations=always -n -H 18 -r 17:19 faktura/faktura.go
```
`-H` koloruje **tło** kodami ANSI nawet przy `--color=never` (sprawdzone: `[48;5;236m`) — w raportach
tekstowych nie używaj `-H`; zaznacz linię słownie.

### Przepis 10. Pliki binarne
```bash
bat --decorations=always --color=never plik.bin     # nagłówek „File: plik.bin   <BINARY>”, bez treści
bat plik.bin | head -c 20 | od -c                   # w potoku: surowe bajty jak cat (kod 0)
bat --binary=as-text plik.bin                       # wymuszenie wypisania jako tekst
```
W potoku bat nie chroni przed binariami — przy nieznanych plikach sprawdź najpierw `file plik`.

### Przepis 11. Własna konfiguracja bez pisania do `~`
```bash
printf -- '--style=numbers\n--theme="GitHub"\n--map-syntax="*.dlog:Danaco Log"\n' > "$TMPDIR/bat.conf"
BAT_CONFIG_PATH="$TMPDIR/bat.conf" bat --decorations=always --color=never plik.go -r 1:2
#    1 package faktura
BAT_STYLE=header BAT_CONFIG_PATH="$TMPDIR/bat.conf" bat --decorations=always --color=never plik.go -r 1:1
# File: plik.go / package faktura      ← BAT_STYLE wygrywa z plikiem konfiguracji
```
Plik konfiguracji to po prostu lista opcji wiersza poleceń, po jednej w linii; `#` zaczyna komentarz.

### Przepis 12. Własna składnia (np. dziennik aplikacji)
```yaml
# $TMPDIR/batcfg/syntaxes/danaco-log.sublime-syntax
%YAML 1.2
---
name: Danaco Log
file_extensions: [dlog]
scope: source.dlog
contexts:
  main:
    - match: '\b(BLAD|ERROR)\b'
      scope: invalid.illegal
    - match: '\b(OSTRZEZENIE|WARN)\b'
      scope: keyword.control
    - match: '^\d{4}-\d{2}-\d{2}'
      scope: constant.numeric
```
```bash
bat cache --build --source "$TMPDIR/batcfg" --target "$TMPDIR/batcache"
# Writing theme set to …/themes.bin ... okay / syntax set … okay / metadata … okay
BAT_CACHE_PATH="$TMPDIR/batcache" bat -L | grep -i danaco     # Danaco Log:dlog
BAT_CACHE_PATH="$TMPDIR/batcache" bat --color=always -p dziennik.dlog
```
Cache zawiera **wszystkie** wbudowane składnie plus własne (~1 MB). Motywy dodaje się tak samo w
`themes/*.tmTheme`. `bat cache --clear` usuwa cache z domyślnego katalogu.

### Przepis 13. Kody ANSI z wejścia
```bash
printf '\033[31mczerwony\033[0m\n' | bat -p | cat -v                       # ^[[31mczerwony^[[0m — przepuszczone
printf '\033[31mczerwony\033[0m\n' | bat --strip-ansi=always -n | cat -v   # „   1 czerwony” — usunięte
```
`--strip-ansi` działa tylko wtedy, gdy bat faktycznie przetwarza tekst (dekoracje, numery, kolory);
w czystym przepuszczaniu (`-p` w potoku) kody zostają.

### Przepis 14. Podgląd w fzf i jako pager
```bash
fd -t f | fzf --preview 'bat --color=always --style=numbers --line-range :200 {}'
export MANPAGER="sh -c 'col -bx | bat -l man -p'"         # kolorowe strony man (dla człowieka)
git -c core.pager='bat -l diff -p' log -p -1               # proste kolorowanie diffów (lepiej: delta)
```

### Przepis 15. Tabulator w YAML — zobacz, zanim uwierzysz linterowi
```bash
printf 'a: 1\nb:\n\t- x\n' > zly.yaml
yamllint zly.yaml
#   3:1  error  syntax error: found character '\t' that cannot start any token (syntax)
bat -A zly.yaml
# a:·1␊
# b:␊
# ├──┤-·x␊            ← tabulator na początku linii 3
bat -A --nonprintable-notation caret znaki.txt
# a├─┤b··^M^J          ← zapis „daszkowy” (^M = CR, ^J = LF, ^@ = NUL)
```
Tabulator w YAML jest błędem składni; w zwykłym widoku (`bat` z dekoracjami) wygląda jak cztery
spacje, więc bez `-A` łatwo go przeoczyć.

### Przepis 16. Kilka plików z nagłówkami (np. do przeglądu w rozmowie)
```bash
bat --decorations=always --color=never --style=header,rule zly.yaml znaki.txt --terminal-width 40
# File: zly.yaml
# a: 1 …
# ────────────────────────────────────────
# File: znaki.txt
# …
```
`rule` rysuje linię między plikami, `header` — nazwę. W potoku bez `--decorations=always` pliki
zostałyby po prostu sklejone jak w `cat`.

### Przepis 17. Długie linie
```bash
bat --decorations=always --color=never -n --terminal-width 50 dluga.txt
#    1 xxxxxxxx…      (zawinięte do szerokości 50, kolejne części bez numeru)
```
Przy dekoracjach bat zawija do `--terminal-width` (bez terminala domyślna szerokość jest stała).
Zawinięte kontynuacje nie mają numeru — licząc linie, patrz tylko na wiersze z numerami; do dokładnej
pozycji znaku użyj `rg -n --column` albo `awk`.

### Przepis 18. Kontekst dla każdego zgłoszenia lintera (pętla)
```bash
staticcheck ./... | head -2 | while IFS=: read -r plik linia kol reszta; do
  echo "== $plik:$linia —$reszta"
  bat -n -r "$linia::1" "$plik"
done
# == p/p.go:10 — ineffective assignment to field Licznik.n (SA4005)
#    9
#   10 func (l Licznik) Zwieksz() { l.n++ }
#   11
# == p/p.go:14 — assignment to nil map (SA5000)
#   13     var m map[string]int
#   14     m["a"] = 1
#   15 }
```
Ten sam wzorzec działa dla każdego narzędzia w formacie `plik:linia:kolumna: komunikat`
(`go vet`, `ruff`, `staticcheck`, `shellcheck -f gcc`, `hadolint -f gnu` po obcięciu prefiksu
`hadolint:`). Dla formatów JSON wyciągnij plik i linię przez `jq` i podaj tak samo.

### Przepis 19. Motywy i kolory dla różnych odbiorców
```bash
bat --list-themes | wc -l                                               # 28 motywów wbudowanych
printf 'x = 1\n' | bat -l python --theme=ansi --color=always -p | cat -v
# x ^[[35m=^[[0m ^[[33m1^[[0m            ← 16 podstawowych kolorów terminala
printf 'x = 1\n' | bat -l python --theme=GitHub --color=always -p | cat -v
# ^[[38;5;236mx … ^[[38;5;125m= … ^[[38;5;31m1   ← paleta 256 kolorów
```
`ansi` dopasowuje się do schematu kolorów terminala odbiorcy (dobry wybór do nagrań i logów CI z
kolorami), jasne motywy (`GitHub`, `OneHalfLight`, `Solarized (light)`) — do zrzutów na białe tło w
dokumentach, `--theme-light`/`--theme-dark` — automatyczny wybór według tła terminala. Stały motyw
na sesję: `export BAT_THEME=Nord` (widoczny w `bat --diagnostic`).

## 6. Integracja z innymi programami serwera

- **`fzf`** — podgląd plików (przepis 14); **`fd`**, **`rg`** — wybór pliku i linii do pokazania.
- **`delta`** — pager diffów git (podświetla usunięte i dodane fragmenty w linii); bat do całych plików.
- **`gotestsum`**, **`staticcheck`**, **`hadolint`**, **`ruff`** — zwracają `plik:linia` → przepis 1.
- **`lazygit`** — ma własny podgląd; bat nie jest wymagany.
- **`pygmentize`** — gdy kolorowany kod ma trafić do HTML/dokumentu (bat daje tylko ANSI).
- **`bramka --json`** — lokalizacje błędów do obejrzenia bat.

## 7. Wydajność

- Czysty potok (bez kolorów): jak cat — 52 200 linii w 0,01 s.
- Podświetlanie: 435 linii Pythona w 0,045 s; 52 200 linii w 2,8 s. Zakres `-r 30000:30010` z kolorami
  i tak zajął 1,5 s — bat musi przeanalizować składnię od początku pliku, żeby poprawnie pokolorować
  fragment. Dla ogromnych plików (logi, zrzuty SQL) bez kolorów albo `sed -n`.
- Własny cache składni ładowany jest przy każdym uruchomieniu (~1 MB) — pomijalne.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Brak kolorów i numerów w wyniku | wyjście nie jest terminalem (tryb cat) | `-n`, `--decorations=always`, `--color=always` |
| `--style=…` nie działa w potoku | dekoracje wyłączone | `--decorations=always` |
| Wcięcia różnią się od oryginału | rozwijanie tabulatorów przy numerach | `--tabs=0` lub czyste wyjście |
| Polskie litery jako `\u{17c}` | `-A` pokazuje nie-ASCII jako kody | `cat -A` / `rg` do wykrywania CRLF i tabów |
| Śmieci `[48;5;236m` w raporcie | `-H` koloruje tło mimo `--color=never` | nie używaj `-H` poza terminalem |
| `--diff` pusty mimo zmian | zmiany dodane do indeksu | `git diff --cached` / `delta` |
| `error: unexpected argument '--help'` przy `bat cache --help` | podpolecenie nie ma pomocy | `bat cache --build`/`--clear` z opcjami z tej sekcji |
| Nieznana składnia przy `-m` | podano rozszerzenie zamiast nazwy | nazwa z `bat -L` |
| Wolno na dużym pliku z kolorami | analiza składni całego pliku | bez kolorów, `sed -n`, `head` |
| Binarny śmietnik w potoku | bat przepuszcza bajty | `file`, `--decorations=always`, `xxd` |

## 9. Checklista

- [ ] W potoku i w pracy agenta: `bat -n -r A:B` (numery), resztę zostawiam cat/sed.
- [ ] Przy kopiowaniu wcięć: `--tabs=0` albo bez numerów.
- [ ] Do raportów bez kodów ANSI: `--color=never`, bez `-H`.
- [ ] Język stdin podany `-l` lub `--file-name`.
- [ ] Konfiguracja przez `BAT_CONFIG_PATH`, własne składnie przez `BAT_CACHE_PATH` w `$TMPDIR`/projekcie.
- [ ] Zmiany git: `bat --diff` dla orientacji, `delta` do przeglądu treści zmian.
- [ ] Zgłoszenia linterów pokazuję z kontekstem pętlą z przepisu 18, zamiast całych plików.
- [ ] Nieznane pliki: najpierw `file`, dopiero potem bat (binaria w potoku przechodzą bez ostrzeżenia).

## 10. Ścieżka nauki

1. **Start:** przepisy 1 i 4 — zakresy linii z numerami przy błędach.
2. **Potok vs terminal:** przepisy 2 i 3 — kiedy bat jest cat-em, a kiedy dekoruje.
3. **Diagnostyka tekstu:** przepis 6 — znaki niewidoczne; przepis 13 — kody ANSI.
4. **Git:** przepis 5 — znaczniki zmian i ich ograniczenia.
5. **Dopasowanie:** przepisy 7, 8, 11 — języki, mapowania, konfiguracja.
6. **Zaawansowane:** przepis 12 (własna składnia), przepis 14 (fzf, pager, man), dobór motywu
   `--list-themes` dla prezentacji kodu.

## 11. Licencja

bat — licencja **MIT lub Apache-2.0** do wyboru (pliki `LICENSE-MIT`, `LICENSE-APACHE` obok binarki);
swobodne użycie komercyjne. Licencje wbudowanych składni i motywów: `bat --acknowledgements`.
