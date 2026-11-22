<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# tools/sync-wewnetrzne — eksport repozytoriów wewnętrznych do katalogów komponentów

## Cel

Nexus Home, Nexus Mail i Nexus One mają na serwerze własne repozytoria git (własna historia, gałęzie, worktree),
a na GitHubie są zwykłymi katalogami monorepo `danaco-nexus-1.0` (`nexus-home/`, `nexus-mail/`, `nexus-one/`).
To narzędzie przenosi drzewo gałęzi `main` repozytorium wewnętrznego do katalogu komponentu w monorepo —
jednokierunkowo (repozytorium wewnętrzne → monorepo) — i pilnuje, żeby oba nie rozjechały się.

Układ:

| Punkt | Rozstrzygnięcie |
|---|---|
| położenie repozytoriów wewnętrznych | `internal-repositories/<komponent>/` w drzewie głównym monorepo; katalog ignorowany (`/internal-repositories/` w `.gitignore`), więc git monorepo nie widzi zagnieżdżonych `.git` |
| bez submodułów | w monorepo są zwykłe pliki; nie ma gitlinków ani `.gitmodules` |
| eksport | obiekty git, nie kopia plików: drzewo `main` repozytorium wewnętrznego staje się drzewem katalogu komponentu 1:1 (treść, prawa wykonania, dowiązania, także pliki pasujące do `.gitignore` monorepo); jeden commit monorepo na komponent ze znacznikiem `Sync-wewnetrzne: <komponent> <sha>` i listą przeniesionych commitów; historia repozytorium wewnętrznego nie trafia do refów monorepo |
| kierunek | tylko repozytorium wewnętrzne → monorepo; katalogu komponentu w monorepo nie edytuje się (hak `pre-commit` odrzuca takie commity) |
| kontrola rozjazdu | równość hashy drzew: `main^{tree}` repozytorium wewnętrznego = `<rewizja>:<komponent>` monorepo; przy commicie (hak `pre-commit`), przy budowie wydania (`wydania/kopia-budowy.sh`) i na żądanie (`sprawdz`, `lista`) |
| wywołanie | `eksportuj` po commicie na `main` repozytorium wewnętrznego (hak `post-commit` przypomina) i przed wydaniem; wydanie z rewizji niezgodnej z repozytorium wewnętrznym jest wstrzymane |
| gitleaks | repozytoria wewnętrzne mają własne `.gitleaksignore` (fingerprinty ich historii); push monorepo sprawdza hak `pre-push` (`tools/git-hooks/pre-push`, instalowany przez `zainstaluj-haki`) na zakresie commitów monorepo; nowa gałąź: tylko commity, których zdalne jeszcze nie ma; skan przez SSH ma limit czasu; dodatkowo `ruff check .` |

## Kto korzysta

Konto `danaco-official` i sesje Code CLI pracujące nad komponentami (eksport po zmianach), skrypty wydań
(`wydania/kopia-budowy.sh` wywołuje `sprawdz --rewizja`), hak `pre-commit` monorepo, hak `post-commit`
repozytoriów wewnętrznych.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis i układ | danaco-official | tak |
| `sync-wewnetrzne` | polecenia `lista`, `sprawdz`, `eksportuj`, `zainstaluj-haki` (instaluje haki `pre-commit` i `pre-push` monorepo oraz `post-commit` repozytoriów wewnętrznych; opis: `sync-wewnetrzne --help`) | danaco-official | tak |
| `komponenty.tsv` | komponenty: katalog w monorepo, repozytorium wewnętrzne (ścieżka w drzewie głównym), gałąź | danaco-official | tak |
| `hak-pre-commit-monorepo` | wzór haka `pre-commit` monorepo (instaluje `zainstaluj-haki` do wspólnego `.git/hooks`) | danaco-official | tak |
| `../git-hooks/pre-push` | hak `pre-push` monorepo: ochrona `main`, gitleaks, `ruff check .` (instaluje go `zainstaluj-haki` do wspólnego `.git/hooks`; plik leży w `tools/git-hooks/`) | danaco-official | tak |
| `hak-post-commit-wewnetrzne` | wzór haka `post-commit` repozytoriów wewnętrznych (przypomnienie o eksporcie) | danaco-official | tak |
| `testy/` | testy na monorepo próbnym w katalogu tymczasowym (pytest) | danaco-official | tak |

## Sprzątanie

Nic nie przyrasta: eksport używa tymczasowego indeksu w `$TMPDIR` (usuwany od razu) i tymczasowego refa
`refs/sync-wewnetrzne/<komponent>` (usuwany po commicie).

## Użycie

```bash
M=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0
$M/tools/sync-wewnetrzne/sync-wewnetrzne lista                  # stan komponentów
$M/tools/sync-wewnetrzne/sync-wewnetrzne sprawdz                # kod 0 zgodne, 1 rozjazd, 2 błąd
$M/tools/sync-wewnetrzne/sync-wewnetrzne eksportuj nexus-mail   # commit na bieżącej gałęzi monorepo
$M/tools/sync-wewnetrzne/sync-wewnetrzne zainstaluj-haki        # po klonie i po zmianie haków (pre-commit, pre-push, post-commit)
pytest -q $M/tools/sync-wewnetrzne/testy
```

Zmiana komponentu: commit w `internal-repositories/<komponent>` (gałąź robocza, scalenie do `main`), potem
`eksportuj <komponent>` w monorepo i push monorepo (`sudo danaco-git-push --zdalnie danaco-nexus <monorepo> origin main`).
Haków nie włącza się przez `core.hooksPath`: git przestałby czytać `.git/hooks/pre-commit`, a z nim zakaz edycji
katalogów komponentów.
Nowy komponent: wiersz w `komponenty.tsv`, repozytorium w `internal-repositories/`, pierwszy `eksportuj`.
