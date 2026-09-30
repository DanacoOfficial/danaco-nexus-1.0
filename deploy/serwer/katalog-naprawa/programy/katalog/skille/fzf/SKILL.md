---
name: fzf
description: >-
  fzf 0.74.4 — wyszukiwanie rozmyte w dowolnej liście (pliki, gałęzie git, historia, wiersze
  raportów). Dla agenta najważniejszy jest tryb bez interfejsu --filter — ranking dopasowań po
  przybliżonej nazwie, składnia rozszerzona (^początek, koniec$, 'dokładnie, !wyklucz, lub |), pola
  --nth/--accept-nth, kod 1 przy braku dopasowań; dla człowieka interaktywny wybór z podglądem
  i skróty powłoki. Użyj, gdy znasz nazwę tylko w przybliżeniu („coś z kosz i rabat”), gdy trzeba
  wybrać plik lub gałąź w skrypcie albo przefiltrować długą listę. Treść plików — rg; szukanie plików — fd.
---

# fzf — wyszukiwanie rozmyte w listach

## 1. Do czego służy i kiedy sięgać

fzf czyta listę wierszy (ze stdin albo z własnego przeglądania katalogu) i porządkuje je według
dopasowania rozmytego do zapytania: litery zapytania muszą wystąpić w wierszu w tej kolejności, ale
nie muszą stać obok siebie. `krab` pasuje do `internal/kosz/rabat_kwotowy.go` i do
`src/koszyk/rabat.go`. Wynik jest posortowany od najlepszego dopasowania.

Dwa tryby:
- **`--filter ZAPYTANIE`** (albo `-f`) — bez interfejsu: wypisuje dopasowane wiersze i kończy
  działanie. To tryb dla agenta i skryptów; działa bez terminala;
- **interaktywny** (bez `--filter`) — okno wyboru w terminalu z podglądem, wielokrotnym wyborem,
  skrótami. Wymaga TTY; w sesji agenta kończy się `inappropriate ioctl for device` (kod 2), chyba że
  wynik jest przesądzony przez `-1`/`-0` (przepis 9).

Kiedy sięgać:
- znasz nazwę pliku, funkcji lub klienta tylko w przybliżeniu;
- trzeba wybrać jeden element z długiej listy w skrypcie (`… | fzf --filter … | head -1`);
- filtrujesz listę po kilku kawałkach naraz, z wykluczeniami, bez pisania wyrażenia regularnego.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Co robi | Kiedy zamiast fzf |
|---|---|---|
| `rg` (ripgrep) | szuka **w treści** plików wyrażeniami regularnymi | szukasz tekstu wewnątrz plików |
| `fd` | **znajduje pliki** po nazwie/rozszerzeniu/typie, szybko | potrzebujesz listy plików — fd często jest wejściem dla fzf |
| `grep`/`rg` na liście | dopasowanie dokładne lub regex | wzorzec jest znany dokładnie |
| `fzf` | **ranking** dopasowań przybliżonych, składnia rozszerzona, pola | nazwa znana w przybliżeniu, wiele kawałków, wykluczenia |
| `gron \| grep` | płaskie ścieżki JSON do przeszukania | szukanie pola w JSON |

Na liście 700 632 ścieżek fzf znalazł i posortował dopasowania `bramka glowny` w 0,07 s; dokładne
`rg -c bramka` na tej samej liście — 0,01 s. Gdy wiesz, czego szukasz, `rg` jest prostszy i szybszy;
fzf wygrywa, gdy nie wiesz dokładnie.

### Współpraca z `bramka`

`bramka` nie korzysta z fzf. fzf przydaje się obok niej do **wybrania, co uruchomić**: pliku testu
do `pytest`, pakietu do `gotestsum`, gałęzi do porównania w `bramka --od REV`. Tryb ciągły
`bramka --czuwaj` używa `watchexec`, nie fzf.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `fzf` → `/danaco/programy/bin/fzf` → `/danaco/programy/kod/narzedzia/fzf/fzf` |
| Wersja | `0.74.4 (a140afeb)` |
| Źródło | plik `ZRODLO`: `fzf-0.74.4-linux_amd64.tar.gz` z wydań GitHub |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "fzf"`, wywołanie `fd -t f \| fzf --filter 'kosz rab'` |
| Integracja z powłoką | `fzf --bash` wypisuje skrypt (939 linii) z klawiszami i uzupełnianiem; nic nie jest instalowane w `~` |

## 3. Pliki tymczasowe i konfiguracja

- fzf nie ma cache. Plik historii zapytań powstaje tylko z `--history=PLIK` — trzymaj go w
  `$XDG_CACHE_HOME` lub `$TMPDIR`, nie w repozytorium; do `~` konto i tak nie zapisze nowego pliku.
- Listy robocze (np. wynik `fd` do wielokrotnego filtrowania) zapisuj w `$TMPDIR` =
  `/danaco/cache/konta/$USER/tmp`.
- Zmienne: `FZF_DEFAULT_OPTS` (domyślne opcje — działają **także** w `--filter`, sprawdzone:
  `FZF_DEFAULT_OPTS='--exact'` zmienił wynik `krab` na brak dopasowań), `FZF_DEFAULT_OPTS_FILE`,
  `FZF_DEFAULT_COMMAND` (źródło listy, gdy stdin jest terminalem), `FZF_API_KEY` (dla `--listen`).
  W skryptach czyść je, jeśli wynik ma być powtarzalny: `FZF_DEFAULT_OPTS= fzf --filter …`.

## 4. Składnia zapytań (tryb rozszerzony, domyślny)

| Zapis | Znaczenie | Przykład (sprawdzony na liście próbnej) |
|---|---|---|
| `kosz rab` | wszystkie kawałki (AND), każdy rozmyty | `src/koszyk/rabat.go`, `src/koszyk/rabat_test.go`, `internal/kosz/rabat_kwotowy.go` |
| `'rabat` | dokładny podciąg | także `docs/rabaty-i-promocje.md` |
| `^src` | wiersz zaczyna się od | tylko ścieżki `src/…` |
| `.go$` | wiersz kończy się na | tylko pliki `.go` |
| `!_test` | wyklucz zawierające | bez plików testów |
| `csv \| xml` | alternatywa (OR) | `eksport_csv.go`, `eksport_xml.go` |
| `^src .go$ !_test` | kombinacja | `rabat.go`, `eksport_csv.go`, `eksport_xml.go` |
| `'kosz` z `-e` | tryb dokładny dla całego zapytania | `-e` wyłącza rozmytość |

Wielkość liter: domyślnie `--smart-case` (zapytanie małymi literami — bez rozróżniania; z wielką
literą — z rozróżnieniem); `-i`/`+i` wymuszają. **Polskie znaki:** fzf normalizuje litery łacińskie,
więc `zolta` znajduje `Żółta faktura zaległa.pdf`; `--literal` wyłącza normalizację (wtedy brak
dopasowania, kod 1).

## 5. Pełny przegląd opcji (najważniejsze grupy z `fzf --help`)

| Grupa | Opcje |
|---|---|
| Wyszukiwanie | `-e/--exact`, `+x/--no-extended`, `-i`, `+i`, `--smart-case`, `--scheme=default\|path\|history`, `--literal`, `--tiebreak=length\|chunk\|pathname\|begin\|end\|index`, `+s/--no-sort`, `--tail=N`, `--disabled` |
| Pola | `-d/--delimiter REGEX`, `-n/--nth` (gdzie szukać), `--with-nth` (co pokazać), `--accept-nth` (co wypisać), zakresy `1..3`, `-1` (ostatnie pole) |
| Wejście/wyjście | `--read0`, `--print0`, `--ansi`, `--sync`, `--print-query`, `--expect=KLAWISZE` |
| Skrypty | `-f/--filter`, `-q/--query`, `-1/--select-1`, `-0/--exit-0` |
| Wybór | `-m/--multi[=MAX]`, `--track`, `--tac`, `--cycle` |
| Wygląd | `--height`, `--layout=reverse`, `--border`, `--style=minimal\|full`, `--color`, `--no-color`, `--prompt`, `--header`, `--header-lines=N`, `--footer`, `--info` |
| Podgląd | `--preview=POLECENIE` (`{}` = bieżący wiersz), `--preview-window=right:60%,wrap` |
| Akcje | `--bind 'klawisz:akcja'` (np. `enter:become(vim {})`, `ctrl-r:reload(…)`, `change:reload(…)`) |
| Przeglądanie | `--walker=file,dir,follow,hidden`, `--walker-root`, `--walker-skip` (domyślnie `.git,node_modules`) |
| Zaawansowane | `--listen[=PORT\|ŚCIEŻKA.sock]` (serwer HTTP do sterowania), `--with-shell`, `--history`, `--popup`/`--tmux` |
| Powłoka | `--bash`, `--zsh`, `--fish`, `--nushell` |

**Kody wyjścia (sprawdzone):** 0 — są dopasowania; 1 — brak dopasowań; 2 — błąd (np. `unknown option:
--nieznana`, brak TTY w trybie interaktywnym); 130 — przerwanie przez użytkownika (Ctrl-C/Esc w
trybie interaktywnym).

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

Lista próbna `$TMPDIR/fzf/lista.txt`: `src/koszyk/rabat.go`, `src/koszyk/rabat_test.go`,
`src/faktury/eksport_csv.go`, `src/faktury/eksport_xml.go`, `docs/rabaty-i-promocje.md`,
`internal/kosz/rabat_kwotowy.go`, `Żółta faktura zaległa.pdf`, `README.md`.

### Przepis 1. Plik po przybliżonej nazwie
```bash
fd -t f . src internal docs | fzf --filter 'kosz rab'
# src/koszyk/rabat.go
# src/koszyk/rabat_test.go
# internal/kosz/rabat_kwotowy.go
fd -t f . | fzf --filter 'kosz rab' | head -1     # najlepsze dopasowanie
```

### Przepis 2. Zawężanie bez wyrażeń regularnych
```bash
fzf --filter "^src .go\$ !_test" < lista.txt      # kod Go w src bez testów
fzf --filter "csv | xml" < lista.txt              # jedno albo drugie
fzf --filter "'rabat" < lista.txt                 # dokładnie „rabat” gdziekolwiek
```
W podwójnym cudzysłowie powłoki pamiętaj o `\$`; w pojedynczym — `'` wewnątrz zapytania trzeba
zapisać jako `'\''` albo użyć cudzysłowu podwójnego.

### Przepis 3. Sprawdzenie, czy coś pasuje (kod wyjścia)
```bash
if fzf --filter 'rabat' < lista.txt > /dev/null; then echo "jest"; fi
fzf --filter 'qqq' < lista.txt; echo $?          # 1 — brak dopasowań
```

### Przepis 4. Tabela z polami — szukaj w jednej kolumnie, wypisz inną
```bash
printf 'PL1234\tKowalski Jan\tWarszawa\nPL5678\tNowak Anna\tKraków\nDE0001\tMüller Hans\tBerlin\n' > klienci.tsv
fzf -d '\t' --nth 2 --filter 'nowak' < klienci.tsv                 # PL5678	Nowak Anna	Kraków
fzf -d '\t' --nth 2 --accept-nth 1 --filter 'nowak' < klienci.tsv  # PL5678
fzf -d '\t' --nth 2 --filter 'PL' < klienci.tsv | wc -l            # 0 — kolumna 2 nie zawiera „PL”
fzf -d '\t' --nth 1 --filter 'PL' < klienci.tsv | wc -l            # 2
```
`--nth` ogranicza dopasowanie do pól, `--accept-nth` wybiera pola do wypisania, `--with-nth` zmienia
tylko wyświetlanie w trybie interaktywnym (w `--filter` wypisywany jest cały oryginalny wiersz —
sprawdzone). Domyślny separator to białe znaki jak w AWK; `-d` przyjmuje wyrażenie regularne.

### Przepis 5. Polskie nazwy bez polskiej klawiatury
```bash
fzf --filter 'zolta' < lista.txt                 # Żółta faktura zaległa.pdf
fzf --literal --filter 'zolta' < lista.txt; echo $?   # brak, 1
```

### Przepis 6. Kolejność wyników
```bash
fzf --filter 'rab' < lista.txt                   # według dopasowania, remis: krótszy wiersz (length)
fzf --no-sort --filter 'rab' < lista.txt         # kolejność wejścia (np. od najnowszych z git log)
fzf --tiebreak=index --filter 'rab' < lista.txt  # remis: kolejność wejścia
fzf --scheme=path --filter 'rabat' < lista.txt   # punktacja pod ścieżki (liczą się nazwy plików)
fzf --scheme=history --filter 'deploy' < historia.txt
```
`--no-sort` jest właściwe, gdy wejście jest już uporządkowane (commity, logi, historia poleceń).

### Przepis 7. Gałąź lub commit git po fragmencie
```bash
git branch --format='%(refname:short)' | fzf --filter 'rabat' | head -1
git log --oneline -200 | fzf --no-sort --filter 'faktur csv' | head -5
git log --oneline -200 | fzf --no-sort --filter 'faktur csv' --accept-nth 1 | head -1   # sam skrót SHA
```

### Przepis 8. Nazwy z odstępami i znakami specjalnymi
```bash
fd -t f -0 . | fzf --read0 --print0 --filter 'faktura' | xargs -0 -r ls -l
printf 'a b\0c d\0' | fzf --read0 --print0 --filter 'c' | od -c     # c   d  \0
```
Separator NUL chroni przed rozbiciem nazw z odstępami (jak `Żółta faktura zaległa.pdf`).

### Przepis 9. Skrypt, który zapyta człowieka tylko, gdy trzeba
```bash
plik=$(fzf -1 -0 -q README < lista.txt)    # jedno dopasowanie → wybrane bez okna (kod 0)
fzf -0 -q qqq < lista.txt; echo $?         # brak dopasowań → od razu kod 1, bez okna
fzf -q rab < lista.txt                     # wiele dopasowań → okno; bez TTY: „inappropriate ioctl for device”, kod 2
```
W sesji agenta używaj `--filter`; `-1`/`-0` przydają się w skryptach uruchamianych także przez ludzi.

### Przepis 10. Duże listy
```bash
fd -t f . /danaco/programy/kod > "$TMPDIR/pliki.txt"      # 700 632 ścieżek w 2,5 s
fzf --filter 'bramka glowny' < "$TMPDIR/pliki.txt" | head -3
# /danaco/programy/kod/bramka/bramka/glowny.py na pierwszym miejscu, 0,07 s
fzf --filter 'bramka glowny' --no-sort < "$TMPDIR/pliki.txt" | wc -l     # 2195 dopasowań, 0,16 s
```
Rozmyte dopasowanie jest hojne (2195 trafień) — dopisz kolejne kawałki albo `'`/`^`/`$`, żeby zawęzić.

### Przepis 11. Wybór testu do uruchomienia
```bash
fd -e py -g 'test_*.py' tests | fzf --filter 'rabat' | head -1 | xargs -r pytest -q
go list ./... | fzf --filter 'koszyk' | head -1 | xargs -r gotestsum --
```

### Przepis 12. Interaktywnie (dla człowieka w terminalu)
```bash
fd -t f | fzf --preview 'bat --color=always --style=numbers --line-range :200 {}' --preview-window 'right:60%'
git branch | fzf --height 40% --layout reverse | xargs git switch
fzf -m --bind 'ctrl-a:select-all' < lista.txt          # wielokrotny wybór Tab, wszystko Ctrl-A
eval "$(fzf --bash)"                                    # Ctrl-T pliki, Ctrl-R historia, Alt-C katalogi, **<Tab>
```
`--bind 'enter:become(vim {})'` zastępuje fzf wybranym poleceniem. `--listen` uruchamia serwer HTTP
do sterowania z zewnątrz (z kluczem `FZF_API_KEY`) — rzadko potrzebne.

### Przepis 13. „Czy chodziło o…” — nazwa programu lub skilla z literówką
```bash
ls /danaco/programy/bin | fzf --filter 'mdlint' | head -3                 # markdownlint-cli2
ls /danaco/programy/katalog/skille | fzf --filter 'ffmpg' | head -3       # ffmpeg-9
ls /danaco/programy/bin | fzf --filter 'imgmagic' | head -3               # (nic)
```
Litery zapytania muszą występować w tej samej kolejności: `mdlint` pasuje do
**m**arkdownlint-cli2 → m-d-l-i-n-t po kolei, a `imgmagic` do `magick` nie (brak `i`, `g` przed `m`).
Przy pomyłkach w kolejności liter lepiej podać krótsze kawałki: `mag ick`.

### Przepis 14. Zapytanie w wyniku i wiersze nagłówka
```bash
fzf --print-query --filter 'rab' < lista.txt | head -2
# rab                       ← pierwszy wiersz to zapytanie
# src/koszyk/rabat.go
printf 'KOD	NAZWA
PL1	Kowalski
PL2	Nowak
' | fzf --header-lines=1 --filter 'nowak'
# PL2	Nowak                ← nagłówek nie bierze udziału w dopasowaniu i nie jest wypisywany
```
`--print-query` przydaje się, gdy skrypt ma odróżnić „brak wyniku” od „wynik dla zapytania X”
(np. w pętli po wielu zapytaniach zapisywanych do jednego pliku). W trybie `--filter` opcja `--tac`
nie odwraca kolejności wyniku (sprawdzone) — odwróć wejście `tac`, jeśli trzeba.

### Przepis 15. Trafienia `rg` — szukaj w treści linii, wypisz „plik:linia”
```bash
rg -n 'Faktura|faktura' faktura/ | fzf -d ':' --nth 3.. --filter 'oplac'
# faktura/faktura.go:21:func (x *Faktura) Oplac() { x.Zaplacona = true }
rg -n 'Faktura|faktura' faktura/ | fzf -d ':' --nth 3.. --accept-nth 1,2 --filter 'oplac'
# faktura/faktura.go:21          ← pola połączone separatorem, gotowe dla edytora lub `bat -r 21:21`
```
`--nth 3..` (od trzeciego pola do końca) wyklucza z dopasowania ścieżkę i numer linii, więc zapytanie
dotyczy tylko kodu. Uwaga: `rg` na **jednym** pliku nie wypisuje nazwy pliku — wtedy pola to
`linia:tekst` i trzeba użyć `--nth 2..`.

### Przepis 16. Dopasowanie tylko do nazwy pliku, nie do katalogów
```bash
fzf -d '/' --nth -1 --filter 'kosz' < lista.txt; echo $?     # 1 — „kosz” jest tylko w nazwach katalogów
fzf -d '/' --nth -1 --filter 'rabat' < lista.txt             # rabat.go, rabat_test.go, rabaty-i-promocje.md
```
`-1` to ostatnie pole; `--scheme=path` daje podobny efekt w punktacji, ale nie wyklucza katalogów.

### Przepis 17. Gotowe funkcje powłoki do skryptów
```bash
# najblizszy ZAPYTANIE [KATALOG] — najlepiej pasujący plik albo kod 1
najblizszy() {
  local q=$1 d=${2:-.}
  fd -t f . "$d" | FZF_DEFAULT_OPTS= fzf --scheme=path --filter "$q" | head -1 | grep .
}
# kandydaci ZAPYTANIE — do 5 propozycji programów z /danaco/programy/bin
kandydaci() { ls /danaco/programy/bin | FZF_DEFAULT_OPTS= fzf --filter "$1" | head -5; }
```
Sprawdzone: `najblizszy 'fakt test' "$TMPDIR/proba-sc"` → `…/faktura/faktura_test.go` (kod 0),
`najblizszy 'qqqq' …` → kod 1 (dzięki `grep .`, bo sam `head` zawsze kończy się sukcesem);
`kandydaci 'trfhg'` → `trufflehog`, `kandydaci 'yamlnt'` → `yamllint`. `FZF_DEFAULT_OPTS=` odcina
ustawienia z sesji użytkownika, więc funkcja działa tak samo u każdego.

### Przepis 18. Rejestr faktur w CSV — filtr po kilku kolumnach
```bash
# faktury.csv: FV/2026/001;Kowalski;1230,00;zapłacona  FV/2026/002;Nowak;99,90;zaległa  FV/2026/003;Wiśniewska;4500,00;zaległa
fzf -d ';' --nth 4 --filter "'zaległa" < faktury.csv                        # dwie zaległe
fzf -d ';' --nth 2,4 --filter 'wisn zaleg' --accept-nth 1,3 < faktury.csv  # FV/2026/003;4500,00
fzf -d '[;/]' --nth 3 --filter '^002' < faktury.csv                        # separator jako regex: pole 3 = numer
```
Kawałki zapytania mogą trafiać w różne kolumny z listy `--nth` (tu nazwisko i status), a `-d` jako
wyrażenie regularne pozwala rozciąć także numer faktury. Do obliczeń (sumy, filtry liczbowe) użyj
`duckdb` albo `awk` — fzf porównuje tekst, nie liczby.

## 6a. Jak fzf ocenia dopasowania (praktycznie)

- Zapytanie jest dzielone na kawałki po spacji; każdy musi pasować (AND), wynik to suma ocen.
- Wyżej są dopasowania zwarte (litery obok siebie), na początku słowa i po separatorze (`/`, `_`, `-`,
  wielka litera w camelCase) — dlatego `krab` stawia `internal/kosz/rabat_kwotowy.go` nad dłuższymi
  ścieżkami, a `bramka glowny` wynosi `…/bramka/bramka/glowny.py` na pierwsze miejsce spośród 2195 trafień.
- Przy równej ocenie decyduje `--tiebreak` (domyślnie krótszy wiersz).
- `--scheme=path` premiuje dopasowania w nazwie pliku (ostatni człon ścieżki), `--scheme=history`
  — kolejność wejścia (świeższe wyżej, gdy lista jest chronologiczna).
- Dopasowania dokładne (`'…`, `^`, `$`) nie są rozmyte, ale nadal wpływają na ocenę.

## 7. Integracja z innymi programami serwera

- **`fd`** — źródło listy plików (szybsze od `find`, domyślnie pomija `.gitignore`).
- **`rg`** — źródło listy trafień: `rg -n 'TODO' | fzf --filter 'faktur'` (plik:linia:tekst, pola
  `-d ':'`), albo `rg --files | fzf --filter …`.
- **`bat`** — podgląd w trybie interaktywnym (przepis 12).
- **`git`**, **`lazygit`** — gałęzie, commity, pliki zmienione (`git diff --name-only | fzf --filter …`).
- **`jq`**, **`gron`** — spłaszczone dane JSON jako lista do filtrowania.
- **`gotestsum`**, **`pytest`**, **`bats`** — wybór testu (przepis 11).
- **`direnv`** — nie ma związku z fzf, ale oba działają w powłoce człowieka; w skryptach agenta
  zawsze jawne ścieżki i `--filter`.

## 8. Wydajność

- 700 tys. wierszy: dopasowanie i sortowanie w ułamku sekundy (0,07–0,16 s); ograniczeniem jest
  zwykle wygenerowanie listy (`fd` 2,5 s po `/danaco/programy/kod`).
- `--tail=N` trzyma w pamięci tylko ostatnie N wierszy (strumienie logów).
- `--no-sort` jest szybszy przy bardzo dużych listach, gdy kolejność wejścia wystarcza.
- `--sync` przy filtrach wieloetapowych czeka na pełne wejście przed wyszukaniem.
- Wynik zapisany raz do `$TMPDIR` i filtrowany wielokrotnie jest tańszy niż ponowne `fd`.

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `inappropriate ioctl for device`, kod 2 | tryb interaktywny bez terminala | `--filter` (lub `-1`/`-0`) |
| Za dużo trafień | dopasowanie rozmyte | więcej kawałków, `'dokładne`, `^`, `$`, `!`, albo `-e` |
| Brak trafień, choć „powinno” | `--literal`, `-e`, `+i` albo `FZF_DEFAULT_OPTS` z sesji | `FZF_DEFAULT_OPTS= fzf --filter …`; sprawdź flagi |
| Wynik inny niż u kolegi | inne `FZF_DEFAULT_OPTS` | w skryptach czyść zmienną |
| Nazwy z odstępami rozbite w `xargs` | separator nowej linii | `fd -0` + `--read0 --print0` + `xargs -0` |
| Szukanie w kolumnie nie działa | brak `-d` dla TSV/CSV | `-d '\t'` lub `-d ','` |
| `$` w zapytaniu znika | rozwinięcie powłoki w `"…"` | `\$` albo apostrofy |
| `unknown option` | literówka w opcji | `fzf --help`, kod 2 |
| Kolejność „dziwna” przy logach | sortowanie po trafności | `--no-sort` |

## 10. Checklista

- [ ] W sesji agenta zawsze `--filter` (lub `-1 -0`), nigdy goły tryb interaktywny.
- [ ] Wejście z `fd`/`rg`/`git`; przy nazwach ze spacjami NUL (`-0`, `--read0`, `--print0`).
- [ ] Zapytanie zawężone składnią rozszerzoną; sprawdzony kod wyjścia (0/1/2).
- [ ] Tabele: `-d`, `--nth`, `--accept-nth`.
- [ ] Listy już uporządkowane: `--no-sort`.
- [ ] Skrypty powtarzalne: `FZF_DEFAULT_OPTS=` przed wywołaniem.
- [ ] Pliki historii i list roboczych w `$TMPDIR`/`$XDG_CACHE_HOME`.

## 11. Ścieżka nauki

1. **Start:** przepis 1 — rozmyte dopasowanie i ranking na prawdziwej liście plików.
2. **Składnia:** sekcja 4 i przepis 2 — `'`, `^`, `$`, `!`, `|`, kombinacje.
3. **Skrypty:** przepisy 3, 8, 9 — kody wyjścia, NUL, `-1`/`-0`.
4. **Dane tabelaryczne:** przepis 4 — pola i separatory.
5. **Git i testy:** przepisy 7 i 11 — praca z repozytorium i wybór testu.
6. **Dla ludzi:** przepis 12 — podgląd z `bat`, skróty powłoki, `--bind`.
7. **Zaawansowane:** `--scheme`, `--tiebreak`, `--listen`, akcje `reload`/`become` przy dynamicznych
   listach (np. `change:reload(rg -n {q})` do wyszukiwania na żywo).

## 12. Licencja

fzf — licencja **MIT**; swobodne użycie komercyjne.
