---
name: commitlint
description: >-
  commitlint 21.2.3 — sprawdzanie komunikatów commitów według Conventional Commits (typ(zakres): opis):
  dozwolone typy, zakresy, wielkość liter, kropka na końcu, długość nagłówka i linii treści, pusta linia
  przed treścią, odnośniki do zgłoszeń. Wejście ze stdin, pliku (--edit w haku commit-msg), zakresu
  historii (--from/--to, --last); konfiguracja commitlint.config.mjs; kody 0/1, w trybie --strict 2 i 3.
  Użyj, gdy zespół wymaga formatu commitów (changelog, semantyczne wersje), w haku i w CI dla PR. Na tym
  serwerze wbudowaną konfigurację włącza --default-config — wywołanie z katalogiem pakietu z rejestru nie działa.
---

# commitlint — format komunikatów commitów

## 1. Do czego służy i kiedy sięgać

commitlint parsuje komunikat commitu (nagłówek, treść, stopkę) i sprawdza go regułami. Najczęściej
używa się zestawu **Conventional Commits** (`@commitlint/config-conventional`):
```
typ(zakres)!: opis zmiany                ← nagłówek ≤ 100 znaków, opis małą literą, bez kropki
                                          ← pusta linia
Treść: dlaczego i co się zmieniło.       ← linie ≤ 100 znaków
                                          ← pusta linia
BREAKING CHANGE: …   Refs: DAN-123       ← stopka
```
Typy: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`
(sprawdzone w `--print-config`). Wykrzyknik `feat!:` / `fix!:` oznacza zmianę niezgodną wstecz.

Po co: automatyczny dziennik zmian i numer wersji (feat → minor, fix → patch, `!` → major), czytelna
historia, filtrowanie (`git log --grep '^fix'`), powiązanie z zadaniami (`DAN-123`).

Wyniki z serwera (konfiguracja domyślna):

| Komunikat | Wynik |
|---|---|
| `feat: dodaj eksport faktur do CSV` | poprawny (kod 0) |
| `fix!: zmiana formatu numeru faktury` | poprawny |
| `Dodano eksport` | `✖ subject may not be empty [subject-empty]`, `✖ type may not be empty [type-empty]` |
| `feat(faktury): Dodaj eksport.` | `✖ subject must not be sentence-case [subject-case]`, `✖ subject may not end with full stop [subject-full-stop]` |
| `naprawa: literówka` | `✖ type must be one of [build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test] [type-enum]` |
| nagłówek 116 znaków | `✖ header must not be longer than 100 characters, current length is 116 [header-max-length]` |
| treść bez pustej linii po nagłówku | `⚠ body must have leading blank line [body-leading-blank]` (ostrzeżenie) |

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Relacja | Kiedy wybrać |
|---|---|---|
| `commitlint` | format komunikatu commitu | konwencja commitów w zespole |
| `lefthook`, `pre-commit` | uruchamiają commitlint w haku `commit-msg` | automatyczne pilnowanie przy każdym commicie |
| `codespell`, `copy-sprawdz` | literówki / język w treści komunikatu | jakość opisu, nie format |
| `git` (`commit.template`) | szablon komunikatu w edytorze | podpowiedź formatu dla ludzi |
| `gh` | PR i ich tytuły | sprawdzanie tytułu PR (squash merge) tym samym commitlintem (przepis 9) |

### Współpraca z `bramka`

`bramka` ocenia kod (testy dotknięte zmianą względem `HEAD` lub `--od REV`), komunikatów commitów nie
sprawdza, a `.bramka.toml` nie przyjmuje własnych poleceń. W praktyce oba działają w hakach: `commit-msg`
→ commitlint (format opisu), `pre-push` → `bramka` (testy). W CI dla PR: `commitlint --from main --to HEAD`
obok `bramka --przed-scaleniem`.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `commitlint` → `/danaco/programy/bin/commitlint` → `/danaco/programy/kod/narzedzia/node-jakosc/node_modules/.bin/commitlint` |
| Wersja | `@commitlint/cli@21.2.3` |
| Konfiguracja konwencjonalna | `/danaco/programy/kod/narzedzia/node-jakosc/node_modules/@commitlint/config-conventional/lib/index.js` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "commitlint"` |
| Komunikaty pomocy | po polsku (`Opcje:`, `domyślny`, `ciąg znaków`) — z `LANG=pl_PL.UTF-8`; komunikaty reguł po angielsku |

**Uwaga — wywołanie z rejestru nie działa.** `echo 'feat: opis' | commitlint --extends
/danaco/programy/kod/narzedzia/node-jakosc/node_modules/@commitlint/config-conventional` kończy się
(sprawdzone):
```
Error [ERR_UNSUPPORTED_DIR_IMPORT]: Directory import '…/@commitlint/config-conventional' is not supported
resolving ES modules … Did you mean to import "…/config-conventional/lib/index.js"?
```
Działają (sprawdzone):
```bash
echo 'feat: opis' | commitlint --default-config                     # wbudowany config-conventional
echo 'feat: opis' | commitlint --extends /danaco/programy/kod/narzedzia/node-jakosc/node_modules/@commitlint/config-conventional/lib/index.js
```
Nazwa pakietu (`--extends @commitlint/config-conventional`) też zawodzi — pakiet nie jest widoczny z
katalogu projektu. Bez żadnej konfiguracji commitlint odpowiada `✖ Please add rules to your
commitlint.config.js`.

## 3. Pliki tymczasowe i konfiguracja

- commitlint nie ma cache. Konfiguracja w repozytorium: `commitlint.config.mjs` (lub `.js`, `.cjs`,
  `.json`, `.yaml`, `.commitlintrc*`, pole `commitlint` w `package.json`).
- W haku `commit-msg` git przekazuje ścieżkę pliku z komunikatem (`.git/COMMIT_EDITMSG`) — commitlint czyta
  go przez `--edit`.
- Próbne repozytoria zakładaj w `$TMPDIR` = `/danaco/cache/konta/$USER/tmp`.

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| (stdin) | komunikat z wejścia, gdy brak `--edit`, `--env`, `--from`, `--to` |
| `-e, --edit [PLIK]` | komunikat z pliku (domyślnie `./.git/COMMIT_EDITMSG`) — do haka |
| `-E, --env ZMIENNA` | komunikat z pliku wskazanego zmienną środowiskową |
| `-f, --from REV`, `-t, --to REV` | zakres historii do sprawdzenia |
| `--from-last-tag` | od ostatniego tagu |
| `-l, --last` | tylko ostatni commit |
| `--git-log-args "…"` | dodatkowe argumenty `git log` (np. `--first-parent --no-merges`) |
| `-g, --config PLIK` | plik konfiguracji (brak pliku → kod 9) |
| `--default-config` | wbudowany `config-conventional`, gdy nie ma reguł |
| `-x, --extends LISTA` | konfiguracje dziedziczone (ścieżka do **pliku** modułu) |
| `-p, --parser-preset` | preset parsera conventional-commits-parser |
| `--print-config [text\|json]` | wypisuje rozwiązaną konfigurację |
| `-o, --format` | formater wyniku |
| `-s, --strict` | kod 2 przy ostrzeżeniach, 3 przy błędach |
| `-q, --quiet`, `-V, --verbose`, `-c, --color` | ilość i kolor wyjścia |
| `-H, --help-url URL` | własny adres pomocy w komunikacie (np. wiki zespołu) |
| `-d, --cwd KATALOG` | katalog roboczy |
| `--options PLIK` | opcje CLI z pliku JSON/CJS |
| `--legacy-output` | stary format wyniku |

**Kody wyjścia (sprawdzone):** 0 — poprawny (także przy samych ostrzeżeniach); 1 — błędy; z `--strict`:
2 — ostrzeżenia, 3 — błędy; **9** — brak jakichkolwiek reguł (sprawdzone: hak w repozytorium bez pliku
konfiguracji skończył się `✖ Please add rules to your commitlint.config.js … [empty-rules]` i `exit status 9`).
Uwaga: `commitlint --config /nie/ma.mjs` (plik nie istnieje) zakończył się kodem **1**, nie 9, jak sugeruje
pomoc — istnienie pliku konfiguracji sprawdzaj osobno.

## 5. Reguły — format i najważniejsze

Reguła to `[poziom, "always"|"never", wartość]`, poziom: 0 wyłączona, 1 ostrzeżenie, 2 błąd. Z
`--print-config json` (konfiguracja domyślna):
```
type-enum:            [2, 'always', ['build','chore','ci','docs','feat','fix','perf','refactor','revert','style','test']]
header-max-length:    [2, 'always', 100]
subject-case:         [2, 'never', ['sentence-case','start-case','pascal-case','upper-case']]
body-max-line-length: [2, 'always', 100]
```
Inne często używane: `scope-enum` (lista zakresów), `scope-empty`, `subject-empty`, `subject-full-stop`,
`body-leading-blank`, `footer-leading-blank`, `references-empty` (wymagany odnośnik do zadania),
`type-case`, `signed-off-by`.

**Polski opis a `subject-case`:** reguła zabrania zaczynania wielką literą (`Dodaj eksport` → błąd), co
zgadza się z konwencją opisów w trybie rozkazującym małą literą (`feat: dodaj eksport`). Jeśli zespół
pisze opisy od wielkiej litery, wyłącz ją (`"subject-case": [0]`).

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

### Przepis 1. Sprawdzenie komunikatu przed commitem
```bash
echo 'feat(faktury): Dodaj eksport.' | commitlint --default-config
# ⧗   --- input ---
# feat(faktury): Dodaj eksport.
# ✖   subject must not be sentence-case [subject-case]
# ✖   subject may not end with full stop [subject-full-stop]
# ✖   found 2 problems, 0 warnings
echo $?     # 1
```

### Przepis 2. Konfiguracja zespołu (zakresy, długość, numer zadania)
```js
// commitlint.config.mjs
export default {
  extends: ["/danaco/programy/kod/narzedzia/node-jakosc/node_modules/@commitlint/config-conventional/lib/index.js"],
  rules: {
    "scope-enum": [2, "always", ["faktury", "koszyk", "api", "infra", "docs"]],
    "scope-empty": [1, "never"],
    "subject-case": [0],
    "header-max-length": [2, "always", 72],
    "references-empty": [1, "never"]
  },
  parserPreset: { parserOpts: { issuePrefixes: ["DAN-"] } }
};
```
```bash
echo 'feat(faktury): Dodaj eksport KSeF DAN-123' | commitlint      # poprawny: zakres z listy, odnośnik DAN-123
echo 'feat(sklep): dodaj eksport' | commitlint
# ✖ scope must be one of [faktury, koszyk, api, infra, docs] [scope-enum]
# ⚠ references may not be empty [references-empty]
echo 'feat: dodaj eksport' | commitlint
# ⚠ scope may not be empty [scope-empty]  ⚠ references may not be empty [references-empty]  (kod 0)
```
`issuePrefixes: ["DAN-"]` uczy parser rozpoznawać numery zadań w formacie firmy; ścieżka w `extends` musi
wskazywać **plik** `lib/index.js` (sekcja 2). W repozytoriach z własnym `node_modules` lepiej zainstalować
`@commitlint/config-conventional` w projekcie i użyć nazwy pakietu.

### Przepis 3. Hak `commit-msg` przez lefthook
```yaml
# lefthook.yml
commit-msg:
  commands:
    commitlint:
      run: commitlint --default-config --edit {1}     # działa także w repozytorium bez konfiguracji
```
```bash
lefthook install
git commit -m "dodałem config"
# 🥊 lefthook v2.1.14  hook: commit-msg
# ✖ subject may not be empty [subject-empty]
# ✖ type may not be empty [type-empty]            ← commit odrzucony
git commit -m "chore(infra): konfiguracja commitlint DAN-7"
# ✔️ commitlint (0.16 seconds)                     ← commit przyjęty
```
`{1}` to pierwszy argument haka — ścieżka pliku z komunikatem. Hak kosztuje ~0,16 s na commit.
Bezpieczniejsza postać polecenia: `commitlint --default-config --edit {1}` — sprawdzone, że gdy w
repozytorium jest własny `commitlint.config.mjs` (tu z `type-enum: ["zmiana"]`), obowiązuje on
(`feat: …` odrzucone, `zmiana: …` przyjęte), a `--default-config` działa tylko wtedy, gdy reguł brak.

### Przepis 4. Hak przez pre-commit
```yaml
  - repo: local
    hooks:
      - id: commitlint
        name: commitlint
        entry: commitlint --edit
        language: system
        stages: [commit-msg]
```
```bash
pre-commit install -t commit-msg
```

### Przepis 5. Historia gałęzi w CI (przegląd PR)
```bash
commitlint --default-config --from HEAD~3 --to HEAD
# ⧗ --- input --- (dla każdego commitu z błędem)
# ✖ subject may not be empty [subject-empty] …      ← „Poprawki” i „WIP”
commitlint --default-config --from origin/main --to HEAD --git-log-args "--no-merges"
commitlint --default-config --last                  # tylko ostatni commit
```
W repozytorium próbnym (4 commity: `feat: pierwsza funkcja`, `Poprawki`, `fix(koszyk): popraw rabat`,
`WIP`) zakres `HEAD~3..HEAD` wskazał dokładnie dwa błędne.

### Przepis 6. Tryb ścisły — ostrzeżenia też blokują
```bash
printf 'feat: dodaj eksport\nbez pustej linii\n' | commitlint --default-config --strict; echo $?   # 2 (ostrzeżenie)
echo 'Dodano' | commitlint --default-config --strict; echo $?                                     # 3 (błąd)
```

### Przepis 7. Podgląd rozwiązanej konfiguracji
```bash
commitlint --default-config --print-config json | python3 -c "import json,sys; r=json.load(sys.stdin)['rules']; print(r['type-enum'], r['header-max-length'])"
commitlint --print-config text          # w katalogu z commitlint.config.mjs — konfiguracja projektu
```
Najlepszy sposób, by sprawdzić, czy `extends` i własne reguły połączyły się tak, jak zakładasz.

### Przepis 8. Komunikat ze zmiennej lub pliku (skrypty)
```bash
printf 'fix(api): obsłuż pusty koszyk\n\nWcześniej 500, teraz 422.\n' > "$TMPDIR/msg.txt"
commitlint --default-config --edit "$TMPDIR/msg.txt"; echo $?          # 0
KOMUNIKAT="$TMPDIR/msg.txt" commitlint --default-config --env KOMUNIKAT
```

### Przepis 9. Tytuł PR przy scalaniu „squash”
```bash
gh pr view 42 --json title -q .title | commitlint --default-config
```
Przy scalaniu przez squash tytuł PR staje się komunikatem commitu na gałęzi głównej — sprawdzaj go tak
samo jak commity (wymaga `gh` z dostępem do repozytorium).

### Przepis 10. Komunikaty generowane przez git
```bash
for m in "Merge branch 'funkcja' into main" 'Revert "feat: dodaj eksport"' 'fixup! feat: dodaj eksport' 'Initial commit'; do
  printf '%s -> ' "$m"; echo "$m" | commitlint --default-config > /dev/null 2>&1 && echo OK || echo BŁĄD
done
# Merge branch 'funkcja' into main -> OK
# Revert "feat: dodaj eksport" -> OK
# fixup! feat: dodaj eksport -> OK
# Initial commit -> BŁĄD
```
Komunikaty scaleń, `git revert` i `git commit --fixup` są rozpoznawane i pomijane (domyślne `ignores`), a
tradycyjny „Initial commit” — nie. Pierwszy commit w repozytorium zapisz jako `chore: początek projektu`
albo sprawdzaj historię od drugiego commitu (`--from` pierwszego).

### Przepis 11. Własna reguła — tryb rozkazujący po polsku
```js
// commitlint.config.mjs
export default {
  extends: ["/danaco/programy/kod/narzedzia/node-jakosc/node_modules/@commitlint/config-conventional/lib/index.js"],
  plugins: [{
    rules: {
      "polski-tryb-rozkazujacy": ({ subject }) => {
        const zle = /^(dodano|dodałem|poprawiono|naprawiono|zmieniono|usunięto)\b/i;
        return [!zle.test(subject || ""), "opis w trybie rozkazującym: „dodaj”, „popraw”, „usuń” (nie „dodano”)"];
      }
    }
  }],
  rules: { "polski-tryb-rozkazujacy": [2, "always"] }
};
```
```bash
echo 'feat: dodano eksport' | commitlint
# ✖ opis w trybie rozkazującym: „dodaj”, „popraw”, „usuń” (nie „dodano”) [polski-tryb-rozkazujacy]
echo 'feat: dodaj eksport' | commitlint; echo $?      # 0
```
Reguła to funkcja otrzymująca sparsowany commit (`type`, `scope`, `subject`, `body`, `footer`,
`references`…) i zwracająca `[czy_ok, komunikat]`. Tak zapisuje się zasady zespołu, których nie ma w
gotowych zestawach.

## 6a. Typy commitów — kiedy który (dla zespołu piszącego po polsku)

| Typ | Kiedy | Przykład |
|---|---|---|
| `feat` | nowa funkcja dla użytkownika | `feat(faktury): dodaj eksport KSeF` |
| `fix` | naprawa błędu | `fix(koszyk): popraw zaokrąglenie rabatu` |
| `perf` | szybciej, bez zmiany działania | `perf(api): buforuj listę produktów` |
| `refactor` | zmiana struktury bez zmiany działania | `refactor(koszyk): wydziel obliczanie VAT` |
| `docs` | tylko dokumentacja | `docs: opisz konfigurację lefthook` |
| `test` | tylko testy | `test(faktury): dodaj przypadki dla faktur korygujących` |
| `build`, `ci` | budowanie, zależności, potoki CI | `ci: dodaj commitlint do potoku PR` |
| `style` | formatowanie bez zmiany logiki | `style: sformatuj prettierem` |
| `chore` | pozostałe prace porządkowe | `chore: aktualizuj zależności deweloperskie` |
| `revert` | wycofanie wcześniejszego commitu | generowane przez `git revert` |

### Przepis 12. Prosty dziennik zmian z historii zgodnej z konwencją
```bash
git log --format='%s' | grep -E '^(feat|fix|perf)(\([^)]*\))?!?: ' \
 | awk -F': ' '{split($1,a,"("); t=a[1]; sub(/!$/,"",t); if ($1 ~ /!\)?$/) t="UWAGA-"t; print t "\t" $2}' \
 | sort | awk -F'\t' '{if($1!=p){print "## " $1; p=$1} print "- " $2}'
# ## feat
# - pierwsza funkcja
# ## fix
# - popraw rabat
# ## UWAGA-fix
# - zmień format kwot na grosze DAN-15        ← „fix(koszyk)!:” = zmiana niezgodna wstecz
```
Na historii przepuszczonej przez commitlint taki dziennik powstaje jednym poleceniem; w projektach
Node.js to samo (z numerem wersji) robią narzędzia release (`standard-version`, `release-please`) — nie
są zainstalowane na serwerze, więc tu wystarczy powyższy potok albo skrypt w Pythonie. W próbie commit
`feat(faktury): dodaj eksport KSeF DAN-12` **nie** trafił do historii — hak odrzucił go, bo w tamtej chwili
repozytorium nie miało konfiguracji (kod 9).

## 7. Integracja z innymi programami serwera

- **`lefthook`**, **`pre-commit`** — hak `commit-msg` (przepisy 3, 4).
- **`bramka`** — testy w `pre-push`; commitlint — format w `commit-msg`.
- **`gh`** — tytuły PR (przepis 9).
- **`codespell`** — literówki w komunikatach angielskich: `git log -1 --format=%B | codespell -`.
- **`git`** — `git config commit.template .gitmessage` z podpowiedzią formatu; `git log --grep '^feat'` do
  zestawień zmian.

## 8. Wydajność

Sprawdzenie jednego komunikatu: ułamek sekundy (hak lefthook: 0,16 s z uruchomieniem Node.js). Zakres
setek commitów w CI — sekundy; ograniczaj go do commitów gałęzi (`--from origin/main`).

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `ERR_UNSUPPORTED_DIR_IMPORT … Directory import …config-conventional` | `--extends` wskazuje katalog pakietu | `--default-config` lub ścieżka do `lib/index.js` |
| `Please add rules to your commitlint.config.js … [empty-rules]`, kod 9 | brak konfiguracji (np. hak w nowym repozytorium) | `--default-config` w poleceniu haka albo plik konfiguracji |
| `Initial commit` odrzucony | tradycyjny pierwszy komunikat nie jest wyjątkiem | `chore: początek projektu` lub zakres od drugiego commitu |
| „Dodano …”, „Poprawiono …” w opisach mimo ustaleń | brak reguły dla polszczyzny | własna reguła (przepis 11) |
| `subject-case` przy polskim opisie z wielkiej litery | konwencja małej litery | pisz małą literą albo `"subject-case": [0]` |
| `type-enum` przy `naprawa:`, `dodano:` | polskie typy spoza listy | typy angielskie (`fix`, `feat`) albo własna lista `type-enum` |
| Kod 0 mimo ostrzeżeń | ostrzeżenia nie blokują | `--strict` (kod 2) lub poziom 2 dla reguły |
| Hak nie działa | brak `lefthook install`/`pre-commit install -t commit-msg` | zainstaluj hak etapu `commit-msg` |
| Commity scalające zgłaszane | domyślnie ignorowane są tylko typowe `Merge …`; inne formaty nie | `--git-log-args "--no-merges"` lub reguła `ignores` w konfiguracji |
| Kod 1 bez uwag o komunikacie | `--config` wskazuje nieistniejący plik (pomoc mówi o kodzie 9 — w praktyce 1) | popraw ścieżkę, sprawdzaj `test -f` przed wywołaniem |

## 10. Checklista

- [ ] Konfiguracja w repozytorium (`commitlint.config.mjs`) z zakresami projektu i ewentualnym prefiksem zadań.
- [ ] Na serwerze `--default-config` albo `extends` z pełną ścieżką do `lib/index.js`.
- [ ] Hak `commit-msg` u każdego (lefthook/pre-commit) i kontrola zakresu gałęzi w CI.
- [ ] Opisy małą literą, w trybie rozkazującym, bez kropki; treść po pustej linii.
- [ ] Zmiany niezgodne wstecz oznaczone `!` lub stopką `BREAKING CHANGE:`.
- [ ] Tytuły PR przy squash sprawdzane tak samo jak commity.
- [ ] Polecenie haka odporne na brak konfiguracji (`--default-config`), żeby nowe repozytoria nie dostawały kodu 9.

## 11. Ścieżka nauki

1. **Start:** sekcja 1 (format) i przepis 1 — czytanie błędów.
2. **Reguły:** sekcja 5, przepis 7 — poziomy, `print-config`.
3. **Zespół:** przepis 2 — zakresy, długość, numery zadań.
4. **Automatyzacja:** przepisy 3, 4, 5, 6 — haki, historia w CI, tryb ścisły.
5. **Skrypty:** przepisy 8, 9, 10 — pliki, zmienne, tytuły PR, komunikaty generowane przez git.
6. **Własne zasady i efekt:** przepisy 11 i 12 — reguła dla polszczyzny, dziennik zmian z historii.
7. **Zaawansowane:** własne reguły i pluginy w konfiguracji, generowanie dziennika zmian i numeru wersji
   z historii zgodnej z konwencją, szablon komunikatu w git.

## 12. Licencja

commitlint — licencja **MIT**; swobodne użycie komercyjne.
