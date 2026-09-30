---
name: delta
description: >-
  delta 0.19.2 — czytelny widok diffów git i diff: podświetlanie składni, zaznaczanie zmienionych
  słów w linii, numery linii starej i nowej wersji, widok obok siebie, nawigacja po plikach,
  konflikty scalania, wyniki rg --json. Użyj przy przeglądzie zmian przed commitem lub w cudzym PR,
  do porównania dwóch plików (delta a b), gdy trzeba pokazać człowiekowi, co się zmieniło. Dla agenta
  — z --keep-plus-minus-markers lub -n, bo wyjście zawsze zawiera kolory ANSI. Diff rozumiejący
  składnię — difft; surowy diff do przetwarzania — git diff, diff -u.
---

# delta — czytelne diffy dla git i diff

## 1. Do czego służy i kiedy sięgać

delta czyta diff w formacie ujednoliconym (z `git diff`, `git show`, `git log -p`, `diff -u`) i
przerysowuje go:
- z podświetlaniem składni języka pliku,
- z zaznaczeniem **zmienionych fragmentów w obrębie linii** (np. w `netto * vat / 100` →
  `netto * vat // 100` wyróżniony jest tylko drugi `/`),
- z nagłówkiem pliku (`a.py ⟶ b.py`) i nagłówkami fragmentów (`@@`) jako ramki,
- opcjonalnie z numerami linii obu wersji (`-n`), obok siebie (`-s`), z nawigacją `n`/`N` między
  plikami w pagerze (`--navigate`), z hiperłączami do plików/commitów.

Umie też porównać dwa pliki bez gita: `delta a.py b.py` (pod spodem `git diff --no-index`) i
przerysować wyniki `rg --json` oraz konflikty scalania.

**Uwaga dla agenta:** delta **zawsze** wypisuje kody kolorów ANSI, także do potoku i pliku (sprawdzone;
`NO_COLOR=1` nic nie zmienia). Po usunięciu kolorów domyślny widok **traci informację, które linie
usunięto, a które dodano** — znaczniki `-`/`+` są wyłączone, a różnicę niesie tylko kolor tła. Do
czytania przez program używaj `--keep-plus-minus-markers` albo `-n` (przepis 3), albo po prostu
`git diff`.

Kiedy sięgać:
- przegląd własnych zmian przed commitem i cudzych zmian przed scaleniem (dla człowieka);
- pokazanie w rozmowie, co zmieniła poprawka — w wersji z numerami linii obu stron;
- porównanie dwóch wersji pliku konfiguracyjnego, szablonu, eksportu;
- rozwiązywanie konfliktów scalania z czytelnym widokiem stron „ours”/„theirs”.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Porównanie (te same pliki próbne) | Kiedy wybrać |
|---|---|---|
| `git diff`, `diff -u` | surowy format z `+`/`-`, 0,01 s na 87 tys. linii | przetwarzanie, łatki, agent |
| `delta` | kolory, zmiany w linii, numery obu stron, obok siebie; 4,2 s na 87 tys. linii | przegląd przez człowieka, prezentacja |
| `difft` (Difftastic 0.70.0) | diff **strukturalny** według składni (np. pokazał `-> int:` jako zmianę sygnatury, a nie całej linii), domyślnie obok siebie, `--color=never` daje czysty tekst | zmiany z przeformatowaniem, przeniesienia kodu |
| `bat --diff` | cały plik lub fragmenty ze znacznikami `+`/`~` na marginesie, bez treści usuniętych linii | szybkie „co się zmieniło w tym pliku” |
| `lazygit` | interaktywny interfejs git, może używać delty jako pagera | praca z historią przez człowieka |

### Współpraca z `bramka`

`bramka` sama wybiera testy „dotknięte zmianą” względem `HEAD` (lub `--od REV`) — delta nie bierze
w tym udziału. W praktyce: `git diff | delta -n` przed `bramka`, żeby zobaczyć zakres zmian, a po
`bramka --przed-scaleniem` — `git diff $(git merge-base HEAD main) | delta` do przeglądu tego, co
bramka oceniła.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `delta` → `/danaco/programy/bin/delta` → `/danaco/programy/kod/narzedzia/delta/delta` |
| Wersja | `delta 0.19.2` |
| Źródło | plik `ZRODLO`: `delta-0.19.2-x86_64-unknown-linux-musl.tar.gz` (statyczna binarka); obok `LICENSE` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "delta"`, wywołanie `git -c core.pager=delta diff` |
| Konfiguracja | sekcja `[delta]` w konfiguracji git; na koncie **nie ma** `~/.gitconfig` ani `~/.config/git/config` (sprawdzone) |

## 3. Pliki tymczasowe i konfiguracja

- delta nie ma cache i nic nie zapisuje.
- Konfiguracja pochodzi z git config. Ponieważ konto nie może założyć `~/.gitconfig` (katalog domowy
  zamknięty do zapisu nowych plików), masz trzy drogi:
  1. **konfiguracja repozytorium**: `git config delta.line-numbers true` (zapis w `.git/config`,
     działa tylko w tym repozytorium — sprawdzone w `delta --show-config`);
  2. **osobny plik**: `delta --config "$TMPDIR/delta.gitconfig" …` (sprawdzone: odczytał
     `side-by-side = true` i `line-numbers = true` z sekcji `[delta "przeglad"]` z `--features przeglad`);
  3. **opcje w wierszu poleceń** — najprostsze dla agenta.
- Pułapka (sprawdzona): delta **ignoruje** `GIT_CONFIG_GLOBAL` — `git config --get` widział wartość
  z tego pliku, a `delta --show-config` nie. Używaj `--config`.
- `--no-gitconfig` wyłącza czytanie konfiguracji git (powtarzalny wynik w skryptach).
- Pliki próbne do porównań trzymaj w `$TMPDIR` = `/danaco/cache/konta/$USER/tmp`.

## 4. Pełny przegląd opcji (126 opcji w `delta --help`; najważniejsze)

| Opcja | Znaczenie |
|---|---|
| `delta PLIK1 PLIK2` | porównanie plików (równoważne `diff -u PLIK1 PLIK2 \| delta`) |
| `-n, --line-numbers` | numery linii starej i nowej wersji (`  3 ⋮    │` i `    ⋮  3 │`) |
| `-s, --side-by-side`, `-w, --width N` | obok siebie, szerokość |
| `--keep-plus-minus-markers` | zachowuje `+`/`-`/spację na początku linii |
| `--color-only` | tylko koloruje, zachowując układ wejścia 1:1 (dla `git add -p`) |
| `--raw` | bez przerysowania — wejście z samymi kolorami git |
| `--navigate`, `--navigate-regex` | skoki `n`/`N` między plikami w pagerze `less` |
| `--hyperlinks`, `--hyperlinks-file-link-format`, `--hyperlinks-commit-link-format` | klikalne odnośniki w terminalu |
| `--syntax-theme NAZWA`, `--list-syntax-themes`, `--show-syntax-themes`, `--light`, `--dark` | motywy (te same co w bat, np. `Monokai Extended` domyślny, `GitHub`, `Nord`) |
| `--features NAZWY` | zestaw ustawień z sekcji `[delta "NAZWA"]` |
| `--config PLIK`, `--no-gitconfig`, `--show-config` | źródło i podgląd konfiguracji |
| `--word-diff-regex REGEX`, `--max-line-distance D` | jak wyznaczać zmiany w linii |
| `--minus-style`, `--plus-style`, `--minus-emph-style`, `--plus-emph-style`, `--zero-style` | style linii usuniętych/dodanych/wyróżnień/kontekstu (np. `'red bold ul "#ffeeee"'`, `'syntax bold auto'`) |
| `--file-style`, `--file-decoration-style`, `--hunk-header-style`, `--hunk-label` | nagłówki plików i fragmentów |
| `--file-added-label`, `--file-removed-label`, `--file-renamed-label`, `--file-modified-label` | etykiety operacji na plikach |
| `--line-numbers-left-format`, `--line-numbers-right-format` (+ style) | wygląd kolumn numerów |
| `--tabs N`, `--max-line-length N`, `--max-syntax-highlighting-length N`, `--line-buffer-size N` | wydajność i łamanie |
| `--wrap-max-lines`, `--wrap-left-symbol`, `--wrap-right-symbol`, `--wrap-right-percent` | zawijanie w widoku obok siebie |
| `--blame-format`, `--blame-palette`, `--blame-timestamp-format` | wygląd `git blame` (w roli pagera git) |
| `--grep-*` | wygląd wyników `rg --json`/`git grep` |
| `--merge-conflict-*` | wygląd konfliktów scalania |
| `--pager`, `--paging auto\|always\|never` | pager (domyślnie `less`) |
| `--relative-paths`, `--default-language`, `--diff-so-fancy`, `--diff-highlight` | pomocnicze, tryby zgodności |
| `--generate-completion SHELL`, `--show-colors`, `--show-themes` | uzupełnianie, podglądy |

**Kody wyjścia (sprawdzone):** `delta a b` — 0, gdy pliki identyczne; 1, gdy się różnią; **1 także
przy błędzie** (np. `git diff: error: Could not access 'nie.py'`) — nie rozróżniaj „różne” i „błąd”
po kodzie; sprawdź najpierw, czy pliki istnieją.

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Pliki próbne w `$TMPDIR/dl`: `a.py` (funkcje `brutto`, `rabat`) i `b.py` (typy w sygnaturze,
docstring „w groszach”, `//` zamiast `/`, limit rabatu 50%).

### Przepis 1. Porównanie dwóch plików (dla człowieka w terminalu)
```bash
delta a.py b.py
```
Nagłówek `a.py ⟶   b.py`, ramka fragmentu `1:`, linie usunięte na czerwonym tle, dodane na
zielonym, zmienione słowa jaśniejszym tłem (np. `: int`, ` -> int`, ` w groszach`, drugi `/`). Kod
wyjścia 1 (pliki różne).

### Przepis 2. Dlaczego surowe wyjście delty nie nadaje się do czytania przez program
```bash
strip() { sed 's/\x1b\[[0-9;]*[mK]//g'; }
delta a.py b.py | strip
# def brutto(netto, vat=23):                        ← usunięta
#     """Kwota brutto."""                           ← usunięta
#     return netto + netto * vat / 100              ← usunięta
# def brutto(netto: int, vat: int = 23) -> int:    ← dodana
# …                                                 (bez żadnego oznaczenia, co jest czym)
```
Bez kolorów nie widać, które linie zniknęły. `NO_COLOR=1` nie wyłącza kolorów delty.

### Przepis 3. Wersja czytelna bez kolorów: znaczniki albo numery obu stron
```bash
delta --keep-plus-minus-markers a.py b.py | strip
# -def brutto(netto, vat=23):
# +def brutto(netto: int, vat: int = 23) -> int:
#  def rabat(cena, procent):
# +    if procent > 50:
delta -n a.py b.py | strip
#   1 ⋮    │def brutto(netto, vat=23):            ← tylko stara linia 1 (usunięta)
#     ⋮  1 │def brutto(netto: int, vat: …) -> int:  ← tylko nowa linia 1 (dodana)
#   5 ⋮  5 │def rabat(cena, procent):             ← bez zmian (obie strony)
#     ⋮  6 │    if procent > 50:                  ← dodana jako linia 6
```
Numery obu stron są najlepszym formatem do rozmowy o zmianie („linia 6 nowej wersji”). Kolumna
lewa to stara wersja, prawa — nowa; pusta kolumna oznacza linię, której po tej stronie nie ma.

### Przepis 4. Obok siebie
```bash
delta -s -w 110 a.py b.py | strip
# │  1 │def brutto(netto, vat=23):          │  1 │def brutto(netto: int, vat: int = 23) -> int:
# │  5 │def rabat(cena, procent):           │  5 │def rabat(cena, procent):
# │    │                                    │  6 │    if procent > 50:
```
Bez terminala podawaj `-w` (szerokość); długie linie są zawijane (`--wrap-max-lines`).

### Przepis 5. `git diff` przez deltę — także bez terminala
```bash
git -c core.pager=delta diff | head -3
# diff --git a/konfig.py b/konfig.py     ← git bez terminala nie uruchamia pagera — delta nie zadziałała
git diff | delta --keep-plus-minus-markers | strip
# konfig.py
# ───┐ 1: │ ───┘
#  GITHUB_TOKEN = os.environ["GITHUB_TOKEN"]
#  DEBUG = True
# +NOWA = 1
```
Sprawdzone: `core.pager` działa tylko, gdy wyjście git jest terminalem. W skryptach i sesji agenta
przekazuj diff potokiem: `git diff | delta`, `git show HEAD | delta`, `git log -p -3 | delta`.

### Przepis 6. Konfiguracja na stałe dla repozytorium (dla człowieka)
```bash
git config core.pager delta
git config interactive.diffFilter 'delta --color-only'   # kolorowy `git add -p` bez zmiany układu
git config delta.navigate true
git config delta.line-numbers true
git config merge.conflictStyle zdiff3
delta --show-config | grep -E 'line-numbers|navigate'   # line-numbers = true, navigate = true
```
Zapis idzie do `.git/config` repozytorium. Usunięcie: `git config --unset delta.line-numbers`.

### Przepis 7. Zestaw ustawień w osobnym pliku (`--features`)
```ini
# $TMPDIR/delta.gitconfig
[delta "przeglad"]
    side-by-side = true
    line-numbers = true
```
```bash
delta --config "$TMPDIR/delta.gitconfig" --features przeglad a.py b.py
delta --config "$TMPDIR/delta.gitconfig" --features przeglad --show-config | grep -E 'side-by-side|line-numbers'
```
Kilka zestawów można łączyć: `--features "przeglad hiperlacza"`.

### Przepis 8. Całe katalogi (np. dwie wersje paczki dla klienta)
```bash
diff -ru v1 v2 | delta --keep-plus-minus-markers | strip
# v1/a.py ⟶   v2/a.py
# … zmiany …
# Tylko w v2: nowy.py          ← komunikat diff (po polsku, zgodnie z LANG) przechodzi bez zmian
git diff --no-index v1 v2 | delta      # to samo przez git (nazwy nowych plików jako „added”)
```

### Przepis 9. Zmiany w obrębie linii — sterowanie
```bash
printf 'linia jeden\nlinia dwa\n' > t1.txt; printf 'linia jeden\nlinia 2\n' > t2.txt
delta --word-diff-regex='\S+' t1.txt t2.txt
```
Wyróżnione jest tylko słowo `dwa` → `2`. `--max-line-distance` (0–1) decyduje, kiedy dwie linie
uznaje się za „tę samą, zmienioną” (wyróżnienie w linii), a kiedy za osobne usunięcie i dodanie.

### Przepis 10. Przegląd commitu lub PR
```bash
git show --stat HEAD | delta          # opis commitu i statystyka przechodzą czytelnie
git show HEAD | delta -n
git log -p --follow -- src/koszyk/rabat.go | delta
git diff "$(git merge-base HEAD main)" | delta -s -w 160
```

### Przepis 11. Wyniki wyszukiwania
```bash
rg --json 'DEBUG' . | delta
# ./konfig.py
# 2:DEBUG = True
```
delta rozpoznaje format `rg --json` i grupuje trafienia według plików z numerami linii (styl `--grep-*`).

### Przepis 12. `git blame`
Sprawdzone: `git blame plik | delta` w potoku wypisuje wiersze blame bez zmian. Kolorowanie blame
delta stosuje w roli **pagera git** w terminalu (`git config core.pager delta` + `git blame plik`),
z formatem `--blame-format "{timestamp:<15} {author:<15.14} {commit:<8}"` (domyślny).

### Przepis 13. Konflikty scalania
```bash
git config merge.conflictStyle zdiff3
git diff        # w trakcie scalania, przez deltę jako pager: bloki ours/theirs z osobnymi nagłówkami
```
Style: `--merge-conflict-ours-diff-header-style`, `--merge-conflict-theirs-diff-header-style`,
symbole `--merge-conflict-begin-symbol`/`--merge-conflict-end-symbol`.

### Przepis 14. Przegląd łatki z maila lub zgłoszenia (`git format-patch`)
```bash
git format-patch -1 HEAD -o "$TMPDIR/latki"          # 0001-usun-token.patch
delta --keep-plus-minus-markers < "$TMPDIR/latki/0001-usun-token.patch" | strip
# From aaad6505… / From: t <t@t> / Subject: [PATCH] usun token
# ---
#  konfig.py | 2 +-
#  1 file changed, 1 insertion(+), 1 deletion(-)
# konfig.py
# ───┐ …
```
Nagłówki maila i statystyka przechodzą bez zmian, a część diffową delta przerysowuje. Tak samo
działa z plikami `.diff`/`.patch` z systemów zgłoszeń — przed `git apply --check` warto obejrzeć, co
łatka zmienia. Uwaga: łatka zawiera pełną treść usuniętych linii — łatka „usuwająca token” zawiera
ten token.

### Przepis 15. Odnośniki do plików (terminal z obsługą OSC 8)
```bash
delta --hyperlinks --hyperlinks-file-link-format='file://{path}#{line}' < "$TMPDIR/latki/0001-usun-token.patch"
# w wyjściu: file:///danaco/cache/konta/admin/tmp/rozb/th/konfig.py#1
```
Nazwy plików i numery linii stają się klikalne w terminalach obsługujących hiperłącza; format można
dopasować do edytora (np. `vscode://file/{path}:{line}`), a `--hyperlinks-commit-link-format` — do
adresu repozytorium (`https://…/commit/{commit}`).

### Przepis 16. Spacje na końcu dodanych linii
```bash
printf '// koniec   \n' >> faktura/faktura.go
git diff | delta | cat -v | grep -o 'koniec.*'
# koniec^[[0m^[[7;35m   ^[[0m…          ← trzy spacje w odwróconym fioletowym stylu
```
delta wyróżnia białe znaki na końcu **dodanych** linii stylem `--whitespace-error-style` (domyślnie
odwrócony fiolet, kod `7;35`) — w przeglądzie łatwo je wyłapać, zanim trafią do repozytorium.
W wersji bez kolorów znikają, więc do automatycznej kontroli użyj `git diff --check` (kod ≠ 0 przy
błędach białych znaków) albo lintera formatu.

### Przepis 17. Inne układy nagłówków
```bash
delta --diff-so-fancy a.py b.py      # grube linie ━━━ nad i pod nazwą pliku, ramki fragmentów ────────┐
delta --diff-highlight a.py b.py     # układ zbliżony do skryptu diff-highlight z gita
```
Tryby zgodności ułatwiają przejście osobom przyzwyczajonym do tych narzędzi; resztę stylów można
nadpisać własnymi opcjami.

### Przepis 18. Jasne tło, własne kolory, pełna paleta
```bash
delta --light a.py b.py                                   # tła z palety 256: 157, 194, 224 (jasne zielenie i róże)
delta --plus-style 'syntax "#003300"' --minus-style 'syntax "#330000"' a.py b.py
delta --true-color always --plus-style 'syntax "#003300"' a.py b.py   # kod 48;2;0;51;0 — dokładny kolor RGB
```
Sprawdzone: bez terminala (`--true-color auto`) kolory szesnastkowe są przybliżane do palety 256 barw;
`--true-color always` wymusza 24-bitowe kody — potrzebne przy nagrywaniu sesji lub generowaniu
kolorowego HTML z wyjścia terminala (konwertera ANSI→HTML nie ma na serwerze w `PATH` — sprawdzone `which aha ansi2html`). Dla prezentacji na białym tle
wybierz `--light` i jasny `--syntax-theme` (np. `GitHub`).

## 6. Integracja z innymi programami serwera

- **`git`** — główne źródło diffów; w sesji agenta przez potok (przepis 5).
- **`lazygit`** 0.65.1 — deltę podpina się w konfiguracji lazygit jako `git.diffRenderers: [{type: stdinFilter, command: "delta --dark --paging=never"}]` (sprawdzone walidatorem lazygit; starsze `git.paging.*` zostało usunięte — patrz skill `lazygit`).
- **`difft`** — alternatywa strukturalna; dobre porównanie, gdy delta pokazuje „całą linię zmienioną”.
- **`bat`** — te same motywy składni (`--syntax-theme` = `--theme` bat); do podglądu całych plików.
- **`rg`** — wyniki `--json` (przepis 11).
- **`fzf`** — wybór commitu do obejrzenia: `git log --oneline | fzf --filter … --accept-nth 1 | head -1 | xargs git show | delta`.
- **`bramka`** — zakres zmian przed i po bramce (sekcja 1).

## 7. Wydajność

- 87 000 linii z wieloma zmienionymi liniami: delta 4,2 s, `diff -u` 0,01 s. Czas pochłania
  podświetlanie składni i wyznaczanie zmian w liniach.
- Przyspieszenie: `--max-syntax-highlighting-length N` (nie koloruj linii dłuższych niż N),
  `--max-line-length N` (obcinaj bardzo długie linie, np. zminifikowany JS), ograniczenie diffu do
  ścieżek (`git diff -- src/`), `--raw` dla samych kolorów.
- Zmiany w plikach generowanych (lockfile, zrzuty) wyklucz z przeglądu: `git diff -- . ':!package-lock.json'`.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Kody `^[[48;5;52m` w logu, pliku, rozmowie | delta zawsze koloruje | `--keep-plus-minus-markers`/`-n` + usunięcie ANSI, albo `git diff` |
| Po usunięciu kolorów nie wiadomo, co usunięto | domyślnie brak znaczników `+`/`-` | `--keep-plus-minus-markers` lub `-n` |
| `git -c core.pager=delta diff` wygląda jak zwykły diff | git nie używa pagera bez terminala | `git diff \| delta` |
| Ustawienia z `GIT_CONFIG_GLOBAL` ignorowane | delta czyta standardowe lokalizacje | `--config PLIK` albo konfiguracja repozytorium |
| Nie da się zapisać `~/.gitconfig` | katalog domowy zamknięty dla nowych plików | `.git/config` lub `--config` |
| Kod 1 mimo braku różnic? | błąd dostępu do pliku (np. literówka) | sprawdź istnienie plików przed porównaniem |
| Bardzo wolno | ogromny diff z kolorowaniem | przepisy z sekcji 7 |
| `git add -p` „psuje się” z deltą | pełne przerysowanie zmienia układ | `interactive.diffFilter = delta --color-only` |
| Wąski, połamany widok obok siebie | brak szerokości terminala | `-w 160` |

## 9. Checklista

- [ ] Dla człowieka w terminalu: `delta`, `-s`, `--navigate`; dla agenta: `--keep-plus-minus-markers` lub `-n` i usunięcie ANSI — albo zwykły `git diff`.
- [ ] Diff z git przekazuję potokiem (`git diff | delta`), nie przez `core.pager` w skrypcie.
- [ ] Konfiguracja w `.git/config` repozytorium albo `--config PLIK`; skrypty z `--no-gitconfig`.
- [ ] Przy porównaniu plików sprawdzam, że oba istnieją (kod 1 oznacza też błąd).
- [ ] Duże diffy zawężone do ścieżek; pliki generowane wykluczone.
- [ ] Do zmian z przeformatowaniem porównuję też z `difft`.
- [ ] Białe znaki na końcu linii sprawdzam automatycznie `git diff --check` (w próbie kod 2), a nie wzrokiem w delcie.

## 10. Ścieżka nauki

1. **Start:** przepis 1 — czytanie widoku delty w terminalu.
2. **Poza terminalem:** przepisy 2 i 3 — dlaczego kolory niosą informację i jak ją zachować.
3. **Git:** przepisy 5, 6, 10 — potok, konfiguracja repozytorium, przegląd commitów i PR.
4. **Układ:** przepis 4 (obok siebie), przepis 7 (zestawy `--features`).
5. **Precyzja:** przepis 9 — zmiany w linii; porównanie z `difft`.
6. **Zaawansowane:** konflikty (przepis 13), blame (przepis 12), wyniki `rg` (przepis 11),
   hiperłącza do plików/commitów, własne style linii i nagłówków (sekcja 4).

## 11. Licencja

delta — licencja **MIT** (plik `LICENSE` obok binarki); swobodne użycie komercyjne.
