---
name: hadolint
description: >-
  Hadolint 2.15.1 — linter plików Dockerfile: błędy i dobre praktyki (reguły DL), a w instrukcjach
  RUN także reguły ShellCheck (SC); wynik w tty, json, sarif, junit, checkstyle, codeclimate, gnu.
  Użyj przed zbudowaniem obrazu i w CI — przy przeglądzie Dockerfile, pinowaniu wersji
  apt/pip, ADD zamiast COPY, USER root, CMD bez JSON, niedozwolonym rejestrze w FROM czy brakujących
  etykietach. Wyzwalacze — hadolint, DL3008, DL3007, .hadolint.yaml, hadolint ignore. Na serwerze nie
  ma dockera; szerszy audyt konfiguracji — checkov, trivy config.
---

# hadolint — linter plików Dockerfile

## 1. Do czego służy i kiedy sięgać

Hadolint parsuje Dockerfile do drzewa składni i sprawdza każdą instrukcję regułami **DL** (ponad
60 reguł dobrych praktyk Dockera), a polecenia powłoki w `RUN` — wbudowanym ShellCheckiem (reguły
**SC**). Działa bez dockera, bez sieci, w setnych częściach sekundy: na próbnym, celowo złym
Dockerfile znalazł 15 problemów w 0,024 s.

Typowe znaleziska (sprawdzone na serwerze):
- `DL3007` `FROM node:latest` — obraz bez przypiętej wersji;
- `DL3008`/`DL3013` — `apt-get install`/`pip install` bez wersji; `DL3015` — bez
  `--no-install-recommends`; `DL3009` — nieusunięte `/var/lib/apt/lists`; `DL3042` — pip bez
  `--no-cache-dir`;
- `DL3020` — `ADD` zamiast `COPY`; `DL3000` — względny `WORKDIR`; `DL3003` — `cd` w `RUN`;
- `DL3002` — ostatni `USER` to root; `DL3004` — `sudo`; `DL3011` — port spoza 0–65535;
- `DL3025` — `CMD` bez notacji JSON; `DL4000` — przestarzałe `MAINTAINER`; `DL4006` — potok w `RUN`
  bez `SHELL ["/bin/bash", "-o", "pipefail", "-c"]`;
- `DL3022` — `COPY --from` do nieistniejącego etapu; `DL3027` — `apt` zamiast `apt-get`;
  `DL3059` — kilka `RUN` pod rząd; `DL3066` — nienumeryczny użytkownik;
- `SC2086` — niecytowana zmienna w `RUN`.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Porównanie na tym samym złym Dockerfile | Kiedy wybrać |
|---|---|---|
| `hadolint` | 15 zgłoszeń, 0,02 s, reguły DL + SC, poziomy error/warning/info/style | codzienna kontrola Dockerfile, hak przed commitem |
| `trivy config` (`/danaco/programy/bin/trivy`) | 9 błędów konfiguracji (DS-0001…), z wagami LOW–CRITICAL, 0,7 s | gdy i tak skanujesz repozytorium trivy; obraz gotowy — `trivy image` |
| `checkov` | 6 nieudanych kontroli CKV_DOCKER_* (m.in. brak `HEALTHCHECK`), 73 zaliczone, 1,8 s | audyt infrastruktury jako kodu (Terraform, Kubernetes, Actions) w jednym przebiegu |
| `shellcheck` | pełny ShellCheck dla skryptów `.sh` | skrypty kopiowane do obrazu (hadolint sprawdza tylko treść `RUN`) |

Hadolint nie buduje obrazu i nie widzi podatności pakietów — to domena `trivy image` (na obrazie
zbudowanym gdzie indziej, bo na serwerze nie ma `docker`, `podman` ani `buildah`).

### Współpraca z `bramka`

`bramka` (v2) sprawdza testy i lintery kodu (go vet, ruff, mypy, oxlint/biome, tsc, cargo) — Dockerfile
w ogóle nie bierze pod uwagę, a `.bramka.toml` nie przyjmuje własnych poleceń. Hadolint uruchamiaj
obok: w haku `lefthook`/`pre-commit` (przepis 10) i w CI; `bramka` pozostaje bramką testów.

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `hadolint` → `/danaco/programy/bin/hadolint` → `/danaco/programy/kod/narzedzia/hadolint/hadolint` |
| Wersja | `Haskell Dockerfile Linter 2.15.1` |
| Źródło | plik `ZRODLO`: `hadolint-linux-x86_64` z wydania v2.15.1 na GitHubie (pojedyncza statyczna binarka) |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "hadolint"` |
| Konfiguracja | brak globalnej; szukana w katalogu bieżącym (`.hadolint.yaml`) — `-V` pokazuje, którą użyto |

## 3. Pliki tymczasowe i cache

Hadolint nie ma cache i niczego nie zapisuje poza plikiem wskazanym przez `-o`. Raporty (`json`,
`sarif`, `junit`) zapisuj do `$TMPDIR` = `/danaco/cache/konta/$USER/tmp` albo do katalogu raportów
CI — nie do repozytorium i nie do `~`. Próbne Dockerfile twórz w `$TMPDIR`.

## 4. Pełny przegląd opcji

| Opcja | Znaczenie |
|---|---|
| `hadolint PLIK…` | jeden lub wiele plików; `-` = stdin (w raporcie plik nazywa się `-`) |
| `-f, --format` | `tty` (domyślny), `json`, `checkstyle`, `codeclimate`, `gitlab_codeclimate`, `gnu`, `codacy`, `sonarqube`, `sarif`, `junit` |
| `-o, --output PLIK` | zapis raportu do pliku |
| `--no-color` | bez kolorów — **potrzebne także w potoku**: hadolint koloruje wyjście nawet, gdy stdout nie jest terminalem (sprawdzone) |
| `-t, --failure-threshold` | od jakiego poziomu kod wyjścia ≠ 0: `error`, `warning`, `info` (domyślnie), `style`, `ignore`, `none`; **nie** filtruje wyświetlania |
| `--no-fail` | zawsze kod 0 |
| `--ignore KOD` | pomija regułę (powtarzalne); gdy podane, lista `ignored` z pliku konfiguracyjnego jest pomijana |
| `--error/--warning/--info/--style KOD` | zmiana poziomu reguły |
| `--trusted-registry REJESTR` | dozwolony rejestr w `FROM` (reguła DL3026) |
| `--require-label etykieta:format` | wymagana etykieta (`text`, `url`, `semver`, `hash`, `rfc3339`, `spdx`, `email`) |
| `--strict-labels` | zabrania etykiet spoza schematu |
| `--disable-ignore-pragma` | ignoruje komentarze `# hadolint ignore=…` |
| `-c, --config PLIK` | jawna ścieżka konfiguracji |
| `--file-path-in-report ŚCIEŻKA` | ścieżka pliku w raportach checkstyle/codeclimate/sonarqube/junit |
| `-V, --verbose` | na stderr: użyta konfiguracja i jej wartości |

Zmienne środowiskowe (sprawdzone): `HADOLINT_IGNORE=DL3004` działa jak `--ignore`;
`HADOLINT_FAILURE_THRESHOLD=error` jak `-t error`.

**Kod wyjścia:** 1, gdy jest zgłoszenie na poziomie ≥ progu (domyślnie info — czyli praktycznie każde);
0 przy czystym pliku lub `--no-fail`.

## 5. Konfiguracja `.hadolint.yaml`

```yaml
failure-threshold: warning        # kod ≠ 0 dopiero od ostrzeżeń
ignored:
  - DL3059                        # kilka RUN pod rząd — akceptujemy
override:
  error:
    - DL3008                      # niepinowane apt — u nas błąd
  info:
    - DL3027                      # apt zamiast apt-get — tylko informacja
trustedRegistries:
  - docker.io
  - registry.danaco.pl
label-schema:
  maintainer: email
  wersja: semver
strict-labels: false
```
Sprawdzone efekty: DL3008 zmienił poziom na `error`, DL3027 na `info`, DL3059 zniknął, pojawiły się
`DL3049 Label 'wersja' is missing` dla każdego etapu `FROM`; obraz z `ghcr.io/…` dostał
`DL3026 error: Use only an allowed registry in the FROM image`, a `LABEL wersja="1.2"` —
`DL3056 Label 'wersja' does not conform to semantic versioning`. Plik jest brany z katalogu
bieżącego; bez niego `-V` wypisuje „No configuration was specified. Using default configuration”.

Wyciszenie w Dockerfile — komentarz bezpośrednio nad instrukcją:
```dockerfile
# hadolint ignore=DL3008,DL3015
RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*
```
Globalnie dla pliku: `# hadolint global ignore=DL3059` (na początku pliku).

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

Przygotowanie: `. /danaco/programy/katalog/sciezki.sh; mkdir -p "$TMPDIR/hl" && cd "$TMPDIR/hl"`.

### Przepis 1. Przegląd Dockerfile z typowymi błędami
```dockerfile
FROM node:latest
MAINTAINER jan@danaco.pl
WORKDIR app
RUN apt-get update && apt-get install -y curl git
RUN cd /app && npm install
ADD . /app
COPY package.json /app/
RUN pip install requests
RUN curl -s https://example.com/instaluj.sh | bash
EXPOSE 80000
USER root
CMD npm start
```
```bash
hadolint --no-color Dockerfile
```
Wynik: 15 zgłoszeń — DL3007, DL4000, DL3000, DL3008, DL3015, DL3009, DL3003, DL3020, DL3013, DL3042,
DL4006, DL3011, DL3066, DL3002, DL3025; kod wyjścia 1; czas 0,024 s.

### Przepis 2. Wzorcowy Dockerfile wieloetapowy bez zgłoszeń
```dockerfile
# syntax=docker/dockerfile:1
FROM python:3.13-slim AS budowa
WORKDIR /src
COPY requirements.txt .
# hadolint ignore=DL3008
RUN apt-get update \
 && apt-get install -y --no-install-recommends gcc \
 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir -r requirements.txt
COPY . .

FROM python:3.13-slim
WORKDIR /app
COPY --from=budowa /src /app
RUN useradd -r -u 10001 aplikacja
USER 10001
EXPOSE 8000
CMD ["python", "-m", "serwer"]
```
`hadolint Dockerfile.dobry` → brak wyjścia, kod 0. Zasady: przypięty obraz, absolutny `WORKDIR`,
`--no-install-recommends` i sprzątanie list apt w tym samym `RUN`, `pip --no-cache-dir`, `COPY`
zamiast `ADD`, nazwany etap w `COPY --from`, numeryczny użytkownik nie-root, `CMD` w JSON.

### Przepis 3. Reguły powłoki w `RUN`
```dockerfile
FROM debian:12
RUN for f in $(ls *.txt); do echo $f; done
RUN cp $PLIK /tmp && export A=1
COPY --from=nieistnieje /x /y
RUN apt install -y curl
RUN sudo echo x
```
Wynik: `SC2086 info` (dwukrotnie), `DL3022 warning`, `DL3027 warning`, `DL3004 error`, `DL3059 info`.
Uwaga: wbudowany ShellCheck nie zgłosił tu `SC2045` (pętla po `ls`), który zgłosiłby samodzielny
`shellcheck` — dla złożonych skryptów trzymaj logikę w pliku `.sh` sprawdzanym `shellcheck`.

### Przepis 4. Próg porażki w CI
```bash
hadolint --no-color -t error Dockerfile.sc; echo $?      # wypisuje wszystko, kod 1 tylko przez DL3004 (error)
hadolint --no-color -t error Dockerfile.dobry; echo $?   # 0
hadolint --no-fail Dockerfile.sc; echo $?                # 0 — tryb tylko raportujący
```
`-t` zmienia wyłącznie kod wyjścia; żeby ukryć niższe poziomy w raporcie, filtruj JSON (przepis 6).

### Przepis 5. Pomijanie reguł na chwilę
```bash
hadolint --no-color --ignore DL3004 --ignore SC2086 Dockerfile.sc
HADOLINT_IGNORE=DL3004 hadolint --no-color Dockerfile.sc
```
Trwałe wyjątki zapisuj w `.hadolint.yaml` albo komentarzem `# hadolint ignore=` z uzasadnieniem w
sąsiedniej linii — nie w skryptach CI.

### Przepis 6. JSON i zestawienie
```bash
hadolint -f json Dockerfile > "$TMPDIR/hl.json"
jq -r '.[] | "\(.line)\t\(.level)\t\(.code)\t\(.message)"' "$TMPDIR/hl.json"
jq -r 'map(select(.level=="error")) | length' "$TMPDIR/hl.json"      # liczba błędów
```
Pola obiektu: `code`, `column`, `file`, `level`, `line`, `message`.

### Przepis 7. Raporty dla systemów CI i przeglądu kodu
```bash
hadolint -f sarif Dockerfile > "$TMPDIR/hadolint.sarif"          # GitHub code scanning
hadolint -f junit Dockerfile > "$TMPDIR/hadolint-junit.xml"      # każde zgłoszenie jako <failure>
hadolint -f gnu Dockerfile                                        # hadolint:Dockerfile:2: DL4000 error: …
hadolint -f checkstyle --file-path-in-report docker/Dockerfile Dockerfile
hadolint -f gitlab_codeclimate Dockerfile > "$TMPDIR/gl-codequality.json"
hadolint -f sonarqube Dockerfile > "$TMPDIR/sonar.json"
```
Sprawdzone struktury: `gitlab_codeclimate` — tablica obiektów z `check_name` (np. `DL3006`),
`categories: ["Bug Risk"]`, `severity: "major"` (ostrzeżenie), `fingerprint` (SHA-1, stabilny między
przebiegami — GitLab po nim rozpoznaje „nowe” i „naprawione” problemy), `location.lines.begin/end`,
`location.path`; `sonarqube` — `{"issues":[{"engineId":"Hadolint","ruleId":"DL3006","severity":"MAJOR",
"type":"CODE_SMELL","primaryLocation":{…}}]}`; `codacy` — po jednym obiekcie JSON na wiersz
(`filename`, `line`, `message`, `patternId`).

Pułapka: `-o PLIK` bez `-f` zapisuje format `tty` **z kodami kolorów** (sprawdzone:
`[1m[93mwarning[0m` w pliku). Do pliku zawsze podawaj `-f` albo `--no-color`.

### Przepis 8. Wiele plików i stdin
```bash
hadolint --no-color Dockerfile.ign Dockerfile.sc        # raport z obu plików
find . -name 'Dockerfile*' -not -path './node_modules/*' -print0 | xargs -0 hadolint --no-color
cat Dockerfile | hadolint --no-color -                  # plik w raporcie: "-:2 SC2086 …"
```

### Przepis 9. Polityka rejestrów i etykiet
```bash
hadolint --no-color --trusted-registry docker.io --trusted-registry registry.danaco.pl Dockerfile.rej
# Dockerfile.rej:1 DL3026 error: Use only an allowed registry in the FROM image
hadolint --no-color --require-label wersja:semver Dockerfile.ign
# Dockerfile.ign:1 DL3049 info: Label `wersja` is missing.
```

### Przepis 10. Hak przed commitem (`lefthook`)
```yaml
# lefthook.yml
pre-commit:
  commands:
    hadolint:
      glob: "{Dockerfile,Dockerfile.*,*.Dockerfile}"
      run: hadolint --no-color {staged_files}
```
Sprawdzone (`lefthook run pre-commit` w repozytorium próbnym): hak uruchomił się dla dodanego
`Dockerfile.sc`, zakończył kodem 1 i podsumowaniem `🥊 hadolint (0.01 seconds)`. `{staged_files}`
przekazuje tylko pliki z indeksu pasujące do `glob`.

### Przepis 11. Sprawdzenie, która konfiguracja działa
```bash
hadolint --no-color -V Dockerfile 2>&1 | head -3
# "Configuration file used: /…/.hadolint.yaml"  albo  "No configuration was specified. Using default configuration"
```

### Przepis 12. Porównanie z trivy i checkov na tym samym pliku
```bash
trivy config --quiet .                                        # Failures: 9 (… HIGH: 4, CRITICAL: 1)
checkov -f Dockerfile --framework dockerfile --compact --quiet  # Passed checks: 73, Failed checks: 6
```
Trivy dał wagi (np. `DS-0008 (CRITICAL)` dla portu 80000), checkov dodał brak `HEALTHCHECK`
(`CKV_DOCKER_2`), którego hadolint nie wymaga. Zestaw CI dla obrazów: hadolint (styl i praktyki),
checkov lub trivy config (polityki), trivy image (podatności obrazu).

### Przepis 13. Obrazy Alpine i Node — reguły menedżerów pakietów
```dockerfile
FROM --platform=linux/amd64 alpine:3.20 AS baza
RUN apk add curl
RUN apk add --no-cache wget=1.24.5-r0
RUN wget https://example.com/plik.tgz && curl -o b https://example.com/b
FROM node:22-alpine AS baza
COPY package.json ./
RUN npm install -g pnpm
RUN yarn install
RUN vim /etc/hosts
HEALTHCHECK CMD curl -f http://localhost/ || exit 1
ENTRYPOINT node serwer.js
```
Wynik (sprawdzony, 15 zgłoszeń):
- `DL3029` — `--platform` w `FROM` (platformę wybiera się przy budowaniu);
- `DL3018` + `DL3019` — `apk add` bez wersji i bez `--no-cache` (linia z `wget=1.24.5-r0 --no-cache` jest czysta);
- `DL4001` — w jednym obrazie i `wget`, i `curl`; `DL3047` — `wget` bez wyciszonego paska postępu;
- `DL3024 error` — dwa etapy o tej samej nazwie `baza`;
- `DL3045` — `COPY` do ścieżki względnej bez `WORKDIR`;
- `DL3016` — `npm install -g` bez wersji; `DL3060` — `yarn install` bez `yarn cache clean`;
- `DL3001` — polecenia bez sensu w kontenerze (`vim`, `ssh`, `service`…);
- `DL3025` — **także** `HEALTHCHECK CMD` w formie powłoki, nie tylko `CMD`/`ENTRYPOINT`.

Wniosek praktyczny: w jednym pliku ustal jeden sposób pobierania (curl albo wget), menedżery
pakietów zawsze z wersją i czyszczeniem cache, a każdą instrukcję uruchamiającą proces w notacji JSON.

### Przepis 14. Dockerfile z argumentami budowania
```dockerfile
ARG WERSJA_PY=3.13
FROM python:${WERSJA_PY}-slim
```
Sprawdzone: taki plik przechodzi bez zgłoszeń — i to samo dzieje się przy `ARG W` **bez** wartości
domyślnej i `FROM python:${W}` (kod 0), mimo że budowa bez `--build-arg W=…` dałaby obraz `python:`
z pustym tagiem. Hadolint nie zna wartości `ARG`, ocenia tylko tekst. Zasada: każde `ARG` użyte w
`FROM` ma przypiętą wartość domyślną; dla porównania `FROM python` bez tagu daje `DL3006 warning:
Always tag the version of an image explicitly`.

### Przepis 15. Reguły domyślnie wyłączone — np. wymóg `HEALTHCHECK`
```bash
hadolint --no-color --warning DL3057 Dockerfile.bez
# Dockerfile.bez:1 DL3057 warning: `HEALTHCHECK` instruction missing.
```
Część reguł (jak DL3057) ma domyślnie poziom `ignore`; nadanie poziomu przez `--warning`/`--error`
albo w sekcji `override` konfiguracji włącza je. Tak można zbliżyć wynik hadolinta do polityki
checkov (`CKV_DOCKER_2` wymaga `HEALTHCHECK`), nie uruchamiając drugiego narzędzia w haku.

## 7. Najważniejsze reguły — jak naprawić

| Kod | Problem | Naprawa |
|---|---|---|
| DL3006/DL3007 | brak tagu / `latest` | `FROM python:3.13-slim` (lub z digestem `@sha256:`) |
| DL3008 | apt bez wersji | `pakiet=wersja` albo świadome `# hadolint ignore=DL3008` |
| DL3009 + DL3015 | cache apt, zbędne zależności | `--no-install-recommends … && rm -rf /var/lib/apt/lists/*` w jednym `RUN` |
| DL3013 + DL3042 | pip bez wersji i z cache | `pip install --no-cache-dir -r requirements.txt` |
| DL3020 | `ADD` dla plików | `COPY` (ADD tylko do rozpakowania archiwów/URL) |
| DL3000, DL3003 | względny `WORKDIR`, `cd` w `RUN` | `WORKDIR /app` |
| DL3002, DL3004 | root, `sudo` | `USER 10001`; zadania roota przed przełączeniem użytkownika |
| DL3025 | `CMD npm start` | `CMD ["npm", "start"]` (sygnały trafiają do procesu) |
| DL4006 | potok bez pipefail | `SHELL ["/bin/bash", "-o", "pipefail", "-c"]` przed `RUN … \| …` |
| DL3022 | `COPY --from` bez etapu | nazwij etap `FROM … AS budowa` |
| DL3059 | wiele `RUN` | łącz powiązane kroki (mniej warstw) |
| DL4000 | `MAINTAINER` | `LABEL maintainer="…"` |

## 8. Integracja z innymi programami serwera

- **`lefthook`** (2.1.14) i **`pre-commit`** — haki (przepis 10).
- **`shellcheck`** — skrypty `.sh` kopiowane do obrazu.
- **`trivy`**, **`checkov`** — polityki i podatności (przepis 12).
- **`yamllint`** — pliki `docker-compose.yml`, konfiguracje CI obok Dockerfile.
- **`jq`** — obróbka raportu JSON (przepis 6).
- **`bramka`** — osobna bramka testów kodu; hadolint jej nie zastępuje ani ona hadolinta.

## 9. Wydajność

Pojedyncza statyczna binarka, bez sieci i cache: 0,02 s na plik. Nawet setki Dockerfile w
monorepozytorium to ułamki sekund — nie ma potrzeby ograniczać się do zmienionych plików, chyba że
dla czytelności wyniku w haku.

## 10. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Sekwencje `[1m[93m` w logu CI lub pliku `-o` | kolory także w potoku i w pliku | `--no-color` albo `-f json`/`-f gnu` |
| Kod 1 mimo samych „info” | domyślny próg `info` | `-t warning` lub `failure-threshold` w konfiguracji |
| `-t error` a raport pełen ostrzeżeń | próg nie filtruje wyświetlania | filtruj JSON `jq` |
| `ignored` z pliku przestało działać | podano `--ignore` w wierszu poleceń | przenieś wszystko do jednego miejsca |
| Konfiguracja „nie działa” | uruchomienie z innego katalogu | `-c ścieżka` lub sprawdź `-V` |
| `# hadolint ignore=` nie działa | komentarz nie bezpośrednio nad instrukcją lub `--disable-ignore-pragma` | przenieś komentarz |
| DL3049 dla każdego `FROM` | schemat etykiet obowiązuje każdy etap | etykiety w obrazie końcowym, dla etapów budowania `ignore` |
| `-t none` a kod wyjścia nadal 1 (sprawdzone przy DL3004 error) | próg `none` nie wyłącza porażki | do trybu raportującego tylko `--no-fail` |
| `Dockerfile.zly:2:4 missing whitespace`, kod 1 | błąd składni (np. `RUNN`) — reguły nie są sprawdzane | popraw składnię, uruchom ponownie |
| `withBinaryFile: does not exist … HasCallStack backtrace` | zła ścieżka pliku | sprawdź nazwę; przy `find` używaj `-print0 \| xargs -0` |
| Brak błędu w skrypcie wywołanym z `RUN` | hadolint nie czyta plików `.sh` | `shellcheck skrypt.sh` |
| Chcesz zbudować obraz i sprawdzić | na serwerze brak dockera | budowa w CI; tu tylko analiza statyczna |

## 11. Checklista

- [ ] `hadolint --no-color` na każdym Dockerfile w repozytorium (także `*.Dockerfile`).
- [ ] Obrazy przypięte, `WORKDIR` absolutny, `COPY` zamiast `ADD`, użytkownik nie-root, `CMD` w JSON.
- [ ] apt/pip: wersje lub świadome wyjątki, sprzątanie cache w tym samym `RUN`.
- [ ] `.hadolint.yaml` z progiem, wyjątkami, zaufanymi rejestrami i schematem etykiet.
- [ ] Każde `# hadolint ignore=` ma uzasadnienie.
- [ ] Hak `lefthook`/`pre-commit` i krok CI; raporty w `$TMPDIR`/katalogu CI.
- [ ] Skrypty `.sh` — `shellcheck`; polityki — `checkov`/`trivy config`.

## 12. Ścieżka nauki

1. **Start:** przepis 1 — przeczytaj każdą regułę na złym pliku i napraw ją do stanu z przepisu 2.
2. **Powłoka w RUN:** przepis 3 — gdzie kończy się hadolint, a zaczyna `shellcheck`.
3. **Sterowanie:** przepisy 4, 5, 11 i sekcja 5 — progi, wyjątki, konfiguracja projektu.
4. **Automatyzacja:** przepisy 6–8 i 10 — JSON, SARIF, JUnit, wiele plików, hak.
5. **Polityka firmy:** przepis 9 — rejestry i etykiety.
6. **Zaawansowane:** przepis 12 — łączenie z trivy i checkov w jeden proces kontroli obrazów.

## 13. Licencja

Hadolint — licencja **GPL-3.0**. Użycie narzędzia do sprawdzania plików (także komercyjnych) nie
nakłada obowiązków na sprawdzany kod; ograniczenia GPL dotyczą redystrybucji samego hadolinta.
