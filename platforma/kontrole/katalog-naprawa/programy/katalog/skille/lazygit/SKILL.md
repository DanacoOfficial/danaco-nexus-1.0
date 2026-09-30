---
name: lazygit
description: >-
  lazygit 0.65.1 — terminalowy interfejs git dla człowieka: dodawanie wybranych linii i fragmentów
  zmian, interaktywny rebase (squash, fixup, zmiana kolejności), cherry-pick, rozwiązywanie konfliktów,
  cofanie operacji (z/Z), własne polecenia pod klawiszami, diffy przez deltę. Użyj, gdy człowiek pracuje
  z historią git w terminalu albo potrzebuje instrukcji „jak to zrobić w lazygit”, oraz przy
  konfiguracji (config.yml, customCommands, diffRenderers). Agent nie obsłuży go — wymaga prawdziwego
  terminala; agent używa poleceń git (odpowiedniki w skillu), GitHub — gh.
---

# lazygit — terminalowy interfejs git

## 1. Do czego służy i kiedy sięgać

lazygit pokazuje w jednym oknie terminala panele: **Status**, **Files** (zmiany robocze), **Branches**
(gałęzie lokalne, zdalne, tagi), **Commits** (historia, reflog), **Stash** oraz panel główny z diffem.
Większość operacji git to jeden klawisz na zaznaczonym elemencie:
- dodawanie do indeksu całych plików, fragmentów (hunków) lub pojedynczych linii (`space` na pliku,
  `enter` → wybór linii, `a` → cały fragment);
- commit (`c`), poprawka ostatniego (`A`), commit bez haków (`w`);
- interaktywny rebase bez edycji pliku: squash (`s`), fixup (`f`), zmiana kolejności (`ctrl+j`/`ctrl+k`),
  zmiana opisu (`r`), usunięcie (`d`), start rebase od wybranego commitu (`i`);
- cherry-pick: kopiuj (`C`) i wklej (`V`); cofnięcie ostatniej operacji (`z`) i ponowienie (`Z`) — przez reflog;
- konflikty: przechodzenie między blokami, wybór strony lub obu (`b`);
- stash (`s` w Files), reset (`D` w Files, `g` w Commits), bisect (`b` w Commits);
- własne polecenia pod klawiszami (`customCommands`) — np. `bramka` pod `ctrl+b`.

**Ograniczenie kluczowe:** lazygit wymaga prawdziwego terminala. Sprawdzone: w pseudoterminalu
`script` wysyła zapytania do terminala (`^[[18t`, `^[[c`) i czeka na odpowiedź, niczego nie rysując,
aż do przerwania. Agent nie może nim sterować — używa `git` (tabela odpowiedników w sekcji 6).

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Relacja | Kiedy wybrać |
|---|---|---|
| `git` (2.53.0) | lazygit wywołuje git pod spodem | agent, skrypty, CI — zawsze |
| `lazygit` | interaktywny, wizualny, szybki dla ludzi | człowiek: rebase, wybór linii, konflikty |
| `gh` (2.100.0) | GitHub z wiersza poleceń: PR, zgłoszenia, akcje | praca z GitHubem (lazygit ma tylko otwieranie PR w przeglądarce: `o`, `G`) |
| `delta` | czytelny diff; lazygit może go używać do rysowania diffów | przegląd zmian poza lazygit, podgląd w lazygit |
| `fzf` | wybór gałęzi/commitu w skryptach | szybki wybór bez pełnego interfejsu |
| `tig`, `gitui` | **nie ma** na serwerze (sprawdzone `which`) | — |

### Współpraca z `bramka`

lazygit nie uruchamia bramki sam, ale da się ją podpiąć jako własne polecenie (przepis 7): klawisz
`ctrl+b` wywołuje `bramka` z wynikiem w terminalu, a `X` w panelu Files — np. `staticcheck ./...` w
okienku. Haki git (lefthook, pre-commit) uruchamiają się normalnie przy commicie z lazygit; commit bez
haków to `w` — omija także kontrole jakości, więc używaj go świadomie.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `lazygit` → `/danaco/programy/bin/lazygit` → `/danaco/programy/kod/narzedzia/lazygit/lazygit` |
| Wersja | `version=0.65.1`, `build source=binaryRelease`, `git version=2.53.0` (`lazygit --version`) |
| Źródło | plik `ZRODLO`: `lazygit_0.65.1_linux_x86_64.tar.gz`; obok `LICENSE` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "lazygit"`, wywołanie `lazygit -p /sciezka/repo`; `kiedy_NIE_uzywac`: automatyzacja przez agenta |
| Katalog konfiguracji | `lazygit --print-config-dir` → `~/.config/lazygit` (nie istnieje; lazygit zakłada w nim pusty `config.yml` przy pierwszym uruchomieniu — sprawdzone) |
| Stan (ostatnie repozytoria itp.) | `XDG_STATE_HOME` → `~/.local/state/lazygit` = `/danaco/cache/konta/$USER/local/state/lazygit` |
| Domyślna konfiguracja | `lazygit -c` (343 linie YAML) |

## 3. Pliki tymczasowe i konfiguracja

- lazygit używa katalogu tymczasowego z `TMPDIR` (komunikat w programie: „Your temp directory (%s)
  is not writeable”) — na serwerze `/danaco/cache/konta/$USER/tmp`.
- Konfigurację własną trzymaj w pliku podanym `-ucf` (`--use-config-file`, można kilka po przecinku)
  albo w katalogu `-ucd`; zmienne środowiskowe rozpoznawane przez program to m.in. `LG_CONFIG_FILE` i
  `CONFIG_DIR`. Plik projektu (np. `narzedzia/lazygit.yml`) można trzymać w repozytorium i uruchamiać
  `lazygit -ucf narzedzia/lazygit.yml`.
- Dziennik diagnostyczny: `lazygit --debug` w jednym terminalu i `lazygit --logs` w drugim; poziom
  zmienną `LOG_LEVEL`.
- Sprawdzanie aktualizacji: domyślnie `update.method: prompt`, co `days: 14` — na serwerze ustaw
  `update: {method: never}`, bo program jest instalowany centralnie.

## 4. Pełny przegląd opcji wiersza poleceń

| Opcja | Znaczenie |
|---|---|
| `lazygit [status\|branch\|log\|stash]` | panel aktywny po starcie |
| `-p, --path ŚCIEŻKA` | repozytorium (= `--work-tree=P --git-dir=P/.git`) |
| `-w, --work-tree`, `-g, --git-dir` | jak w git |
| `-f, --filter ŚCIEŻKA` | tryb filtra: historia, reflog i stash tylko dla plików pod ścieżką (`git log -- ścieżka`), część operacji zablokowana |
| `-sm, --screen-mode normal\|half\|full` | wielkość panelu z fokusem |
| `-c, --config` | wypisuje domyślną konfigurację |
| `-cd, --print-config-dir` | katalog konfiguracji |
| `-ucd, --use-config-dir KATALOG` | inny katalog konfiguracji |
| `-ucf, --use-config-file PLIKI` | własne pliki konfiguracji (po przecinku, późniejsze nadpisują wcześniejsze) |
| `-d, --debug`, `-l, --logs`, `--profile` | diagnostyka, podgląd dziennika, profiler na porcie 6060 |
| `-v, --version`, `-h, --help` | wersja, pomoc |
| `completion bash\|zsh` | skrypt uzupełniania powłoki |

## 5. Najważniejsze klawisze (z `lazygit -c`, sekcja `keybinding`)

| Gdzie | Klawisz | Działanie |
|---|---|---|
| wszędzie | `?` | menu klawiszy dla bieżącego panelu (najlepsza ściąga) |
| wszędzie | `1`–`5`, `tab`, `h`/`l`, strzałki | przełączanie paneli |
| wszędzie | `/`, `n`, `N` | szukanie i kolejne trafienia |
| wszędzie | `z`, `Z` | cofnij / ponów (przez reflog) |
| wszędzie | `P`, `p`, `R`, `m` | push, pull, odśwież, menu rebase/merge (kontynuuj, przerwij) |
| wszędzie | `W`, `ctrl+s` | menu porównań (diff między commitami/gałęziami), menu filtrów |
| wszędzie | `ctrl+r`, `ctrl+o`, `q`, `esc` | ostatnie repozytoria, kopiuj do schowka, wyjście, powrót |
| Files | `space`, `a`, `enter` | dodaj/usuń plik z indeksu, wszystko, wejdź w linie pliku |
| Files | `c`, `C`, `w`, `A` | commit, commit w edytorze, commit bez haków, poprawka ostatniego |
| Files | `s`, `S`, `D`, `x`, `i`, `` ` `` | stash, opcje stash, reset, odrzuć zmiany, dodaj do `.gitignore`, widok drzewa |
| Files | `ctrl+f` | znajdź commit bazowy dla fixupu zmienionych linii |
| Linie/fragmenty | `space`, `a`, `v`, `E`, `b` | dodaj linię, przełącz tryb fragmentu, zaznacz zakres, edytuj fragment, w konflikcie: obie strony |
| Branches | `space`, `c`, `-`, `n` | przełącz, przełącz po nazwie, poprzednia gałąź, nowa |
| Branches | `r`, `M`, `f`, `R`, `u`, `T` | rebase na gałąź, scal do bieżącej, fast-forward, zmień nazwę, upstream, tag |
| Branches | `o`, `G`, `ctrl+y` | utwórz PR, otwórz PR w przeglądarce, kopiuj adres PR |
| Commits | `s`, `f`, `S`, `r`, `R`, `d` | squash w dół, oznacz jako fixup, squash wszystkich powyżej, zmień opis (w linii / w edytorze), usuń |
| Commits | `ctrl+j`, `ctrl+k` | przesuń commit w dół / w górę |
| Commits | `i`, `e`, `p`, `B` | interaktywny rebase od tego miejsca, edytuj, pick, baza rebase |
| Commits | `A`, `a`, `F`, `c` | dopisz indeks do commitu, zresetuj autora, utwórz commit fixup!, ustaw komunikat fixupu |
| Commits | `C`, `V`, `ctrl+r` | cherry-pick: kopiuj, wklej, wyczyść schowek |
| Commits | `t`, `g`, `T`, `space`, `b`, `y`, `o` | revert, reset do commitu, tag, checkout, bisect, kopiuj atrybut, otwórz w przeglądarce |

## 6. Odpowiedniki w git (dla agenta i skryptów)

| Czynność w lazygit | Polecenie git |
|---|---|
| `space` na pliku | `git add plik` / `git restore --staged plik` |
| wybór linii (`enter`, `space`) | `git add -p` (interaktywne) albo przygotowana łatka `git apply --cached zmiana.patch` |
| `c` | `git commit -m "opis"` |
| `A` (Files) | `git commit --amend --no-edit` |
| `w` | `git commit --no-verify -m "opis"` |
| `s` (Files) | `git stash push -m "opis"` |
| `f` / `s` na commicie | `git commit --fixup=SHA` + `git rebase -i --autosquash SHA~1` (z `GIT_SEQUENCE_EDITOR=true` bez edytora) |
| `r` na commicie | `git rebase -i` z `reword` albo `git commit --amend` dla ostatniego |
| `C` + `V` | `git cherry-pick SHA` |
| `z` (cofnij) | `git reflog` + `git reset --hard HEAD@{1}` (ostrożnie) |
| `b` (bisect) | `git bisect start`, `good`, `bad`, `run skrypt` |
| `M` na gałęzi | `git merge gałąź` |
| `r` na gałęzi | `git rebase gałąź` |
| `W` (diff) | `git diff A..B \| delta` |

## 7. Przepisy krok po kroku

Przepisy konfiguracyjne sprawdzone walidatorem lazygit (program przy starcie sprawdza plik i
kończy się komunikatem błędu, zanim narysuje interfejs); przepisy obsługi to instrukcje dla człowieka
w prawdziwym terminalu.

### Przepis 1. Start w wybranym repozytorium i panelu
```bash
lazygit -p ~/projekty/sklep            # dla człowieka; w sesji agenta: nie uruchamiać
lazygit log -p ~/projekty/sklep        # od razu panel Commits
lazygit -f src/koszyk -p ~/projekty/sklep    # historia tylko dla katalogu src/koszyk
```

### Przepis 2. Commit tylko części zmian w pliku
1. Panel Files (`2`), strzałkami na plik, `enter` — widok linii.
2. `space` na wybranych liniach (albo `a`, żeby przełączyć na cały fragment, i `space`).
3. `esc`, `c`, opis, `enter`. Reszta zmian zostaje w katalogu roboczym.
Odpowiednik dla agenta: przygotuj łatkę z wybranymi fragmentami i `git apply --cached`, potem `git commit`.

### Przepis 3. Posprzątanie historii przed PR (squash i fixup)
1. Panel Commits (`4`), na commicie „poprawka literówki” — `f` (oznacz jako fixup poprzedniego).
2. Kilka drobnych commitów — `s` na każdym (squash w dół, łącznie z opisem).
3. `m` → kontynuuj rebase. W razie problemu `m` → przerwij albo `z` (cofnij).
Odpowiednik git: `git commit --fixup=SHA` i `GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash SHA~1`.

### Przepis 4. Konflikt scalania
1. `M` na gałęzi (scalenie) albo `r` (rebase) — konflikt pokazuje panel Files z plikami „UU”.
2. `enter` na pliku — bloki konfliktu; strzałki między blokami, `space` wybiera wersję, `b` — obie.
3. Po rozwiązaniu wszystkich bloków plik trafia do indeksu automatycznie
   (`git.autoStageResolvedConflicts: true` w domyślnej konfiguracji); `m` → kontynuuj.

### Przepis 5. Przeniesienie commitu na inną gałąź
1. Commits: `C` na commicie (kopiuj; można kilka).
2. Branches: `space` na gałęzi docelowej.
3. Commits: `V` (wklej = cherry-pick). `ctrl+r` czyści schowek commitów.

### Przepis 6. Delta jako renderer diffów (sprawdzona konfiguracja)
```yaml
# narzedzia/lazygit.yml
git:
  diffRenderers:
    - type: stdinFilter
      command: delta --dark --paging=never
```
```bash
lazygit -ucf narzedzia/lazygit.yml
```
Sprawdzone: w wersji 0.65.1 renderer diffów ustawia się listą `git.diffRenderers` (typy: `stdinFilter`,
`extDiff`, `rawGit`); dawne `git.paging.*` usunięto (program przy migracji informuje, że
`git.paging.useConfig` zostało usunięte). Walidator odrzuca niepełny wpis: `git.diffRenderers:
'command' must be specified for diff renderer type 'stdinFilter'.`, a dla `stdinFilter` nie wolno
podać `args`. Klawisz `|` przełącza między rendererami, jeśli jest ich kilka.

### Przepis 7. Własne polecenia: bramka i linter pod klawiszem
```yaml
customCommands:
  - key: "<c-b>"
    context: "global"
    command: "bramka"
    description: "Bramka jakości dla zmian"
    output: terminal
  - key: "X"
    context: "files"
    command: "staticcheck ./..."
    output: popup
```
Sprawdzone walidatorem: poprawny plik jest przyjmowany; błędny kontekst kończy się komunikatem
`Unknown context 'nieistnieje' for custom command. Allowed values: global, status, files,
localBranches, remotes, worktrees, remoteBranches, tags, commits, reflogCommits, subCommits,
commitFiles, stash, normal, normalSecondary, staging, stagingSecondary, patchBuilding,
patchBuildingSecondary, mergeConflicts, menu, confirmation, prompt, search, commitMessage,
submodules, suggestions, cmdLog`. `output: terminal` oddaje terminal poleceniu (widać pełny wynik
bramki), `popup` pokazuje wynik w okienku.

### Przepis 8. Polski interfejs i główne gałęzie
```yaml
gui:
  language: pl          # dostępne m.in.: auto, en, zh-TW, zh-CN, pl, nl, ja, ko, ru
git:
  mainBranches: [main, master]
update:
  method: never
```
`mainBranches` wpływa m.in. na `autoForwardBranches: onlyMainBranches` (domyślnie) i na wyróżnianie
commitów, które nie trafiły jeszcze do gałęzi głównej.

### Przepis 9. Własna konfiguracja bez pisania do `~`
```bash
lazygit -ucf "$PWD/narzedzia/lazygit.yml"                  # jeden plik
lazygit -ucf "$PWD/narzedzia/lazygit.yml,$HOME/.sekrety/lazygit-prywatne.yml"   # kilka, później ważniejsze
LG_CONFIG_FILE="$PWD/narzedzia/lazygit.yml" lazygit
```
Uwaga: zwykłe uruchomienie zakłada `~/.config/lazygit/config.yml` (pusty) — w `~/.config` konto może
tworzyć katalogi, ale zgodnie z zasadami serwera lepiej trzymać konfigurację w repozytorium lub
katalogu projektu i podawać ją `-ucf`.

### Przepis 10. Sprawdzenie konfiguracji przed wdrożeniem dla zespołu
```bash
lazygit -c > "$TMPDIR/lazygit-domyslna.yml"              # 343 linie odniesienia
diff <(lazygit -c) narzedzia/lazygit.yml | head         # co zmieniamy względem domyślnych
```
Pełną walidację robi dopiero start programu (w terminalu człowieka): przy błędzie lazygit kończy się
komunikatem `The config at '…' has a validation error.` z opisem, zanim cokolwiek zmieni w repozytorium.

### Przepis 11. Częściowy commit bez lazygit (dla agenta) — sprawdzony
```bash
seq 1 30 > liczby.txt && git add liczby.txt && git commit -qm liczby
sed -i '2s/.*/DWA/; 28s/.*/DWADZIESCIA_OSIEM/' liczby.txt       # dwie odległe zmiany = dwa fragmenty
printf 'y\nn\n' | git add -p liczby.txt > /dev/null             # pierwszy fragment tak, drugi nie
git diff --cached | grep -E '^[-+][^-+]'     # -2 / +DWA                 ← w indeksie
git diff | grep -E '^[-+][^-+]'              # -28 / +DWADZIESCIA_OSIEM  ← zostało w katalogu roboczym
git commit -qm "tylko DWA"
```
To odpowiednik `space` na fragmencie w lazygit: `git add -p` czyta odpowiedzi ze stdin, więc da się
nim sterować skryptem — kolejność fragmentów jest taka jak w `git diff`. Pojedyncze linie wewnątrz
fragmentu: odpowiedź `s` (podziel) albo przygotowana łatka i `git apply --cached`.

### Przepis 12. Cofnięcie pomyłki przez reflog (odpowiednik `z`)
```bash
git reset -q --hard HEAD~1; git log --oneline | head -1     # 3e69541 liczby      ← commit „zniknął”
git reset -q --hard 'HEAD@{1}'; git log --oneline | head -1 # 447fb5d tylko DWA  ← przywrócony
```
Cofanie w lazygit (`z`) działa na tej samej zasadzie: przechodzi po reflogu. Reflog jest lokalny i
wygasa (domyślnie po 90 dniach dla osiągalnych wpisów) — nie zastępuje kopii zapasowej ani wypchnięcia
gałęzi. `git reset --hard` usuwa też niezatwierdzone zmiany w plikach; zrób `git stash` przed próbami.

### Przepis 13. Porządki po nieudanym rebase
```bash
git status | head -3            # „interactive rebase in progress” / konflikt
git rebase --abort               # powrót do stanu sprzed rebase (w lazygit: m → abort)
git log --oneline | head -3
```
Sprawdzone przy próbie `--autosquash`, w której fixup kolidował z późniejszym commitem: `git rebase
--abort` przywrócił historię (`fixup! funkcja`, `tmp`, `funkcja`). W lazygit menu `m` pokazuje te same
opcje: kontynuuj, pomiń, przerwij.

### Przepis 14. Uzupełnianie w powłoce i skrót do repozytoriów
```bash
lazygit completion bash | head -2     # # bash completion for lazygit / _lazygit_complete() {  (14 linii)
eval "$(lazygit completion bash)"     # np. w ~/.bashrc człowieka; zsh: `lazygit completion zsh` (#compdef lazygit)
alias lg='lazygit -ucf "$HOME/projekty/narzedzia/lazygit.yml"'
```
`ctrl+r` w lazygit otwiera listę ostatnich repozytoriów (zapisywaną w katalogu stanu
`~/.local/state/lazygit`), więc przy pracy na kilku projektach klienta nie trzeba wychodzić z programu.

## 8. Integracja z innymi programami serwera

- **`delta`** — renderer diffów (przepis 6).
- **`bramka`**, **`staticcheck`**, **`gotestsum`** — jako `customCommands` (przepis 7).
- **`lefthook`**, **`pre-commit`**, **`commitlint`** — haki uruchamiają się przy commicie z lazygit;
  `w` (commit bez haków) je pomija.
- **`gh`** — tworzenie i przegląd PR; lazygit tylko otwiera adres (`o`, `G`, `ctrl+y`).
- **`direnv`** — lazygit uruchomiony z powłoki z hakiem direnv dziedziczy zmienne projektu (także w
  `customCommands`).
- **`git`** — wszystko, co agent musi zrobić sam (sekcja 6).

## 9. Wydajność

- Interfejs odświeża stan co `refresher.refreshInterval: 10` s, pobiera zdalne co `fetchInterval: 60` s
  (`git.autoFetch: true`) i sprawdza zmiany zewnętrzne co 2 s — w bardzo dużych repozytoriach lub przy
  wolnym zdalnym wyłącz `autoFetch`.
- Log gałęzi rysowany jest poleceniem `git.branchLogCmd` (`git log --graph --color=always …`) — przy
  historii liczonej w setkach tysięcy commitów ustaw `git.log.showWholeGraph: false` (domyślne).
- Duże diffy z deltą rysują się wolniej niż zwykłe (delta koloruje składnię) — w razie potrzeby drugi
  renderer bez delty i przełączanie `|`.

## 10. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| W sesji agenta nic się nie dzieje, proces wisi | brak prawdziwego terminala | nie uruchamiaj lazygit w automatyzacji; `git` |
| `The config at '…' has a validation error.` | błąd w YAML lub nieznana wartość | treść komunikatu wskazuje klucz (np. kontekst, `command`) |
| Delta nie działa po aktualizacji | stary klucz `git.paging.pager` | `git.diffRenderers` z `type: stdinFilter` |
| Commit bez haków niechcący | `w` zamiast `c` | cofnij `z` lub `git reset --soft HEAD~1`, commit ponownie |
| Rebase „zawisł” | konflikt lub edycja w toku | `m` → kontynuuj / przerwij |
| Utracony commit po resecie | operacja destrukcyjna | `z` w lazygit albo `git reflog` |
| Pusty `~/.config/lazygit/config.yml` | utworzony przy pierwszym starcie | konfiguracja w `-ucf`; plik można usunąć |
| Pytanie o aktualizację | `update.method: prompt` | `update: {method: never}` |

## 11. Checklista

- [ ] lazygit tylko dla człowieka w terminalu; agent — polecenia git z sekcji 6.
- [ ] Konfiguracja zespołu w repozytorium (`-ucf`), sprawdzona przy starcie.
- [ ] `update.method: never`, `gui.language: pl` według potrzeb.
- [ ] Delta przez `git.diffRenderers`; bramka i linter jako `customCommands`.
- [ ] Commit bez haków (`w`) tylko świadomie; przed pushem `bramka`.
- [ ] Przed rebase/squash wypchniętej gałęzi — uzgodnienie z zespołem (zmiana historii).
- [ ] Przed ryzykownymi operacjami (reset, rebase, odrzucenie zmian `x`) — `git stash` lub gałąź zapasowa;
      `z` i reflog cofają commity, ale nie przywrócą niezatwierdzonych zmian w plikach.
- [ ] Polecenia z `customCommands` testuję najpierw w zwykłym terminalu (ten sam katalog, te same zmienne).

## 12. Ścieżka nauki

1. **Start:** przepis 1, klawisz `?` w każdym panelu, poruszanie się `1`–`5`.
2. **Codzienność:** przepis 2 (częściowy commit), `A`, stash, push/pull.
3. **Historia:** przepisy 3 i 5 — fixup, squash, kolejność, cherry-pick; `z` jako siatka bezpieczeństwa.
4. **Konflikty:** przepis 4.
5. **Konfiguracja:** przepisy 6–10 — delta, własne polecenia, język, pliki konfiguracji.
6. **Zaawansowane:** bisect (`b`), tryb filtra (`-f`), menu porównań (`W`), worktree, odpowiedniki
   git z sekcji 6 do automatyzacji tych samych czynności.

## 13. Licencja

lazygit — licencja **MIT** (plik `LICENSE` obok binarki); swobodne użycie komercyjne.
