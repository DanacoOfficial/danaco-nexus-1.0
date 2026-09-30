---
name: trufflehog
description: >-
  TruffleHog 3.97.9 — wyszukiwanie wycieków sekretów (klucze API, tokeny, webhooki, klucze
  prywatne, hasła w adresach baz) w historii git, katalogach, stdin i wielu innych źródłach; detektory
  nazwane według dostawców, z instrukcją rotacji, opcjonalna weryfikacja aktywności klucza u
  dostawcy. Użyj przy audycie repozytorium przed publikacją lub przekazaniem klientowi, przy
  podejrzeniu wycieku, do sprawdzenia całej historii commitów, w haku i w CI (--fail, kod 183).
  Zawsze z --no-verification i --no-update, chyba że świadomie sprawdzasz, czy klucz jest aktywny.
  Szybka kontrola bez sieci — gitleaks.
---

# trufflehog — wycieki sekretów w repozytoriach i plikach

## 1. Do czego służy i kiedy sięgać

TruffleHog dzieli źródło (historię git, katalog, strumień) na fragmenty, dekoduje je (także base64,
UTF-16, obiekty `.git`) i przepuszcza przez detektory rozpoznające konkretne typy sekretów: token
GitHuba, webhook Slacka, klucz prywatny PEM, adres PostgreSQL z hasłem, klucze ElevenLabs, AWS,
Stripe i setki innych. Każde trafienie ma:
- **typ detektora** i **instrukcję rotacji** (`Rotation_guide: https://howtorotate.com/…`);
- **miejsce**: commit, autor, plik, linia (git) albo plik i linia (katalog);
- **status weryfikacji**: `verified` (dostawca potwierdził, że klucz działa), `unverified`
  (wykryty, nie sprawdzony), `unknown` (weryfikacja się nie udała).

Kiedy sięgać: przed upublicznieniem repozytorium lub przekazaniem kodu klientowi, po zgłoszeniu
podejrzenia wycieku, przy przejmowaniu cudzego projektu, w haku przed commitem/pushem i w CI.

### Weryfikacja — najważniejsza decyzja

Bez `--no-verification` trufflehog **wysyła każdy znaleziony kandydat do API dostawcy**, żeby
sprawdzić, czy działa (wpis rejestru serwera ostrzega o tym wprost). To:
- ujawnia sekret zewnętrznej usłudze i zostawia ślad w jej logach,
- wymaga sieci (na serwerze ruch wychodzi przez pośrednika),
- jest przydatne tylko wtedy, gdy świadomie chcesz wiedzieć, czy wyciekły klucz trzeba rotować w pierwszej kolejności.

Domyślnie na serwerze: **zawsze `--no-verification` i `--no-update`** (to drugie wyłącza sprawdzanie
aktualizacji w sieci). Weryfikację uruchamiaj tylko na wyraźne polecenie, na konkretnym wyniku.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Porównanie (sprawdzone) | Kiedy wybrać |
|---|---|---|
| `trufflehog` 3.97.9 | repozytorium próbne: 2 sekrety w historii, 0,96 s; katalog skilli (38 MB): 5 trafień (PrivateKey 2, Mockaroo, ElevenLabs, Postgres), 1,2 s | audyt, historia, nazwane detektory, opcjonalna weryfikacja, wiele źródeł (git, filesystem, stdin, S3, GitHub, Docker…) |
| `gitleaks` 8.30.1 | to samo repozytorium: 2 wycieki, 0,2 s; katalog skilli: 54 trafienia (dużo reguł ogólnych, więcej fałszywych alarmów) | szybki hak przed commitem bez sieci, prosta konfiguracja `.gitleaks.toml` |
| `semgrep`, `trivy fs` | skanery szerszego zakresu (kod, podatności) z własnymi regułami sekretów | gdy i tak są w procesie CI |

Praktycznie: `gitleaks` w haku przed commitem (szybko, lokalnie), `trufflehog` w audycie i w CI na
pełnej historii.

### Współpraca z `bramka`

`bramka` (v2) uruchamia testy i lintery kodu (go vet, ruff, mypy, oxlint/biome, tsc, cargo) —
sekretów nie szuka, a `.bramka.toml` nie przyjmuje własnych poleceń. TruffleHog działa obok: w haku
(`lefthook`, `pre-commit`), w CI przed wdrożeniem i ręcznie przed publikacją; `bramka` pozostaje bramką
testów.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `trufflehog` → `/danaco/programy/bin/trufflehog` → `/danaco/programy/kod/narzedzia/trufflehog/trufflehog` |
| Wersja | `trufflehog 3.97.9` |
| Źródło | plik `ZRODLO`: `trufflehog_3.97.9_linux_amd64.tar.gz` z wydań GitHub; obok `LICENSE` |
| Rejestr | `/danaco/programy/katalog/rejestr/bezpieczenstwo.json`, wpis `"polecenie": "trufflehog"` |

## 3. Pliki tymczasowe, cache i bezpieczeństwo wyników

- `trufflehog git file://…` **klonuje** repozytorium do katalogu tymczasowego
  `$TMPDIR/trufflehog-<pid>-<liczba>` (widoczne w logu jako `Repository_local_path`) i usuwa go po
  skanowaniu. Upewnij się, że `TMPDIR=/danaco/cache/konta/$USER/tmp` — nie w `~`.
  `--clone-path` + `--no-cleanup` zostawiają klon (rośnie z każdym przebiegiem).
- Wynik zawiera **surowy sekret** (`Raw result`). Raportów nie zapisuj do repozytorium ani do
  katalogów współdzielonych; trzymaj je w `$TMPDIR` z prawami 600 i usuwaj po obsłudze:
  `umask 077; trufflehog … --json > "$TMPDIR/sekrety.json"`.
- Na serwerze działa hook „Straż sekretów” sesji agenta – blokuje m.in. `cat .env` i `echo $ZMIENNA`.
  Do przeglądu wyników używaj pól bez wartości (typ, plik, linia, commit — przepis 5).

## 4. Pełny przegląd poleceń i flag

| Podkomenda | Źródło |
|---|---|
| `git URI` | repozytorium git: `file://.`, `https://…`, `ssh://…` — cała historia wszystkich gałęzi |
| `filesystem ŚCIEŻKA…` | pliki i katalogi (także `.git/objects`, archiwa, binaria) |
| `stdin` | strumień wejściowy |
| `github`, `gitlab`, `huggingface`, `postman`, `jenkins`, `circleci`, `travisci` | usługi zdalne (wymagają sieci i często tokenów) |
| `s3`, `gcs`, `docker`, `elasticsearch`, `syslog` | chmura, obrazy, logi |
| `multi-scan`, `json-enumerator` | wiele źródeł z konfiguracji / listy JSON |
| `analyze` | interaktywna analiza uprawnień wskazanego klucza (łączy się z dostawcą) |

Flagi wspólne:

| Flaga | Znaczenie |
|---|---|
| `--no-verification` | bez kontaktu z dostawcami (zalecane domyślnie) |
| `--no-update` | bez sprawdzania aktualizacji |
| `--results=verified,unverified,unknown,filtered_unverified` | które wyniki wypisać (domyślnie trzy pierwsze) |
| `--fail` | kod wyjścia **183**, gdy są wyniki |
| `--fail-on-scan-errors` | kod ≠ 0 także przy błędach skanowania |
| `-j, --json`, `--sarif`, `--github-actions`, `--json-legacy` | formaty wyjścia |
| `--no-color` | bez kolorów |
| `--include-detectors`, `--exclude-detectors` | lista detektorów (nazwy lub numery, zakresy) |
| `--config PLIK` | własne detektory (regex) i ustawienia |
| `--filter-entropy=3.0`, `--filter-unverified` | ograniczanie szumu z niezweryfikowanych |
| `--no-ignore-tag` | raportuj także linie z komentarzem `trufflehog:ignore` |
| `--concurrency N`, `--detector-timeout 30s` | wydajność |
| `--archive-max-size`, `--archive-max-depth`, `--archive-timeout`, `--force-skip-archives`, `--force-skip-binaries` | archiwa i binaria |
| `--max-decode-depth 5` | głębokość dekodowania zagnieżdżonego |
| `--log-level -1…5` | szczegółowość dziennika (stderr); `-1` wyłącza |

Flagi `git`: `--since-commit REV`, `--branch GAŁĄŹ`, `--max-depth N`, `--bare`, `-i/--include-paths PLIK`,
`-x/--exclude-paths PLIK`, `--exclude-globs "wzorce"`, `--clone-path`, `--no-cleanup`,
`--trust-local-git-config`. Flagi `filesystem`: `--directory` (powtarzalne), `-i`, `-x`,
`-s/--max-symlink-depth`.

**Kody wyjścia:** 0 — koniec skanowania (także gdy coś znaleziono, bez `--fail`); 183 — znaleziono
wyniki przy `--fail` (sprawdzone).

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Repozytorium próbne w `$TMPDIR/proba-th`: commit 1 dodaje `konfig.py` z tokenem GitHuba (`ghp_…`,
losowym) i `powiadom.sh` z webhookiem Slacka; commit 2 zastępuje token odczytem ze zmiennej
środowiskowej. Poza repozytorium (nieśledzony) leży `klucz.pem` z `openssl genrsa`.

### Przepis 1. Cała historia repozytorium
```bash
cd "$TMPDIR/proba-th"
trufflehog git file://. --no-verification --no-update
```
```
Found unverified result 🐷🔑❓
Detector Type: SlackWebhook
Rotation_guide: https://howtorotate.com/docs/tutorials/slack-webhook/
Commit: 14149b2…   File: powiadom.sh   Line: 1
Found unverified result 🐷🔑❓
Detector Type: Github
Token_type: Personal Access Token (classic)
Commit: 14149b2…   File: konfig.py   Line: 1
… "verified_secrets": 0, "unverified_secrets": 2, "scan_duration": "10.785134ms"
```
Token usunięty w drugim commicie **nadal jest znaleziony** — tkwi w historii. Usunięcie z bieżącej
wersji pliku nie rozwiązuje wycieku: klucz trzeba unieważnić u dostawcy (link rotacji), a dopiero
potem ewentualnie czyścić historię.

### Przepis 2. Katalog (także pliki nieśledzone i `.git`)
```bash
trufflehog filesystem . --no-verification --no-update --no-color 2>/dev/null | grep -E 'Detector Type|File:'
# SlackWebhook  powiadom.sh
# SlackWebhook  .git/objects/6d/a0a0e3…
# PrivateKey    klucz.pem
# Github        .git/objects/ce/d57461…
```
`filesystem` dekoduje obiekty `.git`, więc widzi także historię — ale bez informacji o commicie.
Do audytu repozytorium używaj `git`, a `filesystem` do katalogów bez gita, archiwów, eksportów.

### Przepis 3. Wykluczanie ścieżek
```bash
printf '^\\.git/\n\\.pem$\n' > "$TMPDIR/th-wyklucz.txt"      # wyrażenia regularne, po jednym w wierszu
trufflehog filesystem . -x "$TMPDIR/th-wyklucz.txt" --no-verification --no-update --no-color 2>/dev/null | grep File:
# File: powiadom.sh
```
`-i PLIK` działa odwrotnie (tylko pasujące). Dla `git` szybsze jest `--exclude-globs "*.min.js,vendor/*"`
— filtruje już na poziomie `git log`.

### Przepis 4. Bramka CI z kodem wyjścia
```bash
trufflehog git file://. --no-verification --no-update --fail > /dev/null 2>&1; echo $?     # 183
trufflehog git file://. --no-verification --no-update --results=verified --fail > /dev/null 2>&1; echo $?  # 0
```
Uwaga: `--results=verified` razem z `--no-verification` nigdy nic nie zwróci — przy wyłączonej
weryfikacji każdy wynik jest `unverified`. W bramce bez sieci używaj domyślnego zestawu wyników.

### Przepis 5. JSON bez wypisywania sekretów
```bash
umask 077
trufflehog git file://. --no-verification --no-update --json 2>/dev/null > "$TMPDIR/th.json"
jq -r '[.DetectorName, .SourceMetadata.Data.Git.commit[0:8], .SourceMetadata.Data.Git.file, .SourceMetadata.Data.Git.line] | @tsv' "$TMPDIR/th.json"
```
Dla `filesystem` ścieżka to `.SourceMetadata.Data.Filesystem.file` i `.line`; inne pola: `DetectorType`
(numer, np. 15 = PrivateKey), `Verified`, `Raw` (sekret — nie wypisuj), `ExtraData`. Usuń plik po obsłudze.

### Przepis 6. Tylko nowe commity (hak, gałąź funkcji)
```bash
trufflehog git file://. --since-commit HEAD --no-verification --no-update --fail     # nic do sprawdzenia → 0
trufflehog git file://. --branch nowa --since-commit master --no-verification --no-update --fail
# finished scanning {"chunks": 2, "bytes": 20, … "unverified_secrets": 0}
```
Sprawdzone: `--since-commit REV` skanuje commity **po** REV (sam REV jest pominięty — przy korzeniu
historii wynik 0, choć sekrety są w korzeniu); `--max-depth 1` — tylko ostatni commit.
Do pełnego audytu nie podawaj tych flag.

### Przepis 7. Strumień (np. wynik innego polecenia, schowek, log)
```bash
git show HEAD~1 | trufflehog stdin --no-verification --no-update --no-color 2>/dev/null
```
Wypisuje `Detector Type` i `Raw result` dla każdego trafienia w strumieniu.

### Przepis 8. Własny detektor dla kluczy firmowych
```yaml
# $TMPDIR/th-konfig.yaml
detectors:
  - name: KluczDanaco
    keywords:
      - dnc_live_
    regex:
      klucz: 'dnc_live_[a-z0-9]{24}'
```
```bash
trufflehog filesystem . --config "$TMPDIR/th-konfig.yaml" --no-verification --no-update --no-color
# Detector Type: CustomRegex / Name: KluczDanaco / Raw result: dnc_live_…
```
`keywords` to szybki filtr wstępny (fragment musi zawierać słowo), `regex` — właściwe dopasowanie.

### Przepis 9. Wybrane detektory
```bash
trufflehog filesystem . --include-detectors=github --no-verification --no-update     # tylko GitHub
trufflehog filesystem "$TMPDIR/proba-th" --exclude-detectors=privatekey,github --no-verification --no-update
# zostają tylko SlackWebhook (2 trafienia)
```
Nazwy detektorów nie rozróżniają wielkości liter; numery i zakresy też są dozwolone.

### Przepis 10. Świadomy wyjątek w kodzie
```bash
curl -X POST -d "tekst" https://hooks.slack.com/services/… # trufflehog:ignore
```
Linia z komentarzem `trufflehog:ignore` jest pomijana (sprawdzone: 0 trafień), a `--no-ignore-tag`
przywraca ją do raportu (1 trafienie). Wyjątek tylko dla danych testowych/przykładów — prawdziwego
klucza nie „wycisza się”, tylko rotuje.

### Przepis 11. Hak `lefthook` przed pushem
```yaml
# lefthook.yml
pre-push:
  commands:
    trufflehog:
      run: trufflehog git file://. --since-commit origin/main --no-verification --no-update --fail --no-color
```
Przed commitem wygodniejszy jest szybki `gitleaks git --staged` (albo `--pre-commit`, skan `git diff`); trufflehog w
pre-push i w CI łapie to, co przeszło lokalnie.

### Przepis 12. Audyt katalogu przekazywanego klientowi
```bash
umask 077
trufflehog filesystem ./paczka-dla-klienta --no-verification --no-update --json 2>/dev/null \
  | jq -r '.DetectorName + "\t" + .SourceMetadata.Data.Filesystem.file' | sort | uniq -c
```
Na katalogu skilli serwera (38 MB) trwało to 1,2 s i dało 5 trafień w 4 typach — każde trzeba
obejrzeć: przykładowe klucze w dokumentacji to fałszywe alarmy, prawdziwe — do rotacji.

### Przepis 13. Sekrety w archiwach i w base64
Katalog próbny: `paczka.tgz` i `zip/a.zip` z plikiem zawierającym token oraz `zakodowany.txt` — ten
sam plik zakodowany `base64 -w0`.
```bash
trufflehog filesystem . --no-verification --no-update --no-color 2>/dev/null | grep -E 'Decoder Type|File:'
# Decoder Type: PLAIN   File: zip/a.zip
# Decoder Type: PLAIN   File: paczka.tgz
# Decoder Type: BASE64  File: zakodowany.txt
trufflehog filesystem . --no-verification --no-update --no-color --force-skip-archives 2>/dev/null | grep File:
# File: zakodowany.txt      ← archiwa pominięte
```
TruffleHog sam rozpakowuje `.tgz`/`.zip` i dekoduje base64 (pole `Decoder Type`), więc znajdzie klucz
w kopii zapasowej, eksporcie konfiguracji czy zakodowanym sekrecie Kubernetes. Limity:
`--archive-max-size`, `--archive-max-depth`, `--archive-timeout`, `--max-decode-depth`.

### Przepis 14. Formaty dla CI
```bash
trufflehog filesystem . --no-verification --no-update --github-actions 2>/dev/null
# ::warning file=zakodowany.txt,line=1,endLine=1::Found unverified Github result with BASE64 encoding 🐷🔑
trufflehog git file://. --no-verification --no-update --sarif 2>/dev/null > "$TMPDIR/th.sarif"
# SARIF 2.1.0, "driver": {"name": "trufflehog", …} — do przesłania do code scanning
```
Format `--github-actions` tworzy adnotacje przy liniach w widoku zmian; SARIF — raport dla narzędzi
przeglądu bezpieczeństwa (wyniki mają pola `ruleId`, `level`, `message` — np. „Found unverified result
for detector SlackWebhook.” — `locations`, `partialFingerprints`). Sprawdzone: ani SARIF, ani adnotacje
GitHub Actions nie zawierają samego sekretu (0 wystąpień `ghp_`), w przeciwieństwie do wyjścia
tekstowego i `--json` (pole `Raw`). Do systemów CI wysyłaj więc te dwa formaty.

### Przepis 15. Ograniczanie fałszywych alarmów entropią
```bash
for e in "" 3.0 4.5; do trufflehog filesystem /danaco/programy/katalog/skille --no-verification --no-update --json ${e:+--filter-entropy=$e} 2>/dev/null | wc -l; done
# 5, 4, 2 — im wyższy próg entropii Shannona, tym mniej trafień „mało losowych”
trufflehog filesystem /danaco/programy/katalog/skille --no-verification --no-update --json --results=unverified,filtered_unverified 2>/dev/null | wc -l
# 8 — łącznie z wynikami, które filtry domyślnie odrzuciły
```
Zalecany punkt startu to `3.0` (tak podaje pomoc). `filtered_unverified` pokazuje, co zostało
odrzucone — przydatne przy dostrajaniu, nie w bramce. `--log-level=-1` wyłącza dziennik na stderr.

## 6. Co zrobić po znalezieniu sekretu

1. **Unieważnij/rotuj** klucz u dostawcy (link `Rotation_guide`) — to jedyna skuteczna naprawa.
2. Zastąp sekret w kodzie odczytem ze zmiennej środowiskowej lub menedżera sekretów; plik `.env`
   dodaj do `.gitignore` (na serwerze `.sekrety` i pliki 600).
3. Oceń zasięg: kto miał dostęp do repozytorium, od którego commitu (`Commit`, `Timestamp`).
4. Czyszczenie historii (`git filter-repo`) tylko po rotacji i w porozumieniu z zespołem — zmienia
   identyfikatory commitów.
5. Dodaj hak (`gitleaks`/`trufflehog`) i krok CI, żeby się nie powtórzyło.

## 7. Integracja z innymi programami serwera

- **`gitleaks`** — szybki hak przed commitem; trufflehog — audyt i CI.
- **`lefthook`**, **`pre-commit`** — uruchamianie w hakach (przepis 11).
- **`jq`** — obróbka JSON bez wypisywania wartości (przepis 5).
- **`semgrep`**, **`trivy`** — szersze skanowanie bezpieczeństwa; **`checkov`** — sekrety w
  konfiguracji infrastruktury (osobne reguły).
- **`bramka`** — testy; sekretów nie sprawdza.

## 8. Wydajność

- Repozytorium próbne: 0,96 s (większość to start i klonowanie); katalog 38 MB: 1,2 s i 3,6 s CPU
  (skanowanie równoległe, `--concurrency` domyślnie wg liczby rdzeni — 32).
- Duże repozytoria: `--exclude-globs` dla wendorów i plików generowanych, `--force-skip-binaries`,
  `--archive-max-size`; w CI na gałęziach `--since-commit` względem gałęzi głównej.
- Weryfikacja (bez `--no-verification`) dodaje zapytania sieciowe — wolniej i z ryzykiem opisanym w sekcji 1.

## 9. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Sekret „usunięty”, a trufflehog go znajduje | jest w historii git | rotacja klucza; ewentualnie czyszczenie historii |
| Trafienia w `.git/objects/…` | `filesystem` na katalogu repozytorium | `git file://.` albo `-x` z `^\.git/` |
| `--results=verified` zawsze puste | razem z `--no-verification` | zostaw domyślne wyniki |
| Kod 0 mimo znalezisk | brak `--fail` | `--fail` (kod 183) |
| `--since-commit` nic nie znajduje | REV jest pomijany, liczą się commity po nim | podaj wcześniejszy REV lub pełny skan |
| Kolory i logi w wyniku | domyślne wyjście | `--no-color`, `2>/dev/null` albo `--log-level=-1`, `--json` |
| Klony w `$TMPDIR` zajmują miejsce | `--clone-path` z `--no-cleanup` | usuń katalog, nie używaj `--no-cleanup` |
| `error running scan … unsupported Git URI: .` (a kod 0!) | ścieżka bez schematu | `trufflehog git file://.` |
| Literówka w ścieżce: `finished scanning {"chunks": 0, "bytes": 0 …}` i kod 0 | nieistniejący katalog skanuje się „pomyślnie” | zawsze `--fail-on-scan-errors` w bramce (wtedy kod 1); sprawdzaj `chunks` > 0 |
| Hook sesji blokuje polecenie | wypisywanie wartości sekretów | pracuj na polach typu/pliku (przepis 5) |
| Zbyt wiele fałszywych alarmów | ogólne dopasowania | `--filter-entropy=3.0`, `--exclude-detectors`, `trufflehog:ignore` dla przykładów |

## 10. Checklista

- [ ] Zawsze `--no-verification --no-update` (weryfikacja tylko świadomie).
- [ ] Audyt repozytorium: `trufflehog git file://.` na pełnej historii, bez `--since-commit`.
- [ ] Katalogi bez gita i paczki dla klienta: `filesystem` z wykluczeniem `.git`.
- [ ] Raporty w `$TMPDIR` z `umask 077`, bez wypisywania `Raw`; usunięte po obsłudze.
- [ ] Każdy prawdziwy sekret: rotacja, potem kod, potem historia.
- [ ] Hak (`gitleaks` przed commitem, `trufflehog` przed pushem) i krok CI z `--fail`.
- [ ] Własne formaty kluczy firmy w `--config`.
- [ ] W bramce `--fail --fail-on-scan-errors` i kontrola, że skan objął dane (`chunks` > 0 w dzienniku) —
      zła ścieżka lub zły URI kończą się inaczej kodem 0.
- [ ] Do systemów CI wysyłam SARIF lub adnotacje GitHub Actions (bez surowych sekretów), nie `--json`.

## 11. Ścieżka nauki

1. **Start:** przepis 1 na repozytorium próbnym — zrozum pola wyniku i znaczenie historii.
2. **Źródła:** przepisy 2 i 7 — `filesystem`, `stdin`, różnica wobec `git`.
3. **Szum:** przepisy 3, 9, 10 — wykluczenia, detektory, wyjątki.
4. **Automatyzacja:** przepisy 4, 5, 6, 11 — kod 183, JSON, zakresy commitów, hak.
5. **Firma:** przepis 8 — własne detektory; przepis 12 — audyt paczki dla klienta.
6. **Zaawansowane:** świadoma weryfikacja pojedynczego wyniku, `analyze` do oceny uprawnień klucza,
   źródła zdalne (`github`, `s3`, `docker`) — wszystkie wymagają sieci i zgody na kontakt z usługą.

## 12. Licencja

TruffleHog — licencja **AGPL-3.0** (plik `LICENSE` obok binarki). Używanie narzędzia do skanowania
nie nakłada obowiązków na skanowany kod; AGPL dotyczy modyfikowania i udostępniania samego trufflehoga
(także jako usługi sieciowej).
