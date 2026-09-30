---
name: codespell
description: >-
  codespell 2.4.3 — literówki w kodzie, komentarzach i dokumentacji według słownika typowych
  angielskich pomyłek (teh→the, recieve→receive, occured→occurred); poprawianie w miejscu (-w),
  słowniki własne (-D), listy wyjątków (-L, -I), konfiguracja w .codespellrc lub pyproject.toml,
  kod wyjścia 65 przy znaleziskach. Użyj do kontroli angielskich komentarzy, README, komunikatów i
  dokumentacji oraz jako hak lub krok CI. Nie do tekstów po polsku (fałszywe alarmy typu tekst→text)
  — do nich copy-sprawdz, languagetool, aspell; nazwy identyfikatorów z podkreśleniami — typos.
---

# codespell — literówki w kodzie i dokumentacji (po angielsku)

## 1. Do czego służy i kiedy sięgać

codespell nie sprawdza pisowni słownikiem całego języka — ma listę **znanych, częstych pomyłek**
(`Calcualte`, `teh`, `adress`, `quantitiy`, `Retrun`, `ammount`, `occured`, `Instalation`, `libary`,
`independant`, `enviroment`, `Seperate`, `neccessary`) i ich poprawnych form. Dzięki temu:
- ma mało fałszywych alarmów w **angielskim** kodzie i dokumentacji (nie zna słowa → nie zgłasza);
- działa szybko i bez sieci;
- umie poprawić plik sam (`-w`), gdy poprawka jest jednoznaczna.

Kiedy sięgać: angielskie komentarze i docstringi, README i dokumentacja techniczna po angielsku,
komunikaty błędów, nazwy w plikach konfiguracyjnych; jako hak przed commitem i krok CI.

### Kiedy NIE — i czego użyć zamiast

Sprawdzone na katalogu skilli serwera (teksty po polsku): **6 971 „błędów”**, a najczęstsze to zwykłe
polskie słowa uznane za angielskie literówki: `tekst` (1 205×, → text), `serwer` (1 031×), `proces`
(762×), `te` (599×), `dokument` (389×), `adres` (223×), `produkt` (199×), `numer` (183×). Po polsku
codespell daje szum, a z `-w` **psuje tekst** (sprawdzone: „tekst po polsku” → „text po polsku”).

| Potrzeba | Narzędzie na serwerze |
|---|---|
| Pisownia i gramatyka po polsku | `copy-sprawdz`, `languagetool`, `aspell -l pl`, `hunspell` |
| Styl i terminologia dokumentacji | `vale` |
| Literówki także w **identyfikatorach** (`recieve_order`), szybko | `typos` 1.50.0 |
| Słownik projektu (nazwy własne, żargon) w wielu językach | `cspell` |
| Literówki w angielskich komentarzach/README, prosto | `codespell` |

Porównanie z `typos` na tym samym kodzie: codespell **nie** zgłosił `recieve` w nazwie funkcji
`recieve_order` (podkreślenie traktuje jako część słowa), `typos` — tak (`recieve should be receive`,
kod 2). Na katalogu skilli: codespell 0,59 s, typos 0,11 s.

### Współpraca z `bramka`

`bramka` uruchamia lintery kodu (ruff, oxlint/biome, tsc, go vet, cargo) — pisowni nie sprawdza, a
`.bramka.toml` nie przyjmuje własnych poleceń. codespell działa obok: w haku `lefthook`/`pre-commit`
(przepis 11) i w CI. Kolejność bez znaczenia — to niezależne kontrole.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `codespell` → nakładka `/danaco/programy/bin/codespell` (`exec …/python-analiza-kodu/srodowisko/bin/codespell "$@"`) |
| Środowisko | `/danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko` (Python 3.13.15) |
| Wersja | `2.4.3` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "codespell"`, wywołanie `codespell src docs` |
| Konfiguracja projektu | `.codespellrc` (sekcja `[codespell]`), `setup.cfg`, `pyproject.toml` (`[tool.codespell]` — czytany automatycznie, sprawdzone) |

## 3. Pliki tymczasowe i cache

codespell nie ma cache. Pliki zapisuje tylko z `-w` (poprawki w miejscu!). Własne słowniki i listy
wyjątków trzymaj w repozytorium (np. `.codespell-ignoruj.txt`) albo w `$TMPDIR` =
`/danaco/cache/konta/$USER/tmp` na czas próby. Przed `-w` rób kopię lub pracuj na czystym drzewie git.

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| `codespell [PLIKI/KATALOGI]` | bez argumentów — bieżący katalog rekurencyjnie (pliki ukryte pomijane) |
| `-` | czyta stdin |
| `-w, --write-changes` | poprawia w miejscu, gdy poprawka jest jednoznaczna |
| `-i, --interactive 0\|1\|2\|3` | przy `-w`: pytaj o zgodę (1), wybór wariantu (2), oba (3) |
| `-D, --dictionary PLIKI` | słowniki poprawek (`błąd->poprawka`); `-D -` = słownik domyślny, można łączyć |
| `--builtin LISTA` | wbudowane słowniki: `clear`, `rare` (domyślnie oba), `informal`, `usage`, `code`, `names`, `en-GB_to_en-US`, `en_to_en-OX`, `all` |
| `-L, --ignore-words-list SŁOWA` | słowa do pominięcia (po przecinku) |
| `-I, --ignore-words PLIKI` | plik ze słowami do pominięcia (jedno w linii) |
| `--uri-ignore-words-list SŁOWA` | pomijane tylko w adresach URL i e-mail |
| `--ignore-regex REGEX`, `--ignore-multiline-regex REGEX` | pomija dopasowania (np. klucze, bloki `codespell:ignore-begin`…`-end`) |
| `-r, --regex REGEX` | co jest „słowem” (domyślnie litery, cyfry, podkreślenia, myślniki, apostrofy) |
| `--uri-regex REGEX` | wykrywanie adresów |
| `-S, --skip WZORCE` | pliki/katalogi do pominięcia (glob, po przecinku) |
| `-x, --exclude-file PLIKI` | pomija **linie** identyczne z liniami z pliku |
| `-f, --check-filenames` | sprawdza też nazwy plików |
| `-H, --check-hidden` | sprawdza pliki i katalogi ukryte |
| `-A`, `-B`, `-C N` | linie kontekstu po/przed/wokół |
| `-s, --summary` | podsumowanie poprawek |
| `--count` | liczba błędów jako ostatnia linia **stderr** |
| `-q, --quiet-level MASKA` | wyciszanie: 1 kodowanie, 2 binaria, 4 wyłączone poprawki, 8 poprawki niejednoznaczne, 16 lista poprawionych plików, 32 pliki konfiguracji (domyślnie 34) |
| `-e, --hard-encoding-detection` | dokładne wykrywanie kodowania (wolniej) |
| `--ignore-sic` | pomija słowo z dopiskiem `[sic]` |
| `--stdin-single-line` | przy stdin: jedna linia na błąd |
| `-d`/`-c` | wyłącz/włącz kolory |
| `--config PLIK`, `--toml PLIK` | jawny plik konfiguracji |

**Kody wyjścia (sprawdzone):** 65 — znaleziono literówki; 0 — brak (także gdy `-w` poprawił
wszystko).

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Projekt próbny `$TMPDIR/cs`: `src/koszyk.py` (komentarze i docstring z literówkami, funkcja
`recieve_order(adress, quantitiy)`, komentarz po polsku), `docs/README.md` (akapit angielski z
literówkami i zdanie po polsku), plik `nazwa_z_bledem_recieve.txt`.

### Przepis 1. Pierwszy przebieg
```bash
cd "$TMPDIR/cs" && codespell
# ./src/koszyk.py:1: Calcualte ==> Calculate
# ./src/koszyk.py:2: adress ==> address
# ./src/koszyk.py:3: Retrun ==> Return
# ./docs/README.md:3: libary ==> library
# ./docs/README.md:4: tekst ==> text         ← polskie słowo, fałszywy alarm
echo $?          # 65
codespell --count . 2>&1 >/dev/null | tail -1     # 20
```
Zauważ: `recieve` w `recieve_order` i w nazwie pliku nie zostało zgłoszone (część identyfikatora z
podkreśleniem).

### Przepis 2. Identyfikatory — zmiana definicji „słowa”
```bash
codespell -r "[a-zA-Z]+" src
# src/koszyk.py:2: recieve ==> receive
```
Wyrażenie bez `_` dzieli `recieve_order` na części. Więcej trafień oznacza też więcej szumu (np. skróty
w nazwach) — do identyfikatorów lepiej `typos`.

### Przepis 3. Wyjątki: słowa, pliki słów, adresy
```bash
codespell -L tekst,teh docs src | wc -l                 # 16 (bez 4 wystąpień wyjątków)
printf 'tekst\nserwer\n' > .codespell-ignoruj.txt
codespell -I .codespell-ignoruj.txt docs src
codespell --uri-ignore-words-list teh docs/dane.txt     # „teh” w adresie https://example.com/teh/strona pominięte
```

### Przepis 4. Wyjątki w kodzie
```python
y = "teh"  # codespell:ignore teh
```
Sprawdzone: komentarz `codespell:ignore teh` wycisza wskazane słowo w tej linii; sam komentarz
`codespell:ignore` bez słowa w tej wersji **nie wyciszył** linii (`teh` nadal zgłoszone, kod 65).
Podawaj zawsze słowo. Bloki: `--ignore-multiline-regex 'codespell:ignore-begin.*?codespell:ignore-end'`.

### Przepis 5. Konfiguracja projektu
```ini
# .codespellrc
[codespell]
skip = ./docs/dane.txt,*.lock
ignore-words-list = tekst,teh
check-filenames =
```
```toml
# albo pyproject.toml
[tool.codespell]
skip = "./docs/*"
ignore-words-list = "teh"
```
Sprawdzone: oba pliki są czytane automatycznie z bieżącego katalogu (20 → 16 linii dla `.codespellrc`,
20 → 10 dla `pyproject.toml` z pominięciem `docs`). `--toml plik` wskazuje inny plik. Klucze to
długie nazwy opcji bez `--`; flagi bez wartości zapisuje się z pustym `=`.

### Przepis 6. Poprawki automatyczne — i ich pułapka
```bash
cp docs/README.md "$TMPDIR/kopia.md"
codespell -w "$TMPDIR/kopia.md"
# FIXED: …/kopia.md
#   …:1: Instalation ==> Installation
#   …:4: tekst ==> text                ← zepsuło polskie zdanie!
echo $?     # 0
```
Wynik: „This library is independent of the environment…”, ale też „(text po polsku: …)”. **Nigdy nie
uruchamiaj `-w` na plikach z polskim tekstem** bez listy wyjątków; zawsze przejrzyj `git diff`.
Poprawki niejednoznaczne (`wether ==> weather, whether`, `alot ==> a lot, allot`) nie są stosowane
automatycznie — zostają w raporcie; `-i 2` pozwala wybrać wariant interaktywnie (dla człowieka).

### Przepis 7. Słowniki wbudowane
```bash
printf 'This is a rare word: wether and alot and usig uint\n' > b.txt
codespell b.txt                                   # wether, alot, usig
codespell --builtin clear,rare,informal,usage,code b.txt   # + uint ==> unit
```
`code` wyłapuje słowa „kodowe” (jak `uint`) — przydatne w dokumentacji dla ludzi, szkodliwe w kodzie.

### Przepis 8. Własny słownik poprawek (także polskich)
```bash
printf 'fakutra->faktura\nzamowienei->zamówienie\n' > .codespell-slownik.txt
codespell -D - -D .codespell-slownik.txt pl.txt
# pl.txt:1: fakutra ==> faktura
# pl.txt:1: zamowienei ==> zamówienie
```
`-D -` dołącza słownik domyślny; bez niego sprawdzany jest tylko słownik własny. To sposób na
wyłapywanie powtarzających się literówek firmowych i polskich (listę buduj z historii poprawek).

### Przepis 9. Tekst ze stdin (np. opis commitu, komunikat)
```bash
echo "Recieve teh ammount" | codespell -
# 1: Recieve teh ammount
# 	Recieve ==> Receive …
echo "Recieve teh ammount" | codespell --stdin-single-line -
# 1: Recieve ==> Receive
# 1: teh ==> the
# 1: ammount ==> amount
git log -1 --format=%B | codespell --stdin-single-line -
```

### Przepis 10. Kontekst dla przeglądu
```bash
codespell -C 1 docs/README.md
# > # Instalation
# docs/README.md:1: Instalation ==> Installation
# : …
```

### Przepis 11. Hak przed commitem (lefthook)
```yaml
# lefthook.yml
pre-commit:
  commands:
    codespell:
      run: codespell -I .codespell-ignoruj.txt {staged_files}
```
Sprawdzone: `lefthook run pre-commit` z plikami w indeksie — `🥊 codespell (0.05 seconds)`, kod ≠ 0
przy literówkach. `{staged_files}` ogranicza sprawdzanie do zmienionych plików.

### Przepis 12. Repozytorium z dokumentacją po polsku — lista wyjątków z danych
```bash
S=/danaco/programy/katalog/skille
codespell "$S" 2>/dev/null | sed -E 's/.*: ([^ ]+) ==> .*/\1/' | tr 'A-Z' 'a-z' \
  | sort | uniq -c | sort -rn | awk '$1>=5{print $2}' > "$TMPDIR/pl-ignoruj.txt"
wc -l < "$TMPDIR/pl-ignoruj.txt"        # 56 słów: tekst serwer proces te dokument adres produkt numer tabel …
codespell -I "$TMPDIR/pl-ignoruj.txt" "$S" 2>/dev/null | wc -l       # 6 971 → 100
codespell -I "$TMPDIR/pl-ignoruj.txt" "$S" 2>/dev/null | sed -E 's/.*: ([^ ]+) ==> .*/\1/' | sort | uniq -c | sort -rn | head -5
#   4 produkts   4 geometrie   3 technik   3 reall   3 occured      ← wśród reszty są prawdziwe literówki
```
Lista słów występujących często to prawie zawsze słowa języka dokumentu; rzadkie trafienia przejrzyj
ręcznie. Przejrzyj też listę przed zapisaniem — próg `>= 5` może złapać prawdziwą, często powtarzaną
literówkę. `-S '*.md'` nie wystarcza (tu nadal 1 221 trafień w innych plikach).

### Przepis 13. Podsumowanie do raportu CI
```bash
codespell -s docs/README.md
# docs/README.md:1: Instalation ==> Installation …
# -------8<-------
# SUMMARY:
# enviroment    1
# independant   1
# instalation   1
# …
# tekst         1
```
Zestawienie według słów pokazuje od razu, co jest słowem „z innego języka” (tu `tekst`), a co
prawdziwą literówką — dobry materiał do listy wyjątków.

### Przepis 14. Wyjątek dla całych linii (np. cytat, dane testowe)
```bash
printf 'This libary is independant of the enviroment. Seperate steps are neccessary.\n' > "$TMPDIR/wyklucz-linie.txt"
codespell -x "$TMPDIR/wyklucz-linie.txt" docs/README.md
# docs/README.md:1: Instalation ==> Installation
# docs/README.md:4: tekst ==> text          ← linia 3 (identyczna z plikiem wyjątków) pominięta w całości
```
`-x` porównuje **całe linie** (dokładnie ten sam tekst). Przydatne dla cytowanych komunikatów
zewnętrznych bibliotek z literówkami, których nie wolno zmieniać.

### Przepis 15. Nazwy plików i pliki ukryte (CI, konfiguracje)
```bash
codespell -f recieve.txt          # recieve.txt: recieve ==> receive   (nazwa bez podkreślenia — wykryta)
codespell . | grep -c github      # 0 — katalog .github pominięty jako ukryty
codespell -H .                    # ./.github/workflows/ci.yml:1: buid ==> build
```
W repozytoriach z CI dodaj `-H` (albo `check-hidden =` w konfiguracji), inaczej literówki w nazwach
kroków i zadań przepadają. Nazwy plików z podkreśleniem (`nazwa_z_bledem_recieve.txt`) nawet z `-f`
nie zostaną rozbite na słowa.

### Przepis 16. Pliki binarne
```bash
codespell bin.dat; echo $?        # WARNING: Binary file: bin.dat   (kod 0)
codespell -q 2 bin.dat            # ostrzeżenie wyciszone (maska 2)
```
Binaria są pomijane z ostrzeżeniem; domyślna maska `-q 34` wycisza tylko listę plików konfiguracji
i ostrzeżenia o wyłączonych poprawkach.

### Przepis 17. Ten sam polski tekst w trzech narzędziach
```bash
printf 'Ta biblioteka jest niezalezna od srodowiska. Tekst jest poprawny.\n' > "$TMPDIR/pl-test.txt"
codespell "$TMPDIR/pl-test.txt"
# …:1: Tekst ==> Text                              ← fałszywy alarm, prawdziwych błędów brak
copy-sprawdz "$TMPDIR/pl-test.txt"
# LanguageTool 6.6 (Polish): 2 uwag
#   l.1 [TYPOS/MORFOLOGIK_RULE_PL_PL] "niezalezna": … -> niezależna, niezależną, niezależne
#   l.1 [TYPOS/MORFOLOGIK_RULE_PL_PL] "srodowiska": … -> środowiska, środowisku, środowisko
aspell -l pl list < "$TMPDIR/pl-test.txt"         # niezalezna / srodowiska
```
Wniosek praktyczny: dla treści po polsku codespell jest bezużyteczny (a z `-w` szkodliwy); LanguageTool
(przez `copy-sprawdz`) i aspell wskazują brak ogonków i proponują poprawne formy.

### Przepis 18. codespell i typos obok siebie
```bash
codespell src docs | wc -l                          # 21 (bez recieve w identyfikatorze)
typos --format brief src docs | wc -l               # 24 (z recieve w recieve_order i w nazwach)
typos --format brief "$TMPDIR/pl-test.txt"          # …:1:46: error: `Tekst` should be `Text`   (kod 2)
printf '[default.extend-words]\ntekst = "tekst"\n' > _typos.toml
typos --format brief docs/README.md | wc -l         # 6 — „tekst” uznane za poprawne słowo
```
Oba narzędzia mają ten sam problem z polskimi słowami podobnymi do angielskich; różnią się
wykrywaniem w identyfikatorach, formatem (`plik:linia:kolumna` w typos) i konfiguracją
(`_typos.toml` z `extend-words` kontra `ignore-words-list` w `.codespellrc`). W projektach z
kodem po angielsku i dokumentacją po polsku: `typos` na katalogach kodu, `codespell` na angielskich
plikach dokumentacji, `copy-sprawdz` na polskich — każde z własną listą wyjątków w repozytorium.

### Przepis 19. Kompletna konfiguracja projektu (sprawdzona)
```ini
# .codespellrc
[codespell]
skip = .git,node_modules,.venv,*.lock,*.min.js,*.svg,docs/pl
ignore-words = .codespell-ignoruj.txt
check-hidden =
builtin = clear,rare,informal
count =
quiet-level = 3
```
```bash
printf 'tekst\nserwer\n' > .codespell-ignoruj.txt
codespell > /dev/null 2> "$TMPDIR/cs-err.txt"; echo $?     # 65
tail -1 "$TMPDIR/cs-err.txt"                                 # 30 — liczba z count
codespell 2>/dev/null | grep -c -E 'tekst|github'            # 1 — „tekst” pominięty, .github sprawdzony
```
Uwaga: w wyniku pojawiło się `./docs/dane.txt:2: teh ==> the` z adresu URL — wzorce `skip` działają na
ścieżkach, a wyjątki dla adresów ustawia się osobno (`uri-ignore-words-list`). Katalog z polską
dokumentacją (`docs/pl`) jest pominięty w całości — tam działa `copy-sprawdz`. `quiet-level = 3` wycisza
ostrzeżenia o kodowaniu i binariach (1 + 2).

## 6. Integracja z innymi programami serwera

- **`typos`** — identyfikatory i szybkość; zestaw: `typos` w haku, `codespell` na dokumentacji angielskiej.
- **`copy-sprawdz`**, **`languagetool`**, **`aspell -l pl`**, **`hunspell`** — tekst polski.
- **`vale`** — styl dokumentacji; **`markdownlint-cli2`** — forma Markdown.
- **`lefthook`**, **`pre-commit`** — haki (przepis 11; w pre-commit gotowy hak repozytorium codespell).
- **`commitlint`** — format komunikatu commitu; codespell — literówki w jego treści (przepis 9).
- **`git diff`**/**`delta`** — przegląd po `-w`.

## 7. Wydajność

- Katalog skilli (setki plików Markdown): 0,59 s; `typos` na tym samym: 0,11 s.
- Najwięcej kosztują duże pliki binarne i zależności — pomijaj `-S 'node_modules,*.min.js,*.lock,.venv'`.
- `-e` (dokładne wykrywanie kodowania) spowalnia; potrzebne tylko przy plikach w nietypowych kodowaniach.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Setki trafień w dokumentacji po polsku | słownik angielskich pomyłek zawiera polskie słowa | nie używaj na polskim tekście; lista `-I` (przepis 12) |
| Polski tekst zmieniony po `-w` | automatyczna poprawka `tekst → text` | `git checkout -- plik`; nie `-w` bez wyjątków |
| Literówka w nazwie funkcji niewykryta | `_` jest częścią słowa | `-r "[a-zA-Z]+"` albo `typos` |
| `codespell:ignore` nie działa | brak słowa po dyrektywie | `# codespell:ignore słowo` |
| Kod 65 w CI przez plik blokady/minifikat | pliki generowane | `skip` w konfiguracji |
| „Brak błędów”, a są w pliku ukrytym | pomijane ukryte pliki | `-H` |
| Liczba z `--count` „znika” | wypisywana na stderr | `2>&1 >/dev/null \| tail -1` |
| Poprawka niejednoznaczna nie zastosowana | kilka wariantów | ręcznie albo `-i 2` |
| Literówki w `.github/`, `.gitlab-ci.yml` niewykryte | pliki ukryte pomijane | `-H` / `check-hidden =` |
| Cytat z cudzej biblioteki „poprawiony” | `-w` nie wie, że tekst musi zostać | `-x` z plikiem linii albo `codespell:ignore słowo` |
| Słowo w adresie URL zgłaszane mimo `skip` | `skip` dotyczy plików, nie fragmentów | `uri-ignore-words-list` lub `ignore-regex` |

## 9. Checklista

- [ ] codespell tylko na treściach angielskich (kod, komentarze, dokumentacja EN).
- [ ] Konfiguracja w `.codespellrc`/`pyproject.toml`: `skip`, `ignore-words-list`.
- [ ] `-w` tylko na czystym drzewie git i z przeglądem `git diff`; nigdy na polskich tekstach bez listy wyjątków.
- [ ] Wyjątki w kodzie z podanym słowem (`codespell:ignore słowo`).
- [ ] Identyfikatory — `typos`; polszczyzna — `copy-sprawdz`/`languagetool`.
- [ ] Hak na zmienionych plikach, pełny przebieg w CI.
- [ ] W CI z `-H` (pliki ukryte) i z podsumowaniem `-s`, żeby lista wyjątków rosła świadomie.

## 10. Ścieżka nauki

1. **Start:** przepis 1 — czytanie wyniku, kod 65, czego nie widzi (identyfikatory).
2. **Szum:** przepisy 3, 4, 5 — wyjątki i konfiguracja projektu.
3. **Poprawki:** przepis 6 — `-w` i jego ryzyko; przepis 7 — słowniki wbudowane.
4. **Własne słowniki:** przepis 8 — literówki firmowe i polskie.
5. **Automatyzacja:** przepisy 9 i 11 — stdin, hak.
6. **Zaawansowane:** przepis 12 — lista wyjątków z danych dla repozytoriów dwujęzycznych, łączenie z
   `typos` i narzędziami do polszczyzny.

### Kolejność pracy w nowym repozytorium
1. `codespell -s` bez zmian w plikach — obraz sytuacji i podsumowanie słów.
2. Z podsumowania: słowa z innego języka do `.codespell-ignoruj.txt`, prawdziwe literówki do poprawy.
3. Konfiguracja `.codespellrc` (skip, wyjątki, `check-hidden`), potem `codespell -w` na angielskich
   plikach i przegląd `git diff`.
4. Hak na zmienionych plikach i krok CI z kodem 65 jako porażką całego zadania.

## 11. Licencja

codespell — licencja **GPL-2.0** (słowniki: CC BY-SA 3.0). Użycie do sprawdzania kodu nie nakłada
obowiązków na sprawdzany kod.
