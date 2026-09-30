---
name: pip-audit
description: >-
  pip-audit 2.10.1 — znane podatności (PYSEC, GHSA, CVE) w zależnościach Pythona z bazy PyPI lub OSV:
  pliki requirements, projekt z pyproject.toml, plik blokady pylock.toml (--locked), zainstalowane
  środowisko (--path). Pokazuje wersję z poprawką, umie sam podnieść wersje (--fix), wynik w
  kolumnach, JSON, Markdown i CycloneDX. Użyj przed wdrożeniem i w CI, przy przejmowaniu projektu
  Pythona, po zgłoszeniu CVE w bibliotece. Zależności innych języków — osv-scanner, trivy; kod
  aplikacji — semgrep.
---

# pip-audit — znane podatności w zależnościach Pythona

## 1. Do czego służy i kiedy sięgać

pip-audit zbiera listę pakietów Pythona z wersjami (z pliku, projektu albo zainstalowanego środowiska)
i dla każdej pary nazwa–wersja pyta usługę podatności (domyślnie **PyPI JSON API**, opcjonalnie
**OSV**), czy są znane luki. Dla każdej luki podaje identyfikator (np. `PYSEC-2018-28`), aliasy
(`CVE-2018-18074`, `GHSA-x84v-xcm2-53pg`), wersje z poprawką i opcjonalnie opis.

Kiedy sięgać:
- przed wdrożeniem aplikacji Pythona i w każdej bramce CI;
- przy przejmowaniu cudzego projektu (stare `requirements.txt`);
- po ogłoszeniu podatności w popularnej bibliotece („czy nas to dotyczy?”);
- przy przygotowaniu SBOM z podatnościami dla klienta (CycloneDX).

Przykład z serwera: `requests==2.19.0`, `jinja2==2.10`, `urllib3==1.24.1`, `flask==2.3.3` →
`Found 48 known vulnerabilities in 4 packages`, kod wyjścia 1, 0,56 s.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Porównanie | Kiedy wybrać |
|---|---|---|
| `pip-audit` 2.10.1 | tylko Python; rozumie requirements, pyproject, pylock, środowiska; `--fix`; CycloneDX | projekty Pythona, bramka CI Pythona |
| `osv-scanner` 2.6.0 | wiele ekosystemów (npm, Go, Cargo, PyPI…), tabela z CVSS; na tym samym `requirements.txt` ~1 s | repozytoria wielojęzyczne, jedno narzędzie dla wszystkiego |
| `trivy fs` / `trivy image` | podatności pakietów systemowych i bibliotek w katalogach i obrazach | obrazy kontenerów, serwery |
| `semgrep` | błędy bezpieczeństwa **w kodzie** aplikacji | własny kod, nie zależności |
| `trufflehog`, `gitleaks` | sekrety | wycieki kluczy |
| `checkov` | konfiguracja infrastruktury | Terraform, Kubernetes, Dockerfile |

### Współpraca z `bramka`

`bramka` dla Pythona uruchamia `pytest`, `ruff` i opcjonalnie `mypy` — podatności zależności nie
sprawdza, a `.bramka.toml` nie przyjmuje własnych poleceń. pip-audit uruchamiaj obok: w CI przed
wdrożeniem, w haku `pre-push` (`lefthook`/`pre-commit`) albo ręcznie po zmianie zależności. Kolejność:
`bramka` (testy) → `pip-audit` (zależności) → wdrożenie.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `pip-audit` → nakładka `/danaco/programy/bin/pip-audit` (`exec …/python-analiza-kodu/srodowisko/bin/pip-audit "$@"`) |
| Środowisko | `/danaco/programy/kod/narzedzia/python-analiza-kodu/srodowisko` (Python 3.13.15, z `pip`); te samo środowisko zawiera `radon`, `codespell`, `yamllint`, `pre-commit`, `pyinstrument`, `austin`, `locust` |
| Wersja | `pip-audit 2.10.1` |
| Rejestr | `/danaco/programy/katalog/rejestr/bezpieczenstwo.json`, wpis `"polecenie": "pip-audit"`, wywołanie `pip-audit -r requirements.txt` |
| Sieć | wymaga dostępu do `pypi.org` lub `api.osv.dev` (na serwerze przez pośrednika — działa) |

## 3. Pliki tymczasowe i cache

- Cache HTTP: domyślnie cache pip — `PIP_CACHE_DIR=/danaco/cache/pip` (zapisywalny, wspólny; po
  próbach ~2,2 MB, katalogi `http-v2`, `selfcheck`); inny katalog: `--cache-dir "$TMPDIR/pip-audit"`.
- Przy rozwiązywaniu zależności z `requirements.txt` (bez `--no-deps`) pip-audit tworzy **tymczasowe
  środowisko wirtualne** w `$TMPDIR` (`/danaco/cache/konta/$USER/tmp/tmp…/bin/python3.13`) i uruchamia w
  nim `pip install --dry-run --report` — widać to w komunikatach błędów. Upewnij się, że `TMPDIR`
  wskazuje katalog tymczasowy konta.
- Raporty (`-o`) zapisuj do `$TMPDIR` lub katalogu raportów CI, nie do repozytorium.
- **`--fix` zmienia pliki** — przy `-r requirements.txt` przepisuje wersje w tym pliku (sprawdzone).

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| (brak źródła) | audyt środowiska, w którym działa pip-audit (tu: jego własne środowisko) |
| `project_path` | projekt lokalny (np. `.` z `pyproject.toml`) |
| `-r, --requirement PLIK` | plik requirements (można powtarzać; `/dev/stdin` działa jako plik) |
| `--locked` | pliki blokady projektu w formacie **pylock** (`pylock.toml`, PEP 751); `uv.lock` nie jest rozpoznawany (sprawdzone: `no lockfiles found in .`) |
| `--path ŚCIEŻKA` | audyt pakietów zainstalowanych w podanym katalogu `site-packages` (powtarzalne) |
| `-l, --local` | tylko pakiety lokalne środowiska |
| `--no-deps` | bez rozwiązywania zależności — wymaga wersji przypiętych `==` |
| `--disable-pip` | bez użycia pip (tylko z `--no-deps` albo z haszami) — najszybsze i bez instalacji |
| `--require-hashes` | wymaga `--hash` dla każdego wymagania (włączane samo, gdy plik zawiera hasze) |
| `--index-url`, `--extra-index-url` | własne repozytoria pakietów |
| `--skip-editable` | pomija pakiety instalowane w trybie edytowalnym |
| `-s, --vulnerability-service pypi\|osv\|esms` | źródło danych o podatnościach (domyślnie `pypi`) |
| `--osv-url URL` | własny punkt OSV |
| `-f, --format columns\|json\|markdown\|cyclonedx-json\|cyclonedx-xml` | format wyniku |
| `--desc [on\|off\|auto]`, `--aliases [on\|off\|auto]` | opisy i aliasy (w `json` domyślnie włączone) |
| `-o, --output PLIK` | zapis do pliku |
| `--ignore-vuln ID` | pomija wskazaną podatność (powtarzalne) |
| `--fix` | podnosi wersje podatnych pakietów; z `-d/--dry-run` tylko pokazuje, co by zrobił |
| `-d, --dry-run` | bez `--fix`: tylko zbiera zależności (bez audytu) |
| `-S, --strict` | porażka, gdy nie da się zebrać którejkolwiek zależności |
| `--timeout N` | limit czasu połączeń (domyślnie 15 s) |
| `--progress-spinner on\|off` | wskaźnik postępu (w logach CI: `off`) |
| `-v` | więcej komunikatów |

**Kod wyjścia:** 1 — znaleziono podatności (sprawdzone) albo błąd; 0 — brak znanych podatności
(„No known vulnerabilities found”).

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Katalog próbny `$TMPDIR/pa`, plik `requirements.txt`:
```
requests==2.19.0
jinja2==2.10
urllib3==1.24.1
flask==2.3.3
```

### Przepis 1. Plik z przypiętymi wersjami — szybko i bez instalowania
```bash
pip-audit -r requirements.txt --no-deps --disable-pip --progress-spinner off
# Name     Version ID              Fix Versions
# requests 2.19.0  PYSEC-2018-28   2.20.0
# jinja2   2.10    PYSEC-2021-66   2.11.3
# urllib3  1.24.1  PYSEC-2019-133  1.24.2
# flask    2.3.3   PYSEC-2026-2151 3.1.3
# …
# Found 48 known vulnerabilities in 4 packages          (kod 1, 0,56 s)
```
Ostrzeżenia `--no-deps is supported, but users are encouraged to fully hash their pinned dependencies`
idą na stderr — w raportach przekieruj `2>/dev/null` albo zapisz osobno.

### Przepis 2. Pułapka: rozwiązywanie zależności może się nie udać
```bash
pip-audit -r requirements.txt --progress-spinner off
# ERROR:pip_audit._virtual_env:internal pip failure: ERROR: Cannot install -r requirements.txt (line 1)
#   and urllib3==1.24.1 because these package versions have conflicting dependencies.
# ERROR:pip_audit._cli:Failed to install packages: […/tmp/tmp2t44v80z/bin/python3.13 -m pip install … --dry-run …]
```
Bez `--disable-pip` pip-audit próbuje rozwiązać zależności w tymczasowym środowisku (w `$TMPDIR`);
sprzeczne przypięcia (tu `requests 2.19.0` wymaga starszego `urllib3`) kończą audyt błędem, zanim
cokolwiek sprawdzi. Dla plików w pełni przypiętych używaj przepisu 1; dla niepełnych — najpierw
wygeneruj pełną blokadę (przepis 5).

### Przepis 3. JSON, aliasy CVE i usuwanie powtórzeń
```bash
pip-audit -r requirements.txt --no-deps --disable-pip -f json --progress-spinner off 2>/dev/null > "$TMPDIR/pa.json"
jq '[.dependencies[].vulns[].id] | length' "$TMPDIR/pa.json"                 # 48
jq '[.dependencies[].vulns[].id] | unique | length' "$TMPDIR/pa.json"        # 24
jq -r '.dependencies[] | .name as $n | .vulns | unique_by(.id)[]
       | [$n, .id, (.fix_versions|join(",")), (.aliases|map(select(startswith("CVE")))|join(","))] | @tsv' "$TMPDIR/pa.json"
# requests	PYSEC-2018-28	2.20.0	CVE-2018-18074
# requests	PYSEC-2023-74	2.31.0	CVE-2023-32681 …
```
Sprawdzone: w tej wersji każda podatność pojawia się **dwukrotnie** (48 wpisów, 24 unikalne
identyfikatory) — także w tabeli. Licząc podatności do raportu, deduplikuj po `id`. Struktura:
`dependencies[] {name, version, vulns[] {id, fix_versions[], aliases[], description}}`, `fixes[]`.

### Przepis 4. Źródło OSV zamiast PyPI
```bash
pip-audit -r requirements.txt --no-deps --disable-pip -s osv --progress-spinner off 2>/dev/null | head -8
```
OSV łączy dane PyPI Advisory z GHSA i innymi — lista i kolejność bywają inne niż z PyPI. Przy
rozbieżnościach sprawdź obie usługi; OSV ma też własny punkt (`--osv-url`) dla środowisk z lustrem.

### Przepis 5. Projekt z `pyproject.toml` i blokadą uv
```bash
cd "$TMPDIR/pa/proj"          # pyproject.toml: dependencies = ["jinja2==2.10"]
pip-audit . --progress-spinner off                         # projekt: jinja2 2.10 … PYSEC-2026-1475 3.1.5
uv lock -q                                                 # uv.lock
pip-audit --locked .                                       # ERROR: no lockfiles found in .   ← uv.lock nieobsługiwany
uv export --format pylock.toml -o pylock.toml -q
pip-audit --locked . --progress-spinner off                # działa: podatności jinja2 z pylock.toml
uv export --format requirements-txt -q > "$TMPDIR/req-lock.txt"
pip-audit -r "$TMPDIR/req-lock.txt" --no-deps --disable-pip   # alternatywa przez requirements z haszami
```
`uv export --format requirements-txt` dołącza hasze, więc pip-audit sam włącza tryb haszy — audyt
dokładnie tych artefaktów, które zostaną zainstalowane.

### Przepis 6. Zainstalowane środowisko (serwer, venv aplikacji)
```bash
pip-audit --path /danaco/programy/kod/python/srodowiska/narzedzia/lib/python3.13/site-packages --progress-spinner off
# No known vulnerabilities found          (0,74 s)
pip-audit --progress-spinner off           # własne środowisko pip-audit: No known vulnerabilities found
/ścieżka/.venv/bin/python -m pip list --format=freeze > "$TMPDIR/venv.txt" && pip-audit -r "$TMPDIR/venv.txt" --no-deps --disable-pip
```
`--path` audytuje pakiety leżące w katalogu `site-packages` bez uruchamiania interpretera tego
środowiska — działa także dla środowisk bez pip (jak środowiska domenowe serwera).

### Przepis 7. Automatyczne podniesienie wersji
```bash
cp requirements.txt req-fix.txt
pip-audit -r req-fix.txt --no-deps --disable-pip --fix --dry-run --progress-spinner off 2>&1 | grep 'would'
# Dry run: would have upgraded requests to 2.33.0 / jinja2 to 3.1.6 / urllib3 to 2.7.0 / flask to 3.1.3
pip-audit -r req-fix.txt --no-deps --disable-pip --fix --progress-spinner off
# … Successfully upgraded urllib3 (1.24.1 => 2.7.0) …
cat req-fix.txt      # requests==2.33.0  jinja2==3.1.6  urllib3==2.7.0  flask==3.1.3
```
`--fix` wybiera najnowszą wersję usuwającą wszystkie znane luki — często **major** (tu Jinja2 2 → 3,
Flask 2 → 3). Zawsze na gałęzi, potem testy (`bramka --pelna`) i przegląd zmian API.

### Przepis 8. Świadome wyjątki
```bash
pip-audit -r requirements.txt --no-deps --disable-pip --ignore-vuln PYSEC-2026-2151 2>/dev/null | grep -c flask   # 0
```
Każdy wyjątek zapisz z uzasadnieniem i datą przeglądu (np. „funkcja niewykorzystywana w projekcie,
aktualizacja w sprincie X”) — w pliku CI albo w dokumentacji projektu. Wyjątek działa po identyfikatorze z kolumny ID, a także po aliasie — sprawdzone:
`--ignore-vuln CVE-2026-27205` usunął z wyniku tę samą lukę Flaska co `PYSEC-2026-2151`.

### Przepis 9. Raport dla ludzi (Markdown) i SBOM (CycloneDX)
```bash
pip-audit -r requirements.txt --no-deps --disable-pip -f markdown --progress-spinner off 2>/dev/null > "$TMPDIR/podatnosci.md"
# Name | Version | ID | Fix Versions
# [requests](https://pypi.org/project/requests/) | 2.19.0 | [PYSEC-2018-28](https://osv.dev/vulnerability/PYSEC-2018-28) | 2.20.0
pip-audit -r requirements.txt --no-deps --disable-pip -f cyclonedx-json --progress-spinner off 2>/dev/null > "$TMPDIR/sbom.json"
jq -c '{format: .bomFormat, spec: .specVersion, comps: (.components|length), vulns: (.vulnerabilities|length)}' "$TMPDIR/sbom.json"
# {"format":"CycloneDX","spec":"1.4","comps":4,"vulns":36}
```
Markdown zawiera odnośniki do PyPI i OSV — gotowy do wklejenia w zgłoszenie. CycloneDX 1.4 (JSON lub
XML) to standardowy SBOM z sekcją podatności.

### Przepis 10. Bramka CI
```bash
pip-audit -r requirements.txt --no-deps --disable-pip --progress-spinner off --desc off \
  -o "$TMPDIR/pip-audit.txt" || { echo "PODATNOŚCI:"; cat "$TMPDIR/pip-audit.txt"; exit 1; }
```
Kod 1 zatrzymuje zadanie. Dla zespołów wolących raport bez blokady: `|| true` i publikacja pliku.

### Przepis 11. Porównanie z osv-scanner
```bash
osv-scanner scan -L requirements.txt
# tabela: adres osv.dev, CVSS, ekosystem PyPI, pakiet, wersja, wersja z poprawką, plik źródłowy (~1 s)
```
osv-scanner podaje wynik CVSS i obejmuje także `package-lock.json`, `go.mod`, `Cargo.lock` — dobre do
jednego raportu dla całego repozytorium; pip-audit — do pracy stricte w Pythonie (`--fix`, pylock,
środowiska).

### Przepis 12. Przegląd wszystkich środowisk Pythona na serwerze
```bash
for sp in /danaco/programy/kod/python/srodowiska/*/lib/python3.*/site-packages \
          /danaco/programy/obraz/twarze/srodowisko/lib/python3.13/site-packages \
          /danaco/programy/wideo/manim/srodowisko/lib/python3.13/site-packages; do
  n=$(ls -d "$sp"/*.dist-info | wc -l)
  r=$(pip-audit --path "$sp" --progress-spinner off -f json 2>/dev/null \
      | jq '[.dependencies[] | select(.vulns|length>0) | .name] | unique | join(",")')
  echo "$sp pakietow=$n podatne=$r"
done
```
Wynik z 29.09.2026: `srodowiska/dane` (19 pakietów), `narzedzia` (25), `wiedza` (65), `wideo/manim` (33)
— bez znanych podatności; `obraz/twarze` (66) — **`basicsr` 1.4.2**, `PYSEC-2026-1215`
(`CVE-2024-27763`), **bez wersji z poprawką** (`fix_versions` puste). Taką lukę zgłasza się
opiekunowi środowiska z oceną, czy podatna funkcja jest używana — aktualizacja nie jest możliwa, a
wyjątek (`--ignore-vuln`) powinien mieć datę ponownego przeglądu. Środowiska serwera są tylko do
odczytu — naprawa to zadanie dla operatora, nie `--fix`.

### Przepis 13. Hak `lefthook` przed wypchnięciem
```yaml
# lefthook.yml
pre-push:
  commands:
    pip-audit:
      glob: "requirements*.txt"
      run: pip-audit -r requirements.txt --no-deps --disable-pip --progress-spinner off
```
```bash
lefthook run pre-push --all-files      # 🥊 pip-audit (0.20 seconds), kod 1 — push zostałby zatrzymany
```
`glob` sprawia, że hak działa tylko wtedy, gdy wśród plików są pliki requirements; `--all-files`
wymusza sprawdzenie przy ręcznym uruchomieniu. Hak przed pushem, a nie przed commitem: zapytania do
sieci trwają dłużej niż lokalne lintery.

### Przepis 14. Opis luki w tabeli
```bash
pip-audit -r requirements.txt --no-deps --disable-pip --desc on --progress-spinner off 2>/dev/null | head -3
# Name     Version ID            Fix Versions  Description
# requests 2.19.0  PYSEC-2018-28 2.20.0        The Requests package before 2.20.0 for Python sends an HTTP
#                                              Authorization header to an http URI upon re…
```
Opis pozwala szybko ocenić, czy luka dotyczy sposobu użycia biblioteki w projekcie (np. przekierowania
HTTPS→HTTP z nagłówkiem autoryzacji). W JSON opisy są domyślnie włączone (`--desc auto`).

### Przepis 15. Pakiety prywatne i usługa `esms`
```bash
printf 'nieistniejacy-pakiet-danaco==1.0\n' > zly.txt
pip-audit -r zly.txt --no-deps --disable-pip --progress-spinner off
# Name                        Skip Reason
# nieistniejacy-pakiet-danaco Dependency not found on PyPI and could not be audited: …
pip-audit -r requirements.txt --no-deps --disable-pip -s esms --progress-spinner off
# … urllib3 1.24.1 CVE-2020-26137 1.25.9 / flask 2.3.3 CVE-2026-27205 3.1.3   ← identyfikatory CVE zamiast PYSEC
```
Pakiety spoza PyPI (wewnętrzne, prywatne indeksy) są **pomijane** z wpisem w tabeli „Skip Reason”,
a kod wyjścia zależy tylko od znalezionych luk (sprawdzone: 0). Z `-S/--strict` każde pominięcie kończy
audyt porażką (sprawdzone: kod 1) — w CI z prywatnymi pakietami zdecyduj świadomie, czy chcesz tego zachowania. Usługa `esms`
zwraca te same luki pod identyfikatorami CVE.

## 6. Integracja z innymi programami serwera

- **`uv`** — `uv lock`, `uv export --format pylock.toml | requirements-txt` (przepis 5).
- **`bramka`** — testy po `--fix` (`bramka --pelna`).
- **`osv-scanner`**, **`trivy`** — wielojęzyczne i obrazowe skanowanie (przepis 11).
- **`jq`** — obróbka JSON (przepis 3).
- **`lefthook`**/**`pre-commit`** — hak `pre-push` z przepisem 10.
- **`semgrep`** — luki w kodzie aplikacji (uzupełnienie).
- **`python-narzedzia`** — `packaging.version` do porównania wersji z `fix_versions` we własnych skryptach.

## 7. Wydajność

- Tryb `--no-deps --disable-pip`: 0,56 s dla 4 pakietów, 0,74 s dla środowiska 25 pakietów —
  czas to głównie zapytania sieciowe (cache HTTP w `PIP_CACHE_DIR` przyspiesza powtórki).
- Rozwiązywanie zależności (bez `--no-deps`) tworzy środowisko i uruchamia pip — sekundy do minut
  przy dużych projektach; w CI lepiej audytować wygenerowaną blokadę.
- `--timeout` podnieś przy wolnym łączu; `--progress-spinner off` nie spowalnia logów.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `ResolutionImpossible` / `Failed to install packages` | sprzeczne przypięcia przy rozwiązywaniu zależności | `--no-deps --disable-pip` dla pełnych przypięć; pełna blokada z uv |
| `--disable-pip` odrzucone | brak `--no-deps` i haszy | dodaj `--no-deps` albo użyj pliku z haszami |
| `no lockfiles found in .` | `--locked` szuka `pylock.toml`, nie `uv.lock` | `uv export --format pylock.toml -o pylock.toml` |
| Podwojone wiersze w wyniku | powtórzenia w danych tej wersji | deduplikacja `unique_by(.id)` |
| Plik requirements zmienił się sam | `--fix` przepisuje wersje | pracuj na kopii/gałęzi; `--fix --dry-run` najpierw |
| Timeout połączenia | sieć, pośrednik, `--timeout 15` | większy `--timeout`, ponów; cache pip |
| „No known vulnerabilities found”, a wiadomo o luce | pakiet spoza wybranego źródła, zła ścieżka `--path`, luka tylko w OSV | `-s osv`, sprawdź źródło listy pakietów |
| Wersja nieprzypięta (`>=`) z `--no-deps` | pip-audit wymaga `==` | przypnij lub użyj blokady |

## 9. Checklista

- [ ] Audyt na **blokadzie** (pylock, requirements z haszami) — tym, co naprawdę trafi na serwer.
- [ ] Szybki tryb `--no-deps --disable-pip` dla pełnych przypięć.
- [ ] Wynik zdeduplikowany po `id`, z aliasami CVE w raporcie.
- [ ] `--fix` tylko na gałęzi, po nim testy i przegląd zmian major.
- [ ] Wyjątki `--ignore-vuln` z uzasadnieniem i datą przeglądu.
- [ ] Kod wyjścia 1 blokuje wdrożenie (CI/hak).
- [ ] Repozytorium wielojęzyczne — dodatkowo `osv-scanner`.
- [ ] Pakiety prywatne widoczne w „Skip Reason” — sprawdzone inną drogą (przegląd własnego kodu, `semgrep`).

## 10. Ścieżka nauki

1. **Start:** przepis 1 — czytanie tabeli (ID, wersja z poprawką).
2. **Źródła listy pakietów:** przepisy 5 i 6 — projekt, blokady, środowiska; pułapka z przepisu 2.
3. **Raportowanie:** przepisy 3 i 9 — JSON, deduplikacja, Markdown, SBOM.
4. **Naprawa:** przepisy 7 i 8 — `--fix`, wyjątki.
5. **Automatyzacja:** przepis 10 — bramka CI, hak `pre-push`.
6. **Zaawansowane:** porównanie usług PyPI/OSV (przepis 4) i narzędzi (przepis 11), własne indeksy
   pakietów (`--index-url`), audyt wielu środowisk serwera (`--path` w pętli).

## 11. Licencja

pip-audit — licencja **Apache-2.0** (projekt PyPA / Trail of Bits); swobodne użycie komercyjne. Dane o
podatnościach pochodzą z PyPI Advisory Database i OSV; przy przedrukowywaniu opisów w raportach
sprawdź licencje tych baz.
