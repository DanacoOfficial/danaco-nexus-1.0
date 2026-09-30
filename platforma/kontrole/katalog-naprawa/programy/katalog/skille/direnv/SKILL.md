---
name: direnv
description: >-
  direnv 2.37.1 — zmienne środowiska ładowane z pliku .envrc (lub .env) projektu: przy wejściu do
  katalogu w powłoce człowieka (hak), a w skryptach i sesjach agenta jawnie przez direnv exec KATALOG
  POLECENIE. Każda treść .envrc wymaga zatwierdzenia (direnv allow), zmiana pliku blokuje go ponownie.
  Biblioteka poleceń — PATH_add, dotenv, source_up, watch_file, layout python3, env_vars_required.
  Użyj, gdy projekt ma .envrc, gdy trzeba ustawić zmienne i ścieżki per katalog albo uruchomić
  polecenie w środowisku projektu. Wersje narzędzi — mise; sekrety nie trafiają do .envrc w git.
---

# direnv — środowisko projektu z pliku `.envrc`

## 1. Do czego służy i kiedy sięgać

direnv wykonuje plik `.envrc` (skrypt bash) z katalogu projektu lub najbliższego katalogu nadrzędnego
i przenosi wynikowe zmienne środowiska do powłoki albo do uruchamianego polecenia. Typowe zastosowania:
- ustawienia projektu: `APP_TRYB=dev`, `APP_PORT=8081`, adres bazy testowej, nazwa profilu chmury;
- `PATH_add bin` — skrypty projektu dostępne jako polecenia (sprawdzone: `narzedzie` z `bin/`);
- wczytanie pliku `.env` (`dotenv .env.lokalne`) i dziedziczenie ustawień z katalogu nadrzędnego
  (`source_up`) — np. wspólne ustawienia klienta dla wielu repozytoriów;
- automatyczne środowisko Pythona (`layout python3` tworzy `.direnv/python-3.13`);
- wymaganie zmiennych, bez których projekt nie ruszy (`env_vars_required`).

**Bezpieczeństwo:** `.envrc` to kod wykonywany przez bash. direnv nie wykona pliku, dopóki go nie
zatwierdzisz (`direnv allow`), a każda zmiana treści unieważnia zgodę (sprawdzone: dopisanie linii →
`… is blocked. Run 'direnv allow' to approve its content`). Przed `allow` zawsze przeczytaj plik —
zwłaszcza w cudzym repozytorium.

### Tryb człowieka i tryb agenta

| Kto | Jak | Uwagi |
|---|---|---|
| Człowiek w interaktywnej powłoce | `eval "$(direnv hook bash)"` w `.bashrc` — zmienne ładują się przy `cd` i znikają przy wyjściu | hak działa tylko w powłoce interaktywnej |
| Agent, skrypt, CI, cron | `direnv exec KATALOG POLECENIE…` albo `eval "$(direnv export bash)"` | sesje agenta nie uruchamiają haka — zawsze jawnie |

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Różnica | Kiedy wybrać |
|---|---|---|
| `direnv` | dowolny skrypt bash per katalog, zatwierdzanie, zagnieżdżanie (`source_up`), eksport do wielu formatów | zmienne i ścieżki projektu, środowisko wielu repozytoriów klienta |
| `mise` (`/danaco/programy/bin/mise`) | **wersje narzędzi** (node, python, go) per projekt + zmienne `[env]` w `mise.toml` | gdy potrzebna konkretna wersja interpretera; może współpracować z direnv |
| `dotenv run` (środowisko `python-narzedzia`) | tylko plik `.env` dla jednego polecenia, bez zatwierdzania | jednorazowe uruchomienie z `.env` |
| `/etc/profile.d/51-danaco-cache.sh` | zmienne serwera (cache, TMPDIR) dla wszystkich | ustawienia globalne; nie duplikuj ich w `.envrc` |
| `envsubst` | podstawianie zmiennych w szablonach plików | generowanie konfiguracji z szablonu |

### Współpraca z `bramka`

`bramka` sama ustawia `TMPDIR`, `XDG_CACHE_HOME` i `PATH` narzędzi serwera, nie czyta `.envrc`. Jeśli
testy projektu potrzebują zmiennych z `.envrc` (adres bazy testowej, tryb), uruchamiaj bramkę w
środowisku projektu: `direnv exec . bramka` — zmienne z `.envrc` trafią do testów, a bramka i tak
nadpisze swoje katalogi tymczasowe.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `direnv` → `/danaco/programy/bin/direnv` → `/danaco/programy/kod/narzedzia/direnv/direnv` |
| Wersja | `2.37.1` (`direnv version`) |
| Źródło | plik `ZRODLO`: `direnv.linux-amd64` z wydania v2.37.1 |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "direnv"`, wywołanie `direnv allow . && direnv exec . polecenie` |
| Konfiguracja | `DIRENV_CONFIG` = `~/.config/direnv` (nie istnieje); plik `direnv.toml` |
| Zgody | `~/.local/share/direnv/allow/<skrót>` i `…/deny/` — fizycznie `/danaco/cache/konta/$USER/local/share/direnv` (`~/.local` to dowiązanie do cache konta) |
| Powłoka | `bash_path /usr/bin/bash` (`direnv status`) |

## 3. Pliki tymczasowe, cache, dane

- Zgody (`allow`, `deny`) to małe pliki z sumą SHA-256 ścieżki i treści w
  `/danaco/cache/konta/$USER/local/share/direnv`; `direnv prune` usuwa wpisy dla nieistniejących plików.
- `layout python3` tworzy środowisko w **katalogu projektu**: `.direnv/python-3.13` (z plikiem
  `CACHEDIR.TAG`) — dopisz `.direnv/` do `.gitignore`. Można przenieść układy poza projekt, definiując
  w `.envrc` funkcję `direnv_layout_dir` (np. zwracającą katalog w `$XDG_CACHE_HOME`).
- Konfigurację (`direnv.toml`) trzymaj w katalogu wskazanym przez `DIRENV_CONFIG` (np. w
  `$XDG_CONFIG_HOME` projektu lub `$TMPDIR` na próbę) — w `~` konto nie założy nowego pliku.
- Próby rób w `$TMPDIR` = `/danaco/cache/konta/$USER/tmp`.

## 4. Pełny przegląd poleceń

| Polecenie | Działanie |
|---|---|
| `direnv allow [ŚCIEŻKA]` (`permit`, `grant`) | zatwierdza `.envrc`/`.env` w obecnej treści |
| `direnv deny [ŚCIEŻKA]` (`block`, `disallow`, `revoke`) | blokuje plik — potem jest **cicho pomijany** (sprawdzone: brak zmiennych, brak komunikatu) |
| `direnv exec KATALOG POLECENIE…` | uruchamia polecenie ze środowiskiem z pierwszego `.envrc`/`.env` w KATALOGU lub wyżej |
| `direnv export SHELL` | różnica środowiska jako kod dla: `bash`, `zsh`, `fish`, `pwsh`, `tcsh`, `elvish`, `murex`, `vim`, `json`, `gha` (GitHub Actions), `systemd`, `gzenv` |
| `direnv hook SHELL` | kod haka do pliku startowego powłoki |
| `direnv edit [ŚCIEŻKA]` | otwiera `.envrc` w `$EDITOR` i zatwierdza po zapisie |
| `direnv reload` | wymusza ponowne załadowanie |
| `direnv status [--json]` | diagnostyka: konfiguracja, znaleziony plik, stan zgody (`allowed 0` = zatwierdzony, `2` = zablokowany) |
| `direnv stdlib` | pełna biblioteka funkcji dostępnych w `.envrc` |
| `direnv prune` | sprząta stare zgody |
| `direnv fetchurl URL [HASH]` | pobiera plik do magazynu adresowanego treścią (np. zewnętrzny skrypt z sumą kontrolną) |
| `direnv version [MIN]` | wersja albo sprawdzenie minimalnej wersji |
| `direnv log [--status\|--error] TEKST` | komunikat w dzienniku direnv (w `.envrc`: `log_status`, `log_error`) |

Najważniejsze funkcje `stdlib` (sprawdzone w `direnv stdlib`): `PATH_add`, `path_add`, `MANPATH_add`,
`load_prefix`, `dotenv`, `dotenv_if_exists`, `source_env`, `source_up`, `source_up_if_exists`,
`find_up`, `watch_file`, `env_vars_required`, `strict_env`, `has`, `expand_path`, `user_rel_path`,
`layout` (`layout_python`, `layout_node`, `layout_go`), `direnv_layout_dir`, `use` (`use_nix`,
`use_flake`), `on_git_branch`, `log_status`.

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Projekt próbny `$TMPDIR/de/proj` z katalogami `bin/` (skrypt `narzedzie`) i `sub/`.

### Przepis 1. Pierwszy `.envrc` i zatwierdzenie
```bash
cat > .envrc <<'EOF'
export APP_TRYB=dev
export APP_PORT=8081
PATH_add bin
EOF
direnv exec . printenv APP_TRYB
# direnv: error …/proj/.envrc is blocked. Run `direnv allow` to approve its content   (kod 1)
direnv allow .
direnv exec . printenv APP_TRYB        # dev
direnv exec . narzedzie                # narzedzie-projektu (z bin/ dzięki PATH_add)
direnv exec sub printenv APP_PORT      # 8081 — podkatalog korzysta z .envrc wyżej
```
Komunikat `direnv: loading …/.envrc` idzie na stderr (z kodami kolorów); w skryptach dodaj `2>/dev/null`.

### Przepis 2. Zmiana pliku unieważnia zgodę
```bash
echo 'export APP_NOWA=1' >> .envrc
direnv exec . printenv APP_NOWA      # … is blocked …
direnv allow . && direnv exec . printenv APP_NOWA     # 1
```
Zgoda dotyczy konkretnej treści — każda edycja (także przez `git pull`) wymaga ponownego przejrzenia
i `allow`. To celowe: repozytorium nie może po cichu podmienić wykonywanego kodu.

### Przepis 3. Plik `.env` z poziomu `.envrc`
```bash
printf 'BAZA_NAZWA=sklep\nBAZA_PORT=5432\n' > .env.lokalne
printf 'dotenv .env.lokalne\nwatch_file .env.lokalne\n' >> .envrc
direnv allow . && direnv exec . printenv BAZA_NAZWA     # sklep
```
`dotenv_if_exists` nie zgłasza błędu, gdy pliku brak (np. `.env.lokalne` tylko u niektórych osób).
`watch_file` sprawia, że hak powłoki przeładuje środowisko po zmianie tego pliku.

### Przepis 4. Wspólne ustawienia z katalogu nadrzędnego
```bash
printf 'export ORG=danaco\n' > ../.envrc && direnv allow ..
printf 'source_up\nexport P2=1\n' > ../proj2/.envrc && direnv allow ../proj2
direnv exec ../proj2 printenv ORG       # danaco
```
direnv ładuje tylko **najbliższy** `.envrc`; bez `source_up` ustawienia katalogu nadrzędnego nie
działają w podkatalogu, który ma własny plik. Każdy plik w łańcuchu wymaga osobnego `allow`.

### Przepis 5. Wymagane zmienne
```bash
printf 'env_vars_required KLUCZ_API\n' >> .envrc && direnv allow .
direnv exec . true
# direnv: env var KLUCZ_API is required but missing/empty      — ale kod wyjścia 0!
```
Sprawdzone: brak wymaganej zmiennej daje komunikat, lecz `direnv exec` **nie kończy się błędem**
(polecenie się wykonuje). Jeśli brak zmiennej ma zatrzymać skrypt, sprawdź ją sam:
`direnv exec . sh -c ': "${KLUCZ_API:?brak KLUCZ_API}"; polecenie'`.

### Przepis 6. Środowisko Pythona dla projektu
```bash
printf 'layout python3\n' > .envrc && direnv allow .
direnv exec . python -c "import sys; print(sys.prefix)"
# …/py/.direnv/python-3.13        (utworzone przy pierwszym wejściu, ~1 s)
```
Interpreter bazowy to pierwszy `python3` w `PATH` — po `sciezki.sh` jest nim środowisko
`python-narzedzia` (3.13). Pakiety instaluj w tym środowisku przez `uv pip install --python .direnv/python-3.13/bin/python …`.

### Przepis 7. Eksport do skryptu, CI, systemd
```bash
eval "$(direnv export bash 2>/dev/null)"; printenv APP_PORT      # 8081 w bieżącym skrypcie
direnv export json 2>/dev/null | jq 'keys'                        # APP_PORT, APP_TRYB, BAZA_…, DIRENV_DIR, PATH …
direnv export systemd 2>/dev/null | grep APP_TRYB                 # APP_TRYB=dev — format EnvironmentFile
direnv export gha 2>/dev/null >> "$GITHUB_ENV"                    # GitHub Actions (format z ogranicznikami)
```
`export bash` wypisuje `export NAZWA=$'wartość'` — wartości trafiają na ekran; przy sekretach nie
wyświetlaj wyniku, tylko go wykonuj (`eval`).

### Przepis 8. Zablokowanie cudzego `.envrc`
```bash
direnv deny ../proj2
direnv exec ../proj2 printenv P2; echo $?     # nic, kod 1 (zmiennej nie ma) — bez ostrzeżenia
direnv status                                  # Found RC allowed 2  ← zablokowany
```

### Przepis 9. Zaufane katalogi bez ręcznego `allow` (konfiguracja)
```toml
# $DIRENV_CONFIG/direnv.toml
[whitelist]
prefix = [ "/danaco/cache/konta/admin/tmp/rozb/de/zaufane" ]
[global]
load_dotenv = true
hide_env_diff = true
```
```bash
DIRENV_CONFIG="$TMPDIR/de/cfg" direnv exec "$TMPDIR/de/zaufane/a" printenv ZAUF       # 1 — bez allow
DIRENV_CONFIG="$TMPDIR/de/cfg" direnv allow "$TMPDIR/de/tylkoenv/.env"
DIRENV_CONFIG="$TMPDIR/de/cfg" direnv exec "$TMPDIR/de/tylkoenv" printenv Z_ENV      # tak — sam .env
```
`load_dotenv = true` pozwala używać samego `.env` bez `.envrc` (domyślnie wyłączone — bez tej opcji
`.env` jest ignorowany). Prefiks zaufania ustawiaj tylko dla katalogów, których treść kontrolujesz.

### Przepis 10. Diagnostyka
```bash
direnv status
# DIRENV_CONFIG /danaco/uzytkownik/admin/.config/direnv
# bash_path /usr/bin/bash
# warn_timeout 5s
# Found RC path …/proj/.envrc
# Found RC allowed 0
direnv status --json | jq '.state'
```

### Przepis 11. Hak w powłoce człowieka
```bash
eval "$(direnv hook bash)"      # np. w ~/.bashrc (istniejący plik konta)
cd projekt                      # hak ładuje .envrc i wypisuje zmienione zmienne
cd ..                           # po wyjściu z katalogu zmienne są wycofywane
```
Hak definiuje funkcję `_direnv_hook` wywoływaną przy każdym znaku zachęty. Nie dodawaj go w
skryptach nieinteraktywnych — tam `direnv exec`.

### Przepis 12. `.envrc` do repozytorium bez sekretów
```bash
# .envrc (w git)
export APP_TRYB=dev
PATH_add bin
dotenv_if_exists .env.lokalne     # sekrety tylko lokalnie
# .gitignore
.env.lokalne
.direnv/
```
Sekrety trzymaj poza repozytorium (na serwerze: `~/.sekrety`, pliki z prawami 600). Na serwerze hook
„Straż sekretów” sesji agenta blokuje wypisywanie wartości (`cat .env`, `echo $ZMIENNA`) — sprawdzaj
obecność: `direnv exec . sh -c '[ -n "$KLUCZ_API" ] && echo jest'`.

### Przepis 13. Kod wyjścia polecenia przechodzi przez `direnv exec`
```bash
direnv exec . sh -c 'exit 7' 2>/dev/null; echo $?      # 7
```
Dzięki temu `direnv exec . bramka`, `direnv exec . gotestsum -- ./...` itp. można bezpiecznie
używać w skryptach i CI — porażka testów jest porażką całego polecenia.

### Przepis 14. `strict_env` — błąd w `.envrc` zatrzymuje wszystko
```bash
printf 'strict_env
export A=1
false
export B=2
' > .envrc && direnv allow .
direnv exec . sh -c 'echo "A=${A:-brak} B=${B:-brak}"' 2>/dev/null; echo $?
# (nic)  1        ← direnv: error exit status 1, polecenie się nie wykonało
printf 'export A=1
false
export B=2
' > .envrc && direnv allow .
direnv exec . sh -c 'echo "A=${A:-brak} B=${B:-brak}"' 2>/dev/null
# A=1 B=2         ← bez strict_env błąd w środku pliku jest ignorowany
```
`strict_env` włącza `set -euo pipefail` dla dalszej części `.envrc`. W plikach, od których zależą
testy lub wdrożenia, zaczynaj od `strict_env` — połowicznie załadowane środowisko jest gorsze niż żadne.

### Przepis 15. Różne ustawienia zależnie od gałęzi git
```bash
cat > .envrc <<'EOF2'
if on_git_branch main; then
  export APP_BAZA=produkcyjna_kopia
else
  export APP_BAZA=testowa
fi
EOF2
direnv allow .
direnv exec . printenv APP_BAZA 2>/dev/null     # na main: produkcyjna_kopia
git checkout -qb funkcja
direnv exec . printenv APP_BAZA 2>/dev/null     # testowa
```
`on_git_branch` bez argumentu sprawdza tylko, czy katalog jest repozytorium git. Przełączenie gałęzi
nie zmienia treści `.envrc`, więc nie wymaga ponownego `allow`.

### Przepis 16. Własna funkcja `use_…` dla wielu projektów
```bash
mkdir -p "$DIRENV_CONFIG/lib"
cat > "$DIRENV_CONFIG/lib/danaco.sh" <<'EOF2'
use_danaco() {
  export DANACO_KLIENT="$1"
  log_status "klient: $1"
}
EOF2
printf 'use danaco wolczanska
' > .envrc && direnv allow .
direnv exec . printenv DANACO_KLIENT
# direnv: klient: wolczanska
# wolczanska
```
Pliki z `lib/` w katalogu konfiguracji są wczytywane przed każdym `.envrc`, a `use NAZWA ARG` wywołuje
funkcję `use_NAZWA ARG`. Sprawdzone z `DIRENV_CONFIG="$TMPDIR/de/cfg3"` — ten sam mechanizm pozwala
trzymać wspólne ustawienia klientów (profile, adresy środowisk testowych) poza repozytoriami.

### Przepis 17. Monorepozytorium — ścieżki względem korzenia
```bash
# mono/go.work istnieje; plik mono/uslugi/api/.envrc:
KORZEN=$(dirname "$(find_up go.work)")
export KORZEN
export NARZEDZIA=$(expand_path ../../narzedzia)
```
```bash
direnv exec mono/uslugi/api sh -c 'echo "$KORZEN $NARZEDZIA"' 2>/dev/null
# …/de/mono …/de/mono/narzedzia
```
`find_up PLIK` szuka pliku w katalogu `.envrc` i wyżej (zwraca pełną ścieżkę), `expand_path` zamienia
ścieżkę względną na bezwzględną liczoną od katalogu `.envrc` — dzięki temu zmienne są poprawne
niezależnie od tego, skąd wywołasz `direnv exec`.

### Przepis 18. Porządek w zgodach
```bash
ls /danaco/cache/konta/$USER/local/share/direnv/allow | wc -l     # 12
rm -rf "$TMPDIR/de/k1"                                            # usunięty projekt próbny
direnv prune
ls /danaco/cache/konta/$USER/local/share/direnv/allow | wc -l     # 11 — wpis usuniętego projektu zniknął
```
Zgody nie wygasają same; `direnv prune` po sprzątaniu `$TMPDIR` (który i tak czyści `systemd-tmpfiles`
po 2 dniach) usuwa wpisy dla plików, których już nie ma.

### Przepis 19. Wzorcowy `.envrc` projektu (sprawdzony w całości)
```bash
strict_env                                  # błąd w pliku = brak środowiska, nie połowa
source_up_if_exists                         # ustawienia klienta z katalogu wyżej, jeśli są
dotenv_if_exists .env.lokalne               # sekrety i ustawienia osobiste (w .gitignore)
watch_file .env.lokalne pyproject.toml      # przeładowanie po zmianie tych plików
PATH_add bin                                # skrypty projektu jako polecenia
layout python3                              # .direnv/python-3.13
export APP_TRYB="${APP_TRYB:-dev}"          # wartość domyślna, którą można nadpisać z zewnątrz
```
```bash
direnv allow . && direnv exec . sh -c 'echo "$APP_TRYB $VIRTUAL_ENV"; command -v python' 2>/dev/null
# dev …/wzor/.direnv/python-3.13
# …/wzor/.direnv/python-3.13/bin/python        (kod 0)
```
`layout python3` ustawia także `VIRTUAL_ENV`, więc narzędzia rozpoznające aktywne środowisko (np. `uv
pip`, `pytest`) działają bez dodatkowej konfiguracji.

## 6. Integracja z innymi programami serwera

- **`mise`** — wersje interpreterów; `.envrc` może zawierać `use mise` (gdy mise jest skonfigurowane),
  albo same zmienne w `mise.toml` bez direnv.
- **`uv`**, **`python-narzedzia`** — `layout python3` i instalacja pakietów w `.direnv`.
- **`bramka`**, **`gotestsum`**, **`pytest`** — uruchamiane przez `direnv exec .` dostają zmienne projektu.
- **`lefthook`**, **`pre-commit`** — haki git nie ładują `.envrc` samoczynnie; w poleceniu haka użyj
  `direnv exec . …`.
- **`jq`** — obróbka `direnv export json`/`status --json`.
- **`systemd`** — `direnv export systemd` jako `EnvironmentFile` usługi.

## 7. Wydajność

- `direnv exec` z prostym `.envrc`: kilkadziesiąt milisekund (uruchomienie bash + różnica środowiska).
- `layout python3` przy pierwszym wejściu tworzy środowisko (~1 s), potem tylko je aktywuje.
- Ciężkie operacje w `.envrc` (pobieranie, kompilacja) spowalniają **każde** wejście do katalogu;
  direnv ostrzega po `warn_timeout` (5 s). Przenieś je do jawnych poleceń (`make`, `mise install`).

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `… .envrc is blocked. Run 'direnv allow'` | plik nowy lub zmieniony | przejrzyj treść, `direnv allow .` |
| Zmienne nie działają w sesji agenta | brak haka w powłoce nieinteraktywnej | `direnv exec . polecenie` |
| Zmiennych brak, bez komunikatu | plik zablokowany (`deny`) albo sam `.env` bez `load_dotenv` | `direnv status`; `allow` lub `dotenv` w `.envrc` |
| Ustawienia nadrzędnego katalogu znikają | podkatalog ma własny `.envrc` | `source_up` |
| `env var X is required but missing/empty`, a skrypt i tak działa | `env_vars_required` nie zmienia kodu wyjścia | własne sprawdzenie `${X:?…}` |
| Kody `[31m` w logach | kolorowe komunikaty na stderr | `2>/dev/null` lub filtr ANSI |
| `.direnv/` w `git status` | `layout` w katalogu projektu | `.gitignore` albo `direnv_layout_dir` |
| Sekret w historii git | `.envrc` z hasłem zatwierdzony | rotacja klucza (skill `trufflehog`), `dotenv_if_exists` z plikiem ignorowanym |
| Powolne `cd` | ciężki `.envrc` | przenieś operacje do jawnych poleceń |

## 9. Checklista

- [ ] `.envrc` przeczytany przed `direnv allow`, szczególnie w cudzym repozytorium.
- [ ] W skryptach i sesjach agenta `direnv exec KATALOG …`, nie hak.
- [ ] Sekrety w pliku ignorowanym przez git (`dotenv_if_exists`), nigdy w `.envrc`.
- [ ] `.direnv/` w `.gitignore`.
- [ ] Wymagane zmienne sprawdzane także w poleceniu (kod wyjścia).
- [ ] Ustawienia serwera (`TMPDIR`, cache) nie są nadpisywane w `.envrc`.
- [ ] Konfiguracja przez `DIRENV_CONFIG` poza `~`; prefiksy zaufania tylko dla własnych katalogów.

## 10. Ścieżka nauki

1. **Start:** przepisy 1 i 2 — plik, zgoda, unieważnienie zgody.
2. **Biblioteka:** przepisy 3, 4, 6 — `dotenv`, `source_up`, `layout python3`; przejrzyj `direnv stdlib`.
3. **Automatyzacja:** przepis 7 — `exec`, `export bash/json/systemd/gha`.
4. **Bezpieczeństwo:** przepisy 8, 9, 12 — blokowanie, zaufane katalogi, sekrety poza repozytorium.
5. **Diagnostyka:** przepis 10 i sekcja 8.
6. **Zaawansowane:** własne funkcje w `~/.config/direnv/lib/*.sh` (lub w katalogu `DIRENV_CONFIG`),
   `direnv_layout_dir`, `on_git_branch`, połączenie z `mise` i hakami git.

## 11. Licencja

direnv — licencja **MIT**; swobodne użycie komercyjne.
