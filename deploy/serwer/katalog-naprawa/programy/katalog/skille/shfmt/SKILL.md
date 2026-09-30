---
name: shfmt
description: Formatuje i sprawdza styl skryptów powłoki (bash, sh/POSIX, mksh, bats) na serwerze Danaco — spójne wcięcia, ujednolicone `then`/`do` w tej samej linii, normalizacja przekierowań i operatorów. Sięgaj po ten skill zawsze, gdy trzeba doprowadzić do porządku skrypt `.sh`/`.bash` przed commitem, sprawdzić w CI/pre-commit czy repozytorium jest sformatowane (`shfmt -l`), pokazać różnicę stylu (`shfmt -d`) albo zweryfikować, że wygenerowany przez agenta skrypt powłoki jest czytelny i spójny z resztą repo. Nie zajmuje się błędami logicznymi ani bezpieczeństwem skryptu — do tego `shellcheck` (osobny skill), z którym `shfmt` zwykle łączy się w jeden krok kontroli jakości.
---

# shfmt — formater skryptów powłoki na serwerze Danaco

## 1. Do czego służy, kiedy sięgać, a kiedy nie

`shfmt` to formater kodu powłoki (bash, POSIX `sh`, `mksh`, `bats`, a od nowszych wersji także `zsh`)
napisany w Go, oparty na parserze `mvdan/sh`. Robi dla skryptów `.sh` to, co `gofmt` dla Go albo
`ruff format` dla Pythona: bierze plik, parsuje go do drzewa składni (można je obejrzeć przez
`shfmt --to-json`) i wypisuje ponownie w jednej, deterministycznej postaci — niezależnie od tego, jak
niechlujnie ktoś (albo agent) napisał wejście. W rejestrze programów serwera Danaco ma znacznik
`obowiazkowy_dla: ["kod"]`, więc każdy skrypt powłoki trafiający do repozytorium powinien przez niego
przejść, tak jak każdy plik `.svg` przez `svgo`.

Mocne strony na tym serwerze:

- Deterministyczny i bezstanowy — ten sam plik wejściowy zawsze daje ten sam wynik, na każdej maszynie.
- Rozumie prawdziwą składnię powłoki (parsuje, nie robi regexów), więc bezpiecznie normalizuje wcięcia
  wewnątrz `case`, tu-dokumentów (`<<EOF`), podstawień `$(...)`, tablic i funkcji, a treści danych
  (heredoc) nie tyka (przepis 21).
- Tryby tylko-sprawdzenia (`-l`, `-d`) bez modyfikacji plików, z kodem wyjścia `1` przy różnicy —
  wprost do CI i haków gita (`lefthook`, przepis 23).
- Bardzo szybki: statyczna binarka Go bez sieci i bez modeli — 500 skryptów sprawdza w 0,02 s
  (sekcja 7), więc można go uruchamiać przy każdym commicie bez odczuwalnego opóźnienia.
- Czyta `.editorconfig` (sekcja `[*.sh]`), więc dziedziczy `indent_style`/`indent_size` z reguł
  repozytorium zamiast wymagać flag w każdym wywołaniu (przepis 19).

Kiedy NIE używać — i czym to zrobić zamiast `shfmt`:

| Sytuacja | Zamiast `shfmt` | Dlaczego |
|---|---|---|
| Błędy logiczne, niezacytowane zmienne, `useless cat`, pułapki `$?`, `SC2086` | `shellcheck` 0.11.0 (osobny skill) | `shfmt` formatuje składnię, nie analizuje logiki ani bezpieczeństwa — nie zgłasza żadnych ostrzeżeń o jakości kodu |
| Formatowanie JS/TS, CSS, JSON, YAML, Markdown | `prettier` | `prettier` **nie obsługuje powłoki**; `shfmt` jest jego odpowiednikiem dokładnie dla skryptów shell |
| Formatowanie Go / Pythona / Rusta | `gofmt` / `ruff format` / `rustfmt` (wywołuje je `bramka`) | `shfmt` obsługuje wyłącznie dialekty powłoki |
| Sprawdzenie realnej zgodności z POSIX `sh` | `shellcheck -s sh` | `shfmt -p` akceptuje część bashizmów (np. `[[ ]]`), więc **nie jest** walidatorem POSIX (przepis 15) |
| Uruchomienie i test skryptu | wykonanie / `bats` | `shfmt` to czysto tekstowa transformacja składni, nie interpreter |
| Naprawa błędu składniowego | ręcznie / edytor | plik z błędem składni `shfmt` odmawia formatować (przepis 16) — sam nie naprawia niepoprawnej składni |
| Formatowanie bloków ```` ```bash ```` w pliku `.md` | brak (nie rób tego) | `shfmt` **nie rozumie Markdowna** i uszkadza plik `.md` (przepis 22) |

## 2. Ścieżki na serwerze

| Element | Wartość (sprawdzone 29.09.2026) |
|---|---|
| Polecenie | `shfmt` → `/danaco/programy/kod/narzedzia/shfmt/shfmt` |
| Obecność w PATH | katalog `/danaco/programy/kod/narzedzia/shfmt` jest wprost w `PATH` (przez `sciezki.sh`); `command -v shfmt` zwraca pełną ścieżkę binarki, **nie** nakładka `bin/shfmt` |
| **Brak nakładki** | `bin/shfmt` w katalogu programów Danaco **nie istnieje** (`No such file or directory`) — jak `svgo`, a inaczej niż `bramka`, `lefthook` czy `git-lfs`; shfmt nie ma i nie potrzebuje nakładki, bo nic nie pisze do `~` |
| Wersja | `shfmt --version` → **v3.14.1** |
| Binarka | statyczny plik Go, **3 571 872 B (~3,4 MB)**, bez zależności bibliotecznych |
| Podręcznik `man` | **brak** (`man shfmt` → „Brak podręcznika dla shfmt”); pomoc tylko przez `shfmt --help`, choć jego stopka odsyła do `man shfmt` |
| README w katalogu | `/danaco/programy/kod/narzedzia/shfmt/README.md` (308 B) — generyczny szablon; **błędnie** każe „uruchamiać z `/danaco/programy/bin`”: takiej nakładki nie ma, ignoruj tę wskazówkę |
| Wpis w rejestrze | `/danaco/programy/katalog/rejestr/kod.json`, `"polecenie": "shfmt"`, `"skill": "shfmt"`, `"dzial": "kod"`, `"obowiazkowy_dla": ["kod"]`, `"status": "dziala"`, `"zweryfikowano": "2026-09-29"` |
| Wywołanie z rejestru | `shfmt -i 2 -ci -l -w skrypty/` |
| Próba z rejestru | `echo 'if true;then echo a;fi' | shfmt >/dev/null 2>&1` (kod wyjścia `0`; przepis 1) |
| Konfiguracja | brak globalnej; jedyne czytane wejście to `.editorconfig` w drzewie projektu (sekcja `[*.sh]`) |

W skryptach i przepisach poniżej używaj samej nazwy `shfmt` — jest w `PATH`. Uwaga na uboższe sesje
(np. cron albo migawka środowiska serwera aplikacji): jeśli `shfmt` nie jest widoczne, wczytaj
ścieżki: `. /danaco/programy/katalog/sciezki.sh`.

## 3. Pliki tymczasowe i cache ($TMPDIR)

`shfmt` **nie ma żadnej pamięci podręcznej, plików tymczasowych ani stanu między uruchomieniami** i nie
łączy się z siecią. Czyta ze standardowego wejścia albo z podanych plików/katalogów, a wynik wypisuje na
standardowe wyjście albo — z flagą `-w` — nadpisuje plik wejściowy w miejscu. Nic nie zapisuje do katalogu
domowego, więc mimo że `~` (`/danaco/uzytkownik/admin`) jest zamknięty do zapisu, żadna zmienna
środowiskowa nie jest potrzebna do jego uruchomienia — to jedno z narzędzi, których migracja układu
katalogów serwera w ogóle nie dotyczy.

Jedyne wejście, jakiego `shfmt` szuka automatycznie w tle, to plik `.editorconfig` w katalogu roboczym i
katalogach nadrzędnych (przepis 19) — to nie jest cache, tylko reguły stylu projektu. Próby i pliki
robocze tego skilla trzymaj wyłącznie w `$TMPDIR` (`/danaco/cache/konta/admin/tmp`), konkretnie w
`/danaco/cache/konta/admin/tmp/skille-proby/shfmt/`. **Nigdy nie testuj w katalogu projektu**, bo `shfmt -w`
nadpisuje pliki w miejscu bez pytania i bez kopii zapasowej; pamiętaj też, że `$TMPDIR` jest czyszczony po
2 dniach, więc to dobre miejsce na próby, złe na cokolwiek, co ma przetrwać.

## 4. Przegląd opcji i podkomend

`shfmt` nie ma podkomend — to jedno polecenie z flagami. Pełny zestaw z `shfmt --help` (wersja 3.14.1),
podzielony jak w pomocy narzędzia.

Tryby pracy i wybór plików:

| Flaga | Działanie |
|---|---|
| (bez flag, plik) | wypisz sformatowaną wersję na **stdout** (podgląd, bez zmiany pliku) |
| (bez argumentu albo `-`) | czytaj **stdin**, pisz sformatowany wynik na **stdout** (potok) |
| (argument-katalog) | rekurencyjnie znajdź i przetwórz wszystkie skrypty powłoki w drzewie |
| `-w`, `--write` | zapisz wynik **w miejscu** zamiast na stdout |
| `-d`, `--diff` | zakończ błędem i pokaż `diff`, gdy formatowanie się różni (kod `1`) |
| `-l`, `--list` | zakończ błędem i wypisz **listę plików** o innym formatowaniu (kod `1`); `-l=0` rozdziela ścieżki znakiem NUL (do `xargs -0`) |
| `-f`, `--find` | zamiast formatować, wypisz ścieżki znalezionych plików powłoki; `-f=0` rozdziela je NUL-em |
| `--detect str` | jak wykrywać pliki powłoki przy chodzeniu po katalogu: `default`, `exec`, `all` |
| `--filename str` | nazwa dla wejścia ze stdin (do komunikatów błędów i dopasowania `.editorconfig`) |
| `--apply-ignore` | zawsze stosuj reguły `ignore` z `.editorconfig` |

Opcje parsera:

| Flaga | Działanie |
|---|---|
| `-ln`, `--language-dialect str` | dialekt: `bash`/`posix`/`mksh`/`bats`/`zsh`, domyślnie `auto` (z shebangu i rozszerzenia) |
| `-p`, `--posix` | skrót dla `-ln posix` |
| `-s`, `--simplify` | uprość kod (drobne, bezpieczne przekształcenia — przepis 12) |

Opcje wypisywania (stylu):

| Flaga | Działanie |
|---|---|
| `-i`, `--indent uint` | szerokość wcięcia: `0` = tabulator (domyślnie), `>0` = liczba spacji |
| `-bn`, `--binary-next-line` | operatory `&&`, `\|\|`, `\|` mogą zaczynać linię (przepis 10) |
| `-ci`, `--case-indent` | gałęzie `case` będą dodatkowo wcięte (przepis 8) |
| `-sr`, `--space-redirects` | po operatorze przekierowania stawiaj spację (przepis 9) |
| `-kp`, `--keep-padding` | zachowaj ręczne wyrównanie kolumnowe (przepis 14) |
| `-fn`, `--func-next-line` | nawias klamrowy funkcji w osobnej linii (przepis 11) |
| `-mn`, `--minify` | ścieśnij kod, usuwając komentarze i zbędne białe znaki (implikuje `-s`, przepis 13) |

Narzędzia dodatkowe: `--to-json` (wypisz drzewo składni jako typowany JSON na stdout), `--from-json`
(odczytaj drzewo z JSON na stdin), `--version`.

Dwie ważne poprawki wobec starszych opisów: flaga funkcji to zwykły przełącznik `-fn`
(`--func-next-line`), **nie** `-fn=0/1` — w 3.14.1 nie przyjmuje wartości. Dialekt `zsh` jest teraz
pełnoprawny obok `bash`/`posix`/`mksh`/`bats`. Domyślny styl bez żadnych flag to: 1 tabulator na poziom
wcięcia, `then`/`do` dosunięte do `if`/`for`/`while`, brak spacji po przekierowaniach, operator binarny
na końcu linii — sensowny, powszechny w open source układ; w Danaco trzymaj się go bez dodatkowych flag,
chyba że `.editorconfig` repozytorium mówi inaczej.

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Katalog prób: `P="$TMPDIR/skille-proby/shfmt"; mkdir -p "$P"; cd "$P"`. Plik `messy.sh` użyty w wielu
przepisach to celowo niechlujny skrypt: `if true` i `then` w osobnych liniach, `for i in 1 2 3` i `do`
w osobnych liniach, przekierowanie bez spacji (`echo hi>out.txt`) i wcięcie 4 spacjami. Linia „Wynik
próby” oznacza wywołanie faktycznie uruchomione na tym serwerze dziś; przepisy bez niej to poprawne
wzorce polecenia (oparte na opcjach z sekcji 4), nieuruchomione osobno.

### Przepis 1. Wersja i próba dostępności (dokładnie z rejestru)

```bash
shfmt --version                                   # v3.14.1
echo 'if true;then echo a;fi' | shfmt >/dev/null 2>&1; echo $?   # 0
```
Wynik próby: `--version` zwraca `v3.14.1`, a próba z rejestru kończy się kodem `0`. Bez `>/dev/null`
to samo wejście na stdout daje `if true; then echo a; fi` — shfmt zostawił konstrukcję w jednej linii
(bo tak była zapisana), tylko dodał spacje wokół `;`. Użyj tej próby w skryptach jako lekkiego testu
„czy narzędzie działa” przed przetworzeniem wsadu — czyta stdin, nie dotyka żadnego pliku.

### Przepis 2. Podgląd sformatowanej wersji na stdout (bez zmiany pliku)

```bash
shfmt messy.sh                     # wypisuje sformatowaną wersję, plik nietknięty
shfmt messy.sh | cat -A | head -3  # ^I = tabulator w wyniku
```
Wynik próby: na stdout pojawił się skrypt z wcięciami tabulatorowymi (`cat -A` pokazał `^I`), a sam
`messy.sh` na dysku pozostał bez zmian. To najbezpieczniejszy pierwszy krok na nieznanym pliku: widzisz,
co `shfmt` **by** zrobił, zanim cokolwiek nadpiszesz. Dopiero po obejrzeniu podglądu przejdź do `-w`
(przepis 6) albo do bramki `-d`/`-l` (przepisy 4–5).

### Przepis 3. Co robi styl domyślny (scalanie `then`/`do`, taby, przekierowania)

```bash
# messy.sh: 'if true' + 'then' w osobnych liniach, 'echo hi>out.txt', wcięcie 4 spacjami
shfmt messy.sh
```
Wynik próby: `if true` i `then` zostały **scalone** w `if true; then`, a `for i in 1 2 3` i `do` w
`for i in 1 2 3; do` — to celowa, kanoniczna postać shfmt (potwierdza opis z rejestru „then i do w tej
samej linii”). Wcięcie 4 spacji zamieniło się na jeden tabulator, a `echo hi>out.txt` na
`echo hi >out.txt` — czyli **spacja przed** operatorem przekierowania, ale **nie po** nim (to zmienia
dopiero `-sr`, przepis 9). Zero utraty treści: zmienił się wyłącznie układ i białe znaki, żadna komenda
nie zniknęła.

### Przepis 4. Bramka: różnica formatu i kod wyjścia (`-d`)

```bash
shfmt -d messy.sh; echo "exit=$?"
```
Wynik próby: dla niesformatowanego pliku `shfmt` wypisał nagłówek `diff messy.sh.orig messy.sh` i pełną
różnicę uniwersalną, kończąc kodem `exit=1`. Po sformatowaniu tego samego pliku (`-w`) ponowne `-d` dało
pusty wynik i `exit=0`. To podstawowa bramka CI: kod `0` = plik zgodny ze stylem, `1` = wymaga
formatowania (albo ma błąd składni — odróżnij po treści: różnica ma nagłówek `diff`, błąd składni ma
postać `plik:linia:kolumna: opis`, przepis 16).

### Przepis 5. Bramka: lista niesformatowanych plików (`-l`)

```bash
shfmt -l messy.sh; echo "exit=$?"           # messy.sh  /  exit=1
shfmt -l messy.sh case.sh redir.sh          # wiele plików naraz — wypisze tylko niesformatowane
```
Wynik próby: `-l` na niesformatowanym pliku wypisał `messy.sh` i zwrócił `exit=1`; na już sformatowanym
nic nie wypisał i dał `exit=0`. Przy wielu plikach naraz (`shfmt -l a b c`) na liście pojawiają się
tylko te wymagające zmian — w próbie `case.sh` (już w postaci kanonicznej) się nie pojawił, a `messy.sh`
i `redir.sh` tak. `-l` jest lżejsze od `-d`, gdy interesuje cię tylko „które pliki”, a nie „co dokładnie”;
`-l=0` rozdziela ścieżki znakiem NUL do bezpiecznego `xargs -0`.

### Przepis 6. Zapis w miejscu i idempotencja (`-w`)

```bash
cp messy.sh w.sh
shfmt -w w.sh; echo "exit=$?"        # 0 — plik nadpisany sformatowaną wersją
shfmt -w w.sh; shfmt -d w.sh; echo "exit=$?"   # drugi przebieg: 0, nic się nie zmienia
```
Wynik próby: `-w` nadpisał `w.sh` (tabulatory, scalone `then`/`do`), `exit=0`. Powtórne `-w` na już
sformatowanym pliku niczego nie zmieniło, a kontrolne `-d` dało `exit=0` — `shfmt` jest **idempotentny**,
więc bezpiecznie wpina się w pętle i haki gita bez „migotania” diffów. Uwaga: `-w` nadpisuje bez pytania
i bez kopii zapasowej, dlatego na nieznanym pliku najpierw obejrzyj podgląd (przepis 2). Do porównania
przed/po użyj `difft` (jest na serwerze): `cp w.sh przed.sh; shfmt -w w.sh; difft przed.sh w.sh`.

### Przepis 7. Wcięcia spacjami zamiast tabulatorów (`-i N`)

```bash
shfmt -i 2 -ci messy.sh | cat -A | head -6      # wcięcie 2 spacjami
```
Wynik próby: `-i 2` zamieniło wcięcia na 2 spacje (`cat -A` pokazał spacje, nie `^I`), a `-ci` dodatkowo
wcięło gałęzie `case`. `-i 0` (domyślnie) to tabulator, `-i 4` — cztery spacje. To dokładnie początek
wywołania z rejestru (`shfmt -i 2 -ci ...`) i układ zbliżony do Google Shell Style Guide. Jeśli reszta
repozytorium Danaco używa spacji, ustaw to raz w `.editorconfig` (przepis 19), a nie flagą w każdym
wywołaniu — inaczej łatwo o rozjazd między CI a lokalnym uruchomieniem.

### Przepis 8. Wcięcie gałęzi `case` (`-ci`)

```bash
# case.sh: case $1 in / a) echo one ;; / b) echo two ;; / esac
shfmt case.sh | cat -A          # domyślnie: gałęzie na poziomie 'case'
shfmt -ci case.sh | cat -A      # -ci: gałęzie wcięte o jeden tabulator
```
Wynik próby: **domyślnie** `shfmt` trzyma `a)`/`b)` na tym samym poziomie co `case`/`esac`; z `-ci`
gałęzie dostały tabulator wcięcia. To czysto estetyczny wybór, ale musi być spójny w całym repozytorium —
mieszanie plików z `-ci` i bez daje szumne diffy. Ponieważ jest w wywołaniu z rejestru, w Danaco
domyślnie stosuj `-ci`, chyba że `.editorconfig` mówi inaczej.

### Przepis 9. Spacja po operatorze przekierowania (`-sr`)

```bash
# redir.sh: echo hi>out.txt / cat<in.txt / echo err>>log 2>&1
shfmt redir.sh        # echo hi >out.txt  (spacja tylko przed)
shfmt -sr redir.sh    # echo hi > out.txt (spacja z obu stron)
```
Wynik próby: bez flagi `shfmt` daje `echo hi >out.txt`, `cat <in.txt`, `echo err >>log 2>&1`; z `-sr` —
`echo hi > out.txt`, `cat < in.txt`, `echo err >> log 2>&1`. Powielenie deskryptora `2>&1` w obu
przypadkach zostaje bez spacji (to nie jest zwykłe przekierowanie do pliku). Włącz `-sr`, jeśli zespół
woli czytelniejszy zapis z odstępami; bez niego domyślny styl trzyma cel przekierowania „przyklejony”
do operatora.

### Przepis 10. Operator binarny na początku linii (`-bn`)

```bash
# binary.sh: warunek '[ -f a ] && [ -f b ] && [ -f c ]' rozbity na wiele linii
shfmt binary.sh       # && na KOŃCU linii
shfmt -bn binary.sh   # && na POCZĄTKU następnej linii (z '\' kontynuacji)
```
Wynik próby: dla wieloliniowego warunku domyślny `shfmt` zostawia `&&` na końcu linii; `-bn` przeniósł
`&&` na początek następnej linii i dopisał `\` kontynuacji (`if [ -f a ] \` / `\t&& [ -f b ] \`).
Tak samo potraktował potok — `result=$(one \` / `\t| two \`. Przy długich łańcuchach 3–4 warunków
wstępnych (typowe w skryptach wdrożeniowych) operator na początku linii czyta się wyraźnie lepiej niż
„wiszący” na końcu. Uwaga: `-bn` działa tylko na wyrażeniach już wieloliniowych — nie rozbija warunku
zapisanego w jednej linii.

### Przepis 11. Nawias klamrowy funkcji w nowej linii (`-fn`)

```bash
# func.sh: foo() { echo hi; }
shfmt -fn func.sh
```
Wynik próby: `-fn` przeniósł `{` do osobnej linii — `foo()` / `{` / `\techo hi` / `}` (styl „Allman”).
Domyślnie `shfmt` trzyma `foo() {` w jednej linii, co jest zdecydowanie częstsze w bashu. To zwykły
przełącznik, **nie** `-fn=0/1` (starsze poradniki mylnie podają wartość — w 3.14.1 flaga jej nie
przyjmuje). Stosuj tylko, jeśli repozytorium celowo używa tej konwencji; inaczej zostaw domyślny styl.

### Przepis 12. Uproszczenie kodu (`-s`)

```bash
# simplify.sh: a=${b} / c=$((1 + 2)) / i=$(($j)) / echo ${arr[$k]}
shfmt simplify.sh      # bez zmian
shfmt -s simplify.sh   # i=$(($j)) -> i=$((j))
```
Wynik próby: `-s` zmienił tylko `i=$(($j))` na `i=$((j))` — usunął zbędny `$` przed nazwą wewnątrz
rozwinięcia arytmetycznego (w `$(( ))` gołe nazwy i tak są zmiennymi). `a=${b}` i `${arr[$k]}` zostały
**bez zmian** — `-s` nie usuwa klamer i jest zachowawczy: robi tylko bezpieczne, jednoznaczne
uproszczenia, nie „przepisuje” kodu. To dobre uzupełnienie zwykłego formatowania w skryptach pisanych
maszynowo, gdzie zdarzają się nadmiarowe konstrukcje. `-mn` (przepis 13) automatycznie włącza `-s`.

### Przepis 13. Minifikacja: usunięcie komentarzy i białych znaków (`-mn`)

```bash
# komentarze.sh: shebang + '# to jest komentarz' + 'foo=1 # komentarz' + 'echo "$foo"   # kolejny'
shfmt -mn komentarze.sh
```
Wynik próby: `-mn` usunął **wszystkie** komentarze (`# to jest komentarz` zniknął, `foo=1 # komentarz`
→ `foo=1`, `echo "$foo" # kolejny` → `echo "$foo"`), zachowując shebang i strukturę; wcięcia zostały
skasowane, a `if true; then` ścieśniło się do `if true;then` (bez spacji po `;`). Na małym `messy.sh`
redukcja była niewielka (79 → 76 B), bo minifikacja shell zysku daje głównie na plikach z dużą ilością
komentarzy i wcięć. Używaj `-mn` tylko do skryptów wstrzykiwanych inline (np. `ssh host "$(shfmt -mn s.sh)"`)
— **nie** do plików repozytorium, bo usuwa komentarze bezpowrotnie.

### Przepis 14. Zachowanie ręcznego wyrównania kolumn (`-kp`)

```bash
# pad.sh: 'foo=1      # ...' / 'barbar=2   # ...' oraz case: 'a)   echo 1 ;;' / 'bbb) echo 2 ;;'
shfmt pad.sh        # domyślnie
shfmt -kp pad.sh    # keep padding
```
Wynik próby: **domyślnie** `shfmt` przeliczył wyrównanie komentarzy końcowych do minimalnej wspólnej
kolumny (`foo=1` i `barbar=2` mają `#` w tej samej kolumnie), ale skasował ręczne wyrównanie gałęzi
`case` (`a) echo 1 ;;` / `bbb) echo 2 ;;` — nierówno). Z `-kp` zachował autorskie, szersze wyrównanie
wszędzie: gałęzie `case` wróciły do `a)   echo` / `bbb) echo` (równo), a komentarze do oryginalnych
odstępów. Włącz `-kp`, gdy zespół celowo wyrównuje kolumny (czytelne tabele przypisań, `case`); bez
niego `shfmt` narzuca własne, minimalne wyrównanie.

### Przepis 15. Dialekt: POSIX, bats, zsh, mksh (`-p` / `-ln`)

```bash
# posix.sh: '#!/bin/sh' + '[[ 1 -eq 1 ]]'
shfmt -p posix.sh; echo $?          # 0 — [[ ]] PRZESZŁO
# posixarr.sh: '#!/bin/sh' + 'arr=(a b c)'
shfmt -p posixarr.sh; echo $?       # 1 — 'arrays are a bash/mksh/zsh feature; tried parsing as posix'
```
Wynik próby: `-p` (= `-ln posix`) sformatował plik z `[[ 1 -eq 1 ]]` bez skargi (`exit 0`), ale odrzucił
tablicę `arr=(a b c)` z komunikatem `arrays are a bash/mksh/zsh feature; tried parsing as posix`
(`exit 1`). Wniosek istotny i **poprawka wobec starszego opisu**: `shfmt -p` nie jest walidatorem
zgodności z POSIX — akceptuje część bashizmów (`[[ ]]`), a inne (tablice) traktuje jako błąd składni.
Do realnej kontroli przenośności na `sh` użyj `shellcheck -s sh`. Dla plików bez jednoznacznego
shebangu wymuś dialekt jawnie: `shfmt -ln bash|posix|mksh|bats|zsh plik` (dialekt `zsh` jest dostępny
w 3.14.1).

### Przepis 16. Błąd składni: rozpoznanie i zachowanie (`-d`/`-w`)

```bash
# err.sh: 'if [ 1 -eq 1' bez 'then'/'fi'
shfmt -d err.sh; echo "exit=$?"     # err.sh:2:1: `if <cond>` must be followed by `then` / exit=1
shfmt -w err.sh; echo "exit=$?"     # ten sam komunikat, exit=1, PLIK NIETKNIĘTY
```
Wynik próby: na pliku z niedomkniętym `if` `shfmt` wypisał `err.sh:2:1: \`if <cond>\` must be followed
by \`then\`` i zwrócił `exit=1`; `-w` **nie zmienił** pliku (błędnej składni nie formatuje). Postać
`plik:linia:kolumna: opis` (bez nagłówka `diff`) pozwala odróżnić błąd składni od zwykłej różnicy
formatu przy parsowaniu wyniku w skrypcie/agencie. Napraw błąd ręcznie i uruchom ponownie — `shfmt` nie
umie naprawiać niepoprawnej składni.

### Przepis 17. Formatowanie całego drzewa katalogów (`-l -w`)

```bash
# drzewo/: a.sh, b.bash, pod/c.sh oraz plik BEZ rozszerzenia z shebangiem; notatka.txt pominięta
shfmt -l -w drzewo/; echo "exit=$?"
shfmt -l drzewo/; echo "exit=$?"    # ponownie: pusto, exit=0
```
Wynik próby: `shfmt -l -w drzewo/` **sam rekurencyjnie** znalazł i sformatował pliki powłoki
(`a.sh`, `b.bash`, `pod/c.sh`, plik bez rozszerzenia z shebangiem `#!/bin/bash` oraz
`#!/usr/bin/env bash`), pomijając `notatka.txt`; przy okazji `-l` wypisał listę zmienionych plików.
Ponowne `-l` dało pusty wynik i `exit=0`. Nie trzeba łączyć z `find` — `shfmt` schodzi też do
podkatalogów. Uwaga na wsad z zepsutym plikiem: jeden błąd składni **nie zatrzymuje** przetwarzania
reszty (przepis 18).

### Przepis 18. Odporność wsadu na zepsuty plik

```bash
# mix/: dobry1.sh, dobry2.sh (niesformatowane) + zepsuty.sh (błąd składni)
shfmt -w mix/; echo "exit=$?"
```
Wynik próby: `shfmt -w mix/` sformatował `dobry1.sh` i `dobry2.sh`, a dla `zepsuty.sh` wypisał na
**stderr** `zepsuty.sh:2:1: \`if <cond>\` must be followed by \`then\`` i zostawił go nietkniętego;
kod całości to `exit=1`. To ważne dla CI: dobre pliki i tak zostają przetworzone, a błąd jednego pliku
sygnalizuje kod `1`. Lista poprawnych/zmienionych plików idzie na **stdout**, a komunikaty błędów na
**stderr** — rozdzielaj je (`2>bledy.txt`), gdy parsujesz wynik maszynowo.

### Przepis 19. Reguły stylu z `.editorconfig` (bez powtarzania flag)

```bash
# ecproj/.editorconfig:  [*.sh] indent_style = space  indent_size = 4
shfmt ecproj/x.sh | cat -A       # wcięcie 4 spacjami — BEZ flagi -i
```
Wynik próby: `shfmt` sam odczytał `indent_size = 4` z `.editorconfig` w drzewie projektu i sformatował
`x.sh` czterema spacjami, choć w wywołaniu nie było żadnego `-i`. To najlepszy sposób na ujednolicenie
stylu: jeden plik reguł na cały projekt, zero flag rozproszonych po hakach i CI. Jeśli Danaco ma wspólny
`.editorconfig` dla wielu języków, dodaj do niego sekcję `[*.sh]`/`[*.bash]` zamiast trzymać flagi
`shfmt` w każdym skrypcie wywołującym. `--apply-ignore` wymusza dodatkowo reguły `ignore` z
`.editorconfig`.

### Przepis 20. Potok stdin→stdout i nazwa pliku dla stdin (`--filename`)

```bash
printf 'if true; then\necho hi\nfi\n' | shfmt                      # formatowanie „w locie”
printf 'arr=(a b)\n' | shfmt -p --filename moj_skrypt.sh 2>&1      # nazwa w komunikacie błędu
cd ecproj; printf 'if true; then\necho hi\nfi\n' | shfmt --filename x.sh | cat -A   # editorconfig dla stdin
```
Wynik próby: bez argumentu pliku `shfmt` czyta stdin i pisze na stdout — przydatne, gdy agent generuje
skrypt programowo i chce go od razu znormalizować (`tresc=$(generuj | shfmt)`). `--filename` nadaje
stdin nazwę: w błędzie pojawiło się `moj_skrypt.sh:1:5: arrays are a bash/mksh/zsh feature...`, a w
katalogu `ecproj/` wejście ze stdin dopasowało się do sekcji `[*.sh]` w `.editorconfig` i wyszło z
wcięciem 4 spacji. Bez `--filename` stdin nie ma jak trafić na reguły projektu.

### Przepis 21. Treść tu-dokumentu (heredoc) pozostaje nietknięta

```bash
# here.sh: 'cat <<EOF' z niewciętymi danymi i JSON-em, oraz 'cat <<-QUOTED' z tabem
shfmt here.sh | cat -A
```
Wynik próby: `shfmt` **nie dotknął** treści heredoców — zarówno `<<EOF` (niewcięte dane, `JSON: {"a":1}`),
jak i `<<-QUOTED` (tabulator) wyszły bajt w bajt jak weszły. To celowe: treść tu-dokumentu bywa danymi
(JSON, tekst konfiguracji), nie kodem powłoki, więc jej reformatowanie by ją zepsuło. **Poprawka wobec
starszego opisu:** ochrona dotyczy treści obu form heredoca, nie tylko cytowanego ogranicznika — nie
oczekuj, że `shfmt` przeformatuje wnętrze `<<EOF` ani `<<-EOF`.

### Przepis 22. NIE uruchamiaj `shfmt` na pliku `.md` (cicha korupcja)

```bash
# doc.md: '# Tytul' + blok ```bash z niesformatowanym skryptem
shfmt doc.md; echo "exit=$?"
```
Wynik próby: `shfmt` **nie rozumie Markdowna** — sparsował `doc.md` jako skrypt powłoki i potraktował
potrójne backticki ```` ``` ```` jako stare podstawienie poleceń `` `...` ``, produkując uszkodzony
zlepek `$()$(bash if true; then ...)$()`, a mimo to zakończył kodem `exit=0`. To pułapka: uruchomienie
`shfmt` na pliku `.md` (albo `shfmt -w`!) **niszczy** jego treść i nie sygnalizuje tego kodem błędu.
`shfmt` obsługuje wyłącznie dialekty powłoki — bloki kodu w Markdownie formatuj innym narzędziem, nigdy
tym.

### Przepis 23. Pełna bramka jakości: `shfmt` + `shellcheck` w haku `lefthook`

```bash
# lefthook.yml:
#   pre-commit:
#     jobs:
#       - name: shfmt
#         glob: "*.sh"
#         run: shfmt -l {staged_files}
lefthook install
git add deploy.sh lefthook.yml
git commit -m "test"     # niesformatowany deploy.sh → hak blokuje commit
```
Wynik próby: z niesformatowanym `deploy.sh` hak `pre-commit` uruchomił `shfmt -l {staged_files}`, wypisał
`deploy.sh` oraz `exit status 1` i **zablokował commit** (lefthook 2.1.14: `🥊 shfmt` z błędem, commit nie
powstał). Po `shfmt -w deploy.sh && git add deploy.sh` ten sam hak przeszedł (`✔️ shfmt`) i commit się
udał. To wzorcowa bramka stylu: sprawdzaj tylko pliki z commita (`{staged_files}` + `glob: "*.sh"`), nie
całe repo — szybciej i bez blokowania na starych, niezwiązanych plikach. Rozbuduj ją o `shellcheck`
w osobnym zadaniu (`run: shellcheck {staged_files}`), żeby jeden krok łapał i styl, i błędy logiki.

## 6. Integracja z innymi programami serwera

`shfmt` formatuje składnię powłoki; sąsiednie narzędzia analizują logikę, porównują wynik i uruchamiają
haki. Typowy łańcuch: **wygenerowany/edytowany skrypt → `shfmt` (styl) → `shellcheck` (błędy) → commit**.

| Program | Rola względem `shfmt` | Kierunek |
|---|---|---|
| `shellcheck` (0.11.0, `/danaco/programy/kod/narzedzia/shellcheck`) | Komplementarny linter logiki i bezpieczeństwa (niezacytowane zmienne, `SC2086`, pułapki). `shfmt` ustawia styl, `shellcheck` łapie błędy — nigdy jedno zamiast drugiego | para w bramce |
| `bramka` (`/danaco/programy/bin/bramka`) | **Komplementarna, nie nadrzędna.** `bramka` 2.0 testuje i lintuje wyłącznie `python`/`js`/`go`/`rust` (przez `ruff`, `eslint`/`prettier`, `golangci-lint`, `clippy`) — **nie wywołuje `shfmt`** i powłoka jest **poza jej zakresem**; skrypty `.sh` wpinasz obok bramki (ten sam `lefthook`), nie pod nią | równolegle |
| `lefthook` (2.1.14, `/danaco/programy/bin/lefthook`) | Silnik haków gita; `shfmt -l {staged_files}` jako zadanie `pre-commit` blokuje commit niesformatowanych skryptów (przepis 23) | wpięcie |
| `difft` | Czytelne porównanie pliku przed/po formatowaniu według składni (`cp s.sh przed; shfmt -w s.sh; difft przed s.sh`) | po `shfmt` |
| `git diff --cached --name-only` | Źródło listy tylko zmienionych plików do bramki, gdy nie używasz `{staged_files}` z lefthooka | przed `shfmt` |
| `xargs` / `shfmt -f` | `shfmt -f=0 . \| xargs -0 shellcheck` — zbuduj listę wszystkich skryptów (NUL) i przepuść przez linter | łańcuch |
| `prettier` | Formatuje JS/TS/CSS/JSON/YAML/Markdown, **nie powłokę** — `shfmt` jest jego dopełnieniem dla `.sh`, nie konkurentem | rozłączne języki |

Kluczowe rozróżnienie dla działu `kod`: `bramka` jest bramą jakości dla czterech języków, które sama
lintuje/testuje wywołując ich natywne narzędzia; **shell do tej czwórki nie należy**, więc kontrolę
skryptów powłoki (`shfmt` + `shellcheck`) montujesz jako osobne zadania w tym samym `pre-commit`, a nie
oczekujesz, że zrobi to `bramka`.

## 7. Wydajność

`shfmt` to statyczna binarka Go (~3,4 MB) — **bez sieci, bez cache, bez plików tymczasowych** (sekcja 3).
Zmierzone czasy 29.09.2026 na tym serwerze:

| Operacja | Czas (wall) | Pamięć (RSS) |
|---|---|---|
| `shfmt -l wsad/` — sprawdzenie **500** skryptów | **0,02 s** | 7,7 MB |
| `shfmt -w wsad/` — sformatowanie **500** skryptów w miejscu | **0,20 s** | 8,5 MB |
| pojedynczy mały skrypt (podgląd/`-d`) | poniżej 50 ms | — |

- Sprawdzenie (`-l`/`-d`) jest wyraźnie tańsze od zapisu (`-w`) — 500 plików w 0,02 s wobec 0,20 s —
  bo nie ma zapisu na dysk; dlatego bramka CI oparta na `-l`/`-d` jest praktycznie darmowa.
- Zużycie pamięci jest znikome i stałe (rzędu 8 MB), więc `shfmt` nie podlega ograniczeniom piaskownicy
  dla „ciężkich” programów — `nice`/`timeout` są zbędne.
- Idempotencja (przepis 6) sprawia, że powtarzane uruchomienia w haku czy pętli budowy nic nie kosztują
  poza samym sprawdzeniem.
- Przy bardzo dużych repozytoriach ogranicz wsad do plików z commita (`{staged_files}`,
  `git diff --cached`), nie dlatego, że `shfmt` jest wolny, lecz żeby nie blokować commita z powodu
  starych, niezwiązanych skryptów.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `plik:linia:kolumna: ... must be followed by ...` (bez nagłówka `diff`), exit 1 | Błąd składni w skrypcie | Napraw składnię ręcznie; `shfmt` nie formatuje i nie naprawia niepoprawnego pliku (przepis 16) |
| `-d`/`-l` daje exit 1, choć „nic złego” | Plik po prostu nie jest sformatowany | To zamierzone — uruchom `shfmt -w plik`; exit 1 to sygnał bramki, nie awaria |
| `arrays are a bash/mksh/zsh feature; tried parsing as posix`, exit 1 | Bashizm (tablica) przy `-p`/`-ln posix` | To nie jest plik POSIX — usuń `-p` albo użyj `-ln bash`; do kontroli przenośności `shellcheck -s sh` (przepis 15) |
| Plik `.md` został uszkodzony po `shfmt` | `shfmt` nie rozumie Markdowna, parsuje ``` jako backticki | Nigdy nie uruchamiaj `shfmt` na `.md`; bloki kodu formatuj innym narzędziem (przepis 22) |
| Treść wewnątrz `<<EOF` się nie zmieniła | Celowe — heredoc to dane, nie kod | Oczekiwane; `shfmt` nie reformatuje żadnej formy heredoca (przepis 21) |
| Ręczne wyrównanie kolumn zniknęło | Domyślny styl narzuca własne wyrównanie | Dodaj `-kp`, jeśli wyrównanie jest celowe (przepis 14) |
| `-fn=0` / `-fn=1` nie działa jak w poradniku | W 3.14.1 `-fn` to przełącznik bez wartości | Użyj samego `-fn` (nawias w nowej linii) albo pomiń flagę (nawias w tej samej linii) |
| Plik bez rozszerzenia nie został przetworzony w katalogu | Brak shebangu shell przy detekcji `default` | Dodaj shebang, użyj `--detect all` (skanuje shebang każdego pliku) albo podaj plik jawnie |
| `shfmt: command not found` w cronie/uboższej sesji | `PATH` bez katalogu narzędzia | `. /danaco/programy/katalog/sciezki.sh` przed wywołaniem |
| Wynik różni się między CI a lokalnie | Różne flagi `-i`/`-ci` w różnych miejscach | Przenieś styl do jednego `.editorconfig` (przepis 19) |
| `shfmt -w` skasował moją niesformatowaną wersję | `-w` nadpisuje bez kopii | Na nieznanym pliku najpierw podgląd (przepis 2) i `difft`; próby tylko w `$TMPDIR` |

## 9. Checklista

- [ ] Nowy/edytowany skrypt: najpierw podgląd `shfmt plik.sh`, potem `shfmt -w plik.sh`.
- [ ] Styl projektu w `.editorconfig` (`[*.sh]`), nie w rozsypanych flagach `-i`/`-ci`.
- [ ] Bramka CI/pre-commit: `shfmt -l {staged_files}` (lefthook) albo `shfmt -d` — kod 1 blokuje.
- [ ] `shfmt` + `shellcheck` jako para: styl i błędy logiki w jednym kroku.
- [ ] `-p`/`-ln posix` to **nie** walidator POSIX — przenośność sprawdzaj `shellcheck -s sh`.
- [ ] Nigdy `shfmt` na pliku `.md` (cicha korupcja); heredoc i tak zostaje nietknięty.
- [ ] `-mn` tylko do skryptów inline — usuwa komentarze bezpowrotnie, nie do repozytorium.
- [ ] Batch: błąd jednego pliku nie psuje reszty; rozdziel stdout (lista) od stderr (błędy).
- [ ] Próby wyłącznie w `$TMPDIR/skille-proby/shfmt/`, nigdy w projekcie ani w `~`.
- [ ] W uboższej sesji wczytaj `sciezki.sh`, bo `shfmt` nie ma nakładki w `/danaco/programy/bin`.

## 10. Ścieżka nauki

1. **Podstawa (5 min).** Przepisy 1–3: próba z rejestru, podgląd na stdout, świadomość, że styl domyślny
   scala `then`/`do`, daje tabulatory i spację przed przekierowaniem.
2. **Bramka i zapis.** Przepisy 4–6: `-d`/`-l` i kody wyjścia (0/1), `-w` w miejscu, idempotencja.
3. **Sterowanie stylem.** Przepisy 7–11: `-i`, `-ci`, `-sr`, `-bn`, `-fn` — i kiedy który włączać.
4. **Uproszczenia i minifikacja.** Przepisy 12–14: `-s`, `-mn`, `-kp` oraz ich granice (co robią, a czego nie).
5. **Dialekty i błędy.** Przepisy 15–16: `-p`/`-ln` (i że posix nie jest walidatorem), rozpoznanie błędu składni.
6. **Praca na drzewie.** Przepisy 17–20: rekurencja, odporność wsadu, `.editorconfig`, stdin + `--filename`.
7. **Pułapki i integracja.** Przepisy 21–23 oraz sekcja 6: nietknięty heredoc, zakaz `.md`, bramka
   `shfmt`+`shellcheck` w `lefthook`, relacja z `bramka` (komplementarna, nie nadrzędna).

## 11. Licencja

`shfmt` (wraz z biblioteką parsera `mvdan/sh`) jest udostępniony na licencji **BSD 3-Clause** — wolna
licencja permisywna, bez ograniczeń komercyjnych: można swobodnie używać, dystrybuować i modyfikować pod
warunkiem zachowania noty o prawach autorskich. Bezpieczne w produkcyjnym potoku Danaco bez żadnych
zastrzeżeń licencyjnych. Wersja **v3.14.1** na tym serwerze to statyczna binarka Go bez zależności
sieciowych: obsługuje dialekty `bash`/`posix`/`mksh`/`bats`/`zsh`, czyta `.editorconfig`, a flaga funkcji
to przełącznik `-fn` (nie `-fn=0/1`) — te szczegóły odpowiadają przepisom powyżej.
