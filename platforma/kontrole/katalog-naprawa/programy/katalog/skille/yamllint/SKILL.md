---
name: yamllint
description: >-
  yamllint 1.38.0 — składnia i styl plików YAML (docker-compose, GitHub Actions, Kubernetes, Ansible,
  konfiguracje): duplikaty kluczy, wcięcia, spacje w nawiasach, wartości yes/no/on, ukryte liczby
  ósemkowe, długość linii, spacje na końcu. Konfiguracja .yamllint (extends default/relaxed),
  wyłączenia w komentarzach, formaty parsable i github, kody wyjścia 0/1/2. Użyj przed wdrożeniem
  i w CI, przy „dziwnych” wartościach po wczytaniu YAML, przeglądzie manifestów i plików CI. Semantyka
  GitHub Actions — actionlint; polityki Kubernetes — checkov; formatowanie — prettier.
---

# yamllint — składnia i styl plików YAML

## 1. Do czego służy i kiedy sięgać

yamllint czyta pliki YAML jako tekst i jako strumień tokenów, a potem sprawdza zestaw reguł. Wyłapuje
błędy, które parsery YAML **przepuszczają po cichu**, i niespójności stylu:
- **duplikaty kluczy** — `TRYB: produkcja` i niżej `TRYB: test` w tym samym obiekcie. PyYAML i yq
  wczytują taki plik bez błędu (sprawdzone: Python dostał `{'TRYB': 'test', …}` — pierwsza wartość
  przepadła; yq przepuścił oba klucze do wyniku);
- **wartości logiczne w przebraniu** (`DEBUG: yes`, `wlaczone: on`) — reguła `truthy`;
- **ukryte liczby ósemkowe** (`kod_pocztowy: 01234`) — reguła `octal-values` (domyślnie wyłączona);
- wcięcia, spacje w `[ ]` i `{ }`, spacje na końcu linii, długie linie, brak `---`, brak końcowej
  nowej linii, puste linie, komentarze.

Kiedy sięgać: `docker-compose.yml`, `.github/workflows/*.yml`, manifesty Kubernetes, Ansible, pliki
konfiguracyjne aplikacji, OpenAPI — przed wdrożeniem, w haku i w CI; zawsze, gdy wczytana wartość
„nie zgadza się” z plikiem.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Co sprawdza (porównanie na tych samych plikach) | Kiedy wybrać |
|---|---|---|
| `yamllint` | składnia i styl dowolnego YAML; zgłosił duplikat klucza, `yes`, wcięcie, nawiasy, spacje | każdy plik YAML, bramka stylu |
| `actionlint` 1.7.12 | **semantyka** GitHub Actions (wyrażenia, akcje, skrypty) — na tym `ci.yml` nic (kod 0), yamllint dał 3 uwagi stylu | pliki workflow — oba narzędzia razem |
| `checkov` | polityki bezpieczeństwa Kubernetes/Compose/CI | czy konfiguracja jest bezpieczna |
| `prettier` | **formatuje**: po `prettier --write` zostały tylko duplikat i `yes`, wcięcia i nawiasy poprawione | automatyczne poprawianie stylu |
| `yq` | zapytania i przekształcenia YAML | odczyt/edycja wartości |
| `hadolint` | Dockerfile (nie YAML) | obok compose |

yamllint **nie poprawia** plików — tylko raportuje. Poprawki formatowania: `prettier`; duplikaty i
wartości — ręcznie.

### Współpraca z `bramka`

`bramka` nie sprawdza plików YAML (lintery kodu i testy), a `.bramka.toml` nie przyjmuje własnych
poleceń. yamllint działa obok: w haku `lefthook`/`pre-commit` (przepis 12) i w CI. Sama konfiguracja
bramki jest w TOML (`.bramka.toml`), więc yamllint jej nie dotyczy.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `yamllint` → nakładka `/danaco/programy/bin/yamllint` (`exec …/python-analiza-kodu/srodowisko/bin/yamllint "$@"`) |
| Środowisko | `/danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko` (Python 3.13.15) |
| Wersja | `yamllint 1.38.0` |
| Konfiguracje wbudowane | `…/site-packages/yamllint/conf/default.yaml` i `relaxed.yaml` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "yamllint"`, wywołanie `yamllint -s .github/ k8s/` |
| Konfiguracja projektu | `.yamllint`, `.yamllint.yaml` lub `.yamllint.yml` w katalogu (lub wyżej); `-c PLIK`, `-d 'YAML'` |

## 3. Pliki tymczasowe i cache

yamllint nie ma cache i niczego nie zapisuje. Próbne pliki trzymaj w `$TMPDIR` =
`/danaco/cache/konta/$USER/tmp`; raporty CI (np. `-f parsable > raport.txt`) — w katalogu raportów,
nie w repozytorium.

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| `yamllint PLIKI/KATALOGI` | katalogi przeszukiwane rekurencyjnie według `yaml-files` |
| `-` | stdin (w wyniku plik nazywa się `stdin`) |
| `-c, --config-file PLIK` | konfiguracja z pliku |
| `-d, --config-data 'YAML'` | konfiguracja w linii (`relaxed`, `default` albo pełny YAML, np. `'{extends: default, rules: {line-length: {max: 120}}}'`) |
| `--list-files` | wypisuje pliki, które zostałyby sprawdzone (uwzględnia `yaml-files` i `ignore`) |
| `-f, --format standard\|parsable\|colored\|github\|auto` | format: czytelny, `plik:linia:kol: [poziom] opis (reguła)`, kolorowy, adnotacje GitHub Actions |
| `-s, --strict` | kod ≠ 0 także przy ostrzeżeniach |
| `--no-warnings` | tylko błędy |

**Kody wyjścia (sprawdzone):** 0 — brak błędów (ostrzeżenia dozwolone); 1 — są błędy; 2 — są tylko
ostrzeżenia i włączony `--strict`.

## 5. Reguły i konfiguracja domyślna

Domyślnie (`default.yaml`) włączone jako błędy: `anchors`, `braces`, `brackets`, `colons`, `commas`,
`empty-lines`, `hyphens`, `indentation`, `key-duplicates`, `line-length` (80), `new-line-at-end-of-file`,
`new-lines`, `trailing-spaces`; jako ostrzeżenia: `comments`, `comments-indentation`, `document-start`,
`truthy`. Wyłączone: `document-end`, `empty-values`, `float-values`, `key-ordering`, `octal-values`,
`quoted-strings`. Pliki: `*.yaml`, `*.yml`, `.yamllint`.

`relaxed` łagodzi styl (np. wcięcia i nawiasy jako ostrzeżenia) — na plikach próbnych z 13 uwag
zostały 4, w tym oba błędy merytoryczne (duplikat klucza, spacje na końcu).

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

Pliki próbne w `$TMPDIR/yl`: `docker-compose.yml` (duplikat `TRYB`, `DEBUG: yes`, wcięcie 5 spacji,
`[ dane:… ]`, spacje na końcu), `.github/workflows/ci.yml` (klucz `on:`, linia 114 znaków),
`k8s/zasoby.yaml` (dwa dokumenty, `kod_pocztowy: 01234`, `wlaczone: on`).

### Przepis 1. Pierwszy przebieg
```bash
cd "$TMPDIR/yl" && yamllint .
# ./docker-compose.yml
#   1:1   warning  missing document start "---"  (document-start)
#   9:14  warning  truthy value should be one of [false, true]  (truthy)
#   10:7  error    duplication of key "TRYB" in mapping  (key-duplicates)
#   12:6  error    wrong indentation: expected 4 but found 5  (indentation)
#   13:16 error    too many spaces inside brackets  (brackets)
#   15:11 error    trailing spaces  (trailing-spaces)
# ./.github/workflows/ci.yml
#   2:1   warning  truthy value should be one of [false, true]  (truthy)    ← klucz `on:`!
#   10:81 error    line too long (114 > 80 characters)  (line-length)
# ./k8s/zasoby.yaml
#   7:13  warning  truthy value should be one of [false, true]  (truthy)
echo $?   # 1
```

### Przepis 2. Duplikat klucza — dlaczego to najważniejsza reguła
```bash
python3 -c "import yaml; print(yaml.safe_load(open('docker-compose.yml'))['services']['web']['environment'])"
# {'TRYB': 'test', 'DEBUG': True}          ← „produkcja” zniknęła bez ostrzeżenia, yes → True
yq '.services.web.environment' docker-compose.yml
# TRYB: produkcja / DEBUG: yes / TRYB: test   ← yq przepuszcza oba klucze
```
Różne programy (Docker Compose, Kubernetes, Ansible, biblioteki) różnie traktują duplikaty; jedyną
pewną ochroną jest `key-duplicates` w yamllint przed wdrożeniem.

### Przepis 3. Konfiguracja projektu `.yamllint`
```yaml
extends: default
yaml-files:
  - '*.yaml'
  - '*.yml'
  - '*.yaml.j2'
ignore: |
  vendor/
  *.generated.yaml
rules:
  line-length:
    max: 120
    level: warning
  truthy:
    allowed-values: ['true', 'false']
    check-keys: false          # `on:` w GitHub Actions przestaje być zgłaszane
  octal-values:
    forbid-implicit-octal: true
  document-start: disable
  comments:
    min-spaces-from-content: 1
```
Sprawdzone efekty: `ci.yml` bez uwag (klucz `on:` dozwolony, linia 114 < 120), w `k8s/zasoby.yaml`
nowy błąd `forbidden implicit octal value "01234"  (octal-values)` — w YAML 1.1 taki „kod pocztowy” to
liczba ósemkowa 668; katalog `vendor/` nie trafia na `--list-files`.

### Przepis 4. Konfiguracja w linii poleceń (jednorazowo, w skrypcie)
```bash
yamllint -d relaxed docker-compose.yml
yamllint -d '{extends: default, rules: {document-start: disable, line-length: {max: 120}}}' .
yamllint -c /ścieżka/wspolna.yamllint k8s/
```

### Przepis 5. Formaty dla narzędzi i CI
```bash
yamllint -f parsable k8s
# k8s/zasoby.yaml:1:1: [warning] missing document start "---" (document-start)
yamllint -f github k8s
# ::group::k8s/zasoby.yaml
# ::warning file=k8s/zasoby.yaml,line=1,col=1::1:1 [document-start] missing document start "---"
```
`parsable` pasuje do pętli z `bat -n -r LINIA::2` (skill `bat`) i do filtrów `grep`/`awk`; `github` daje
adnotacje w widoku zmian PR.

### Przepis 6. Ostrzeżenia a kod wyjścia
```bash
yamllint k8s; echo $?          # 0 — same ostrzeżenia
yamllint -s k8s; echo $?       # 2 — ostrzeżenia traktowane jak porażka
yamllint --no-warnings .       # tylko błędy (duplikat, wcięcie…)
```
W bramce CI zwykle `-s` (styl też ma być czysty) albo domyślny tryb, jeśli ostrzeżenia to tylko porady.

### Przepis 7. Wyłączenia w pliku
```yaml
a: 1  # yamllint disable-line rule:trailing-spaces
# yamllint disable rule:key-duplicates
b: 1
b: 2
# yamllint enable rule:key-duplicates
c: 1
c: 2
```
Wynik: zgłoszony tylko duplikat `c` (linia 7) — `b` wyłączone blokiem, spacje w linii 1 — komentarzem.
`# yamllint disable-file` na początku wyłącza cały plik. Każde wyłączenie opisz w sąsiednim komentarzu.

### Przepis 8. Szablony (Jinja, Helm) — nie lintuj surowych
```bash
printf 'klucz: {{ zmienna }}\n' > szablon.yaml.j2
yamllint szablon.yaml.j2
#   1:10 error too many spaces inside braces (braces)   ← składnia szablonu, nie błąd YAML
```
Szablony renderuj przed sprawdzeniem (`helm template …`, `ansible-playbook --syntax-check`, własny
skrypt Jinja) i lintuj wynik; `yaml-files` z `*.yaml.j2` ma sens tylko dla szablonów bez wstawek w
miejscach kluczy i wartości.

### Przepis 9. Wiele dokumentów w pliku i `---`
Pliki Kubernetes z kilkoma zasobami (`---` między nimi) są sprawdzane dokument po dokumencie; reguła
`document-start` wymaga `---` także na początku pierwszego. Jeśli zespół go nie używa — `document-start:
disable` (przepis 3); jeśli używa — `yamllint` zgłosi każdy plik bez niego (`1:1 warning missing
document start`).

### Przepis 10. Stdin (np. wynik generatora)
```bash
printf 'a: 1\na: 2\n' | yamllint -
# stdin
#   2:1 error duplication of key "a" in mapping (key-duplicates)
helm template ./wykres | yamllint -d relaxed -       # wyrenderowany manifest bez zapisywania na dysk
kubectl kustomize ./overlays/prod | yamllint -
```

### Przepis 11. Kolejność kluczy (opcjonalnie)
```bash
printf 'banan: 1\nałun: 2\nzebra: 3\n' > kol2.yaml
yamllint -d '{extends: default, rules: {document-start: disable, key-ordering: enable}}' kol2.yaml
#   2:1 error wrong ordering of key "ałun" in mapping (key-ordering)
```
Przydatne w plikach z listą ustawień lub tłumaczeń, żeby łatwo znajdować klucze i unikać konfliktów
scalania. Kolejność zależy od ustawienia `locale` w konfiguracji.

### Przepis 12. Hak `lefthook` i krok CI
```yaml
# lefthook.yml
pre-commit:
  commands:
    yamllint:
      glob: "*.{yml,yaml}"
      run: yamllint -s {staged_files}
```
W CI: `yamllint -s -f github .` (adnotacje) albo `-f parsable` do raportu.

### Przepis 13. Formatowanie automatyczne, potem kontrola
```bash
cp docker-compose.yml dc2.yml && prettier --write dc2.yml
yamllint -d '{extends: default, rules: {document-start: disable}}' dc2.yml
#   9:14 warning truthy value …          ← zostało
#   10:7 error duplication of key "TRYB" ← zostało
```
prettier poprawił wcięcie, nawiasy (`[dane:/var/lib/postgresql/data]`) i spacje na końcu, ale nie
może rozstrzygnąć duplikatu ani zmienić `yes` — to decyzje merytoryczne. Kolejność: `prettier --write`,
potem `yamllint`.

### Przepis 14. Który plik zostanie sprawdzony
```bash
yamllint --list-files .
# ./docker-compose.yml
# ./.github/workflows/ci.yml          ← katalogi ukryte są sprawdzane
# ./k8s/zasoby.yaml
```
Pliki o innych rozszerzeniach (`.yaml.dist`, `Taskfile`, `.clang-format`) dodaj do `yaml-files`.

### Przepis 15. Ten sam plik, różne wartości — pułapki YAML 1.1 i 1.2
```yaml
---
kraj: NO
godzina: 12:30
wersja: 1.10
kod: 0755
kod_nowy: 0o755
tysiac: 1_000
pusto: ~
liczba: 1e3
data: 2026-09-29
```
| Klucz | PyYAML (YAML 1.1, Python) | yq (YAML 1.2) | yamllint (reguły włączone) |
|---|---|---|---|
| `kraj: NO` | `false` | `"NO"` | `truthy` — ostrzeżenie |
| `godzina: 12:30` | **750** (sześćdziesiątkowo) | `"12:30"` | brak uwag |
| `wersja: 1.10` | `1.1` | `1.10` | brak uwag |
| `kod: 0755` | **493** (ósemkowo) | 755 | `forbidden implicit octal value` — błąd |
| `kod_nowy: 0o755` | `"0o755"` (napis) | 493 | `forbidden explicit octal value` — błąd |
| `tysiac: 1_000` | 1000 | 1000 | brak uwag |
| `liczba: 1e3` | `"1e3"` (napis) | liczba 1e3 | `forbidden scientific notation` — błąd (z `float-values`) |
| `data: 2026-09-29` | data | napis | brak uwag |

Sprawdzone na serwerze (Python z PyYAML, `yq -o json`, yamllint z włączonymi `truthy`, `octal-values`,
`float-values`). Wniosek: **wszystko, co ma być napisem — w cudzysłowie** (kody krajów, godziny,
numery wersji, kody pocztowe, uprawnienia plików), a w bramce włącz `octal-values` i `float-values`.
Reguła `quoted-strings` (`required: only-when-needed` lub `true`) potrafi wymusić cudzysłowy tam, gdzie
zespół tego chce.

### Przepis 16. Kotwice i aliasy (compose, CI)
```yaml
baza: &baza
  obraz: nginx:1.27
web:
  <<: *baza
api:
  <<: *brak          # alias bez kotwicy
stary: &baza         # ta sama nazwa kotwicy drugi raz
nieuzywany: &sierota 5
```
```bash
yamllint -d '{extends: default, rules: {anchors: {forbid-undeclared-aliases: true, forbid-duplicated-anchors: true, forbid-unused-anchors: true}}}' kotwice.yaml
#   9:7   error found undeclared alias "brak"      (anchors)
#   10:8  error found duplicated anchor "baza"     (anchors)
#   10:8  error found unused anchor "baza"         (anchors)
#   12:13 error found unused anchor "sierota"      (anchors)
```
Parser zatrzyma się tylko na aliasie bez kotwicy (PyYAML: błąd w linii 9); powtórzona kotwica i
nieużywane kotwice przejdą bez słowa, a powtórzenie może podmienić wartości w kolejnych aliasach.

### Przepis 17. Cudzysłowy według zasad zespołu
```bash
# cudz.yaml: nazwa: "Sklep" / opis: Sklep internetowy / kod: "01234" / port: 8080
yamllint -d '{extends: default, rules: {quoted-strings: {quote-type: double, required: true}}}' cudz.yaml
#   3:7 error string value is not quoted with double quotes (quoted-strings)       ← opis
yamllint -d '{extends: default, rules: {quoted-strings: {quote-type: double, required: only-when-needed}}}' cudz.yaml
#   2:8 error string value is redundantly quoted with double quotes (quoted-strings) ← "Sklep"
```
W trybie `only-when-needed` cudzysłów w `kod: "01234"` **nie** jest zgłaszany jako zbędny — bez niego
wartość byłaby liczbą; yamllint rozumie, kiedy cudzysłów zmienia typ.

### Przepis 18. Puste wartości (np. zmienne środowiskowe w compose)
```bash
# puste.yaml: services.web.environment: { KLUCZ_API: (puste), TRYB: dev }
yamllint -d '{extends: default, rules: {empty-values: enable}}' puste.yaml
#   5:17 error empty value in block mapping (empty-values)
```
`KLUCZ_API:` bez wartości to `null` — Docker Compose przekaże wtedy zmienną z powłoki (albo pustą).
Jeśli to celowe, udokumentuj; jeśli nie — reguła `empty-values` złapie to przed wdrożeniem.

### Przepis 19. Plik workflow: styl (yamllint) i semantyka (actionlint)
```yaml
# .github/workflows/ci.yml
      - run: echo ${{ github.event.nieistnieje.x }
      - uses: actions/checkout@v4
        with:
          fetch-deph: 0
```
```bash
yamllint -d '{extends: default, rules: {truthy: {check-keys: false}, document-start: disable}}' .github/workflows/ci.yml
echo $?        # 0 — poprawny YAML
actionlint .github/workflows/ci.yml
# …:7:51: got unexpected EOF while lexing end marker }}, expecting '}' [expression]
# …:10:11: input "fetch-deph" is not defined in action "actions/checkout@v4". available inputs are "clean", "fetch-depth" …
# …:7:9: shellcheck reported issue in this script: SC2296:error … / SC2086:info …
echo $?        # 1
```
Literówka w nazwie wejścia akcji i niedomknięte wyrażenie to poprawny YAML — widzi je dopiero
actionlint (który dodatkowo przepuszcza skrypty `run:` przez shellcheck). Dla plików CI zawsze oba.

## 7. Integracja z innymi programami serwera

- **`actionlint`** — semantyka workflow GitHub Actions; razem z yamllint dla `.github/workflows`.
- **`checkov`** — bezpieczeństwo manifestów i compose; **`hadolint`** — Dockerfile obok compose.
- **`prettier`** — formatowanie (przepis 13).
- **`yq`** — odczyt wartości po naprawie; **`gron`** z `yq -o json` — szukanie ścieżek.
- **`lefthook`**, **`pre-commit`** — haki (przepis 12).
- **`bat -A`** — pokaże tabulatory w YAML (błąd składni `found character '\t' that cannot start any token`).

## 8. Wydajność

- 120 002 linii YAML (20 tys. obiektów): 6,6 s — yamllint jest dokładny, ale nie najszybszy. Duże
  pliki generowane (np. zrzuty danych) wyklucz w `ignore`.
- Małe pliki konfiguracyjne: ułamki sekundy; w haku sprawdzaj tylko pliki z indeksu (`{staged_files}`).

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `truthy value should be one of [false, true]` przy `on:` w Actions | klucz `on` to w YAML 1.1 wartość logiczna | `truthy: {check-keys: false}` |
| Wartość z pliku „inna” w aplikacji | duplikat klucza, `yes/no/on/off`, zero wiodące | `key-duplicates`, `truthy`, `octal-values` |
| `wrong indentation: expected 4 but found 5` | niespójne wcięcie | `prettier --write` albo ręcznie |
| `found character '\t' that cannot start any token (syntax)` | tabulator w YAML | zamień na spacje (`bat -A` pokaże) |
| Błędy `braces` w szablonach | składnia Jinja/Helm | lintuj wyrenderowany wynik |
| Kod 0, a są uwagi | tylko ostrzeżenia | `-s` |
| Konfiguracja ignorowana | plik o innej nazwie lub w innym katalogu | `.yamllint` w katalogu uruchomienia albo `-c` |
| Plik nie sprawdzany | rozszerzenie spoza `yaml-files` lub `ignore` | `--list-files`, dopisz wzorzec |
| Kod kraju „NO” zamienia się w `false`, godzina 12:30 w 750 | YAML 1.1 w parserze aplikacji | cudzysłowy; `truthy`, `quoted-strings` (przepis 15) |
| Alias `*nazwa` „nie działa” lub zmienia wartość | kotwica powtórzona albo nieistniejąca | reguła `anchors` z opcjami `forbid-*` (przepis 16) |
| Zmienna środowiskowa pusta w kontenerze | `KLUCZ:` bez wartości (null) | `empty-values` (przepis 18) |

## 10. Checklista

- [ ] `.yamllint` w repozytorium: `extends: default`, rozsądne `line-length`, `truthy.check-keys: false` dla Actions, `octal-values` włączone.
- [ ] Zero duplikatów kluczy (błąd, nigdy wyłączany globalnie).
- [ ] Szablony renderowane przed lintowaniem.
- [ ] Formatowanie przez `prettier`, kontrola przez yamllint.
- [ ] Hak z `{staged_files}` i krok CI z `-s -f github`.
- [ ] Pliki workflow dodatkowo `actionlint`, manifesty — `checkov`.
- [ ] Wartości „wyglądające na liczby lub logiczne” (kody, wersje, godziny) w cudzysłowie; reguły `anchors` i `empty-values` rozważone dla compose.

## 11. Ścieżka nauki

1. **Start:** przepis 1 — czytanie wyniku, poziomy error/warning, kody wyjścia (przepis 6).
2. **Pułapki YAML:** przepis 2 i reguły `truthy`, `octal-values` (przepis 3).
3. **Konfiguracja:** przepisy 3, 4, 14 — projekt, jednorazowo, lista plików.
4. **Wyjątki:** przepis 7 — wyłączenia w komentarzach.
5. **Automatyzacja:** przepisy 5, 10, 12, 13 — formaty, stdin, hak, prettier.
6. **Zaawansowane:** szablony (przepis 8), wiele dokumentów (przepis 9), kolejność kluczy (przepis 11),
   łączenie z actionlint i checkov.

### Kolejność wdrożenia w istniejącym repozytorium
1. `yamllint --list-files .` — czy sprawdzane są właściwe pliki.
2. `yamllint -d relaxed .` — najpierw błędy merytoryczne (duplikaty, spacje, składnia).
3. `prettier --write` na plikach YAML, potem `yamllint .` z docelową konfiguracją `.yamllint`.
4. Hak i CI z `-s`; wyjątki tylko komentarzem przy konkretnej linii.

## 12. Licencja

yamllint — licencja **GPL-3.0**. Użycie do sprawdzania plików nie nakłada obowiązków na sprawdzane pliki.
