---
name: checkov
description: >-
  checkov 3.3.20 — skaner błędów konfiguracji infrastruktury jako kodu (IaC) — prawie 8 tys.
  kontroli, z czego najwięcej dla Terraform (4 641), CloudFormation, Kubernetes (932), ARM/Bicep,
  Ansible, Helm, Kustomize, Dockerfile, GitHub Actions, GitLab CI, OpenAPI. Pokazuje nieudane kontrole
  z plikiem, liniami i przewodnikiem; wyjątki komentarzem checkov:skip z uzasadnieniem, baza wyjątków
  (--baseline), konfiguracja .checkov.yaml, wynik CLI, JSON, SARIF, JUnit. Użyj przy audycie
  bezpieczeństwa Terraform i manifestów Kubernetes, w bramce CI i przed wdrożeniem. Podatności pakietów
  i obrazów — trivy; styl Dockerfile — hadolint; sekrety — trufflehog.
---

# checkov — bezpieczeństwo konfiguracji infrastruktury (IaC)

## 1. Do czego służy i kiedy sięgać

checkov parsuje pliki infrastruktury (Terraform, manifesty Kubernetes, szablony chmury, pliki CI,
Dockerfile) i sprawdza je zestawem polityk bezpieczeństwa i dobrych praktyk. Każda nieudana kontrola
ma identyfikator (`CKV_AWS_24`, `CKV_K8S_20`, `CKV_GHA_2`), opis, zasób, zakres linii i odnośnik do
przewodnika naprawy.

Wynik na próbnym repozytorium (Terraform z kubełkiem S3, grupą bezpieczeństwa i bazą RDS; Deployment
Kubernetes z `privileged: true`; workflow GitHub Actions na `pull_request_target`), 2,4 s:
```
terraform scan results:      Passed checks: 13, Failed checks: 25
kubernetes scan results:     Passed checks: 69, Failed checks: 20
github_actions scan results: Passed checks: 13, Failed checks: 2
```
Przykłady znalezisk: `CKV_AWS_24` SSH (port 22) otwarty dla `0.0.0.0/0`; `CKV_AWS_17` baza RDS publicznie
dostępna; `CKV_AWS_16` brak szyfrowania bazy; `CKV_AWS_53–56` wyłączona blokada publicznego dostępu do
S3; `CKV_K8S_20` `allowPrivilegeEscalation`; `CKV_K8S_22` system plików nie tylko do odczytu;
`CKV_K8S_43` obraz bez skrótu (digest); `CKV_K8S_12` brak żądań pamięci; `CKV_GHA_2` wstrzyknięcie
powłoki przez `${{ github.event.pull_request.title }}` w `run:`.

Kiedy sięgać: przegląd bezpieczeństwa Terraform i Kubernetes, audyt repozytorium infrastruktury
klienta, bramka CI dla zmian IaC, przed wdrożeniem nowej usługi.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Porównanie | Kiedy wybrać |
|---|---|---|
| `checkov` | polityki bezpieczeństwa dla wielu formatów IaC naraz, wyjątki z uzasadnieniem, baza wyjątków | audyt i bramka IaC |
| `trivy` (`trivy config`, `trivy image`, `trivy fs`) | błędy konfiguracji (DS-…, AVD-…) **plus** podatności pakietów i obrazów; na tym samym złym Dockerfile 9 błędów z wagami LOW–CRITICAL | skanowanie obrazów i zależności, jedno narzędzie do wszystkiego |
| `hadolint` | styl i praktyki Dockerfile (15 uwag na złym pliku), bardzo szybki | codzienny linter Dockerfile |
| `yamllint`, `actionlint` | składnia YAML / semantyka workflow | poprawność plików, nie polityki bezpieczeństwa |
| `trufflehog`, `gitleaks` | sekrety w kodzie i historii | hasła i klucze (checkov nie zgłosił hasła `Haslo123!` w zasobie RDS — przepis 12) |
| `semgrep` | reguły dla kodu aplikacji | bezpieczeństwo kodu |

### Współpraca z `bramka`

`bramka` sprawdza kod aplikacji (testy, lintery) — plików infrastruktury nie ocenia, a `.bramka.toml`
nie przyjmuje własnych poleceń. checkov uruchamiaj obok: w CI dla zmian w `infra/`, `k8s/`,
`.github/`, w haku `pre-push` albo przed wdrożeniem. Wzorzec: `bramka` (kod) + `checkov` (infrastruktura)
+ `trivy image` (obraz).

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `checkov` → nakładka `/danaco/programy/bin/checkov` (`exec /danaco/programy/kod/narzedzia/checkov/srodowisko/bin/checkov "$@"`) |
| Wersja | `3.3.20` |
| Liczba kontroli | `checkov -l` — 7 981 wierszy; według IaC: Terraform 4 641, CloudFormation 1 685, Kubernetes 932, ARM 210, Bicep 205, Ansible 154, Dockerfile 38, konfiguracja GitHub 26, OpenAPI 21, sekrety 18, GitHub Actions 12, CircleCI 9, Azure Pipelines 9, GitLab CI 4, Serverless 3 |
| Rejestr | `/danaco/programy/katalog/rejestr/bezpieczenstwo.json`, wpis `"polecenie": "checkov"`, wywołanie `checkov -d infra/ --quiet` |
| Cache | `$XDG_CACHE_HOME/checkov` = `/danaco/cache/konta/$USER/xdg/checkov` (m.in. `update_checker_cache.json` — sprawdzanie nowych wersji) |

## 3. Pliki tymczasowe, cache, sieć

- Raporty (`--output-file-path`) zapisuj do `$TMPDIR` = `/danaco/cache/konta/$USER/tmp` lub katalogu
  CI; `-o sarif --output-file-path KATALOG` tworzy w nim `results_sarif.sarif`.
- `--create-baseline` zapisuje `.checkov.baseline` **w skanowanym katalogu** (sprawdzone: `infra/.checkov.baseline`,
  1,7 KB) — to plik repozytorium (świadome wyjątki), nie plik tymczasowy.
- Moduły zewnętrzne Terraform (`--download-external-modules true`) trafiają do `.external_modules`
  w katalogu projektu — dodaj do `.gitignore` albo ustaw `--external-modules-download-path "$TMPDIR/…"`.
- Bez klucza Prisma Cloud (`--bc-api-key`) checkov działa w pełni lokalnie; opcje `--support`,
  wysyłanie wyników i polityki z platformy wymagają konta — nie używaj ich z danymi klientów.

## 4. Pełny przegląd opcji (najważniejsze)

| Opcja | Znaczenie |
|---|---|
| `-d, --directory KATALOG` | skan katalogu (rekurencyjnie, wszystkie rozpoznane formaty) |
| `-f, --file PLIKI` | skan wskazanych plików |
| `--framework LISTA`, `--skip-framework LISTA` | np. `terraform`, `kubernetes`, `helm`, `kustomize`, `dockerfile`, `github_actions`, `gitlab_ci`, `ansible`, `cloudformation`, `arm`, `bicep`, `openapi`, `secrets`, `sca_package`, `sca_image`, `sast_*` |
| `-c, --check LISTA`, `--skip-check LISTA` | wybrane kontrole (identyfikatory, wzorce `CKV_AWS*`) |
| `-l, --list` | lista kontroli (Id, Type, Entity, Policy, IaC, link) |
| `--compact`, `--quiet` | bez bloków kodu / tylko nieudane |
| `-o, --output FORMAT` | `cli`, `json`, `sarif`, `junitxml`, `csv`, `cyclonedx`, `cyclonedx_json`, `github_failed_only`, `gitlab_sast`, `spdx` |
| `--output-file-path ŚCIEŻKI` | pliki wyników (przy kilku `-o` lista po przecinku, `console` = ekran) |
| `-s, --soft-fail`, `--soft-fail-on`, `--hard-fail-on` | kod 0 mimo porażek / które kontrole (lub poziomy) nie blokują / blokują |
| `--skip-path WZORZEC` | pomija ścieżki (wyrażenie regularne) |
| `--create-baseline`, `--baseline PLIK`, `--output-baseline-as-skipped` | zapis i użycie bazy istniejących znalezisk |
| `--config-file PLIK`, `--create-config PLIK`, `--show-config` | konfiguracja YAML (domyślnie `.checkov.yaml` w katalogu) |
| `--external-checks-dir KATALOG`, `--external-checks-git URL` | własne kontrole (Python lub YAML) |
| `--var-file PLIK`, `--evaluate-variables` | zmienne Terraform |
| `--download-external-modules`, `--external-modules-download-path` | moduły Terraform z rejestru |
| `--repo-root-for-plan-enrichment` | plan Terraform (`terraform show -json`) z odniesieniem do kodu |
| `--docker-image`, `--dockerfile-path` | skan obrazu (wymaga platformy) |
| `--enable-secret-scan-all-files`, `--secrets-scan-file-type` | skanowanie sekretów w innych plikach |

**Kod wyjścia (sprawdzone):** 1 — są nieudane kontrole; 0 — brak lub `--soft-fail`.

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Repozytorium próbne `$TMPDIR/ck`: `infra/main.tf`, `k8s/deploy.yaml`, `.github/workflows/ci.yml`.

### Przepis 1. Skan całego repozytorium
```bash
cd "$TMPDIR/ck" && checkov -d . --compact --quiet
# terraform scan results:      Passed checks: 13, Failed checks: 25, Skipped checks: 0
# kubernetes scan results:     Passed checks: 69, Failed checks: 20, Skipped checks: 0
# github_actions scan results: Passed checks: 13, Failed checks: 2, Skipped checks: 0
echo $?     # 1
```
Każde znalezisko:
```
Check: CKV_AWS_24: "Ensure no security groups allow ingress from 0.0.0.0:0 to port 22"
	FAILED for resource: aws_security_group.web
	File: /infra/main.tf:9-17
	Guide: https://docs.prismacloud.io/en/enterprise-edition/policy-reference/…
```
`--compact` usuwa wydruk bloków kodu, `--quiet` — listę zaliczonych kontroli.

### Przepis 2. Najważniejsze znaleziska Terraform — co to znaczy
```bash
checkov -d infra --compact --quiet | grep '^Check:' | head
```
| Kontrola | Problem w pliku próbnym | Naprawa |
|---|---|---|
| `CKV_AWS_53/54/55/56` | `block_public_acls = false`, `block_public_policy = false` | wszystkie cztery flagi `true` |
| `CKV_AWS_24` | `ingress` 22/tcp z `0.0.0.0/0` | ograniczony zakres adresów lub brak SSH (Session Manager) |
| `CKV_AWS_23` | reguła bez `description` | opis każdej reguły |
| `CKV_AWS_17` | `publicly_accessible = true` | `false`, dostęp przez sieć prywatną |
| `CKV_AWS_16` | brak `storage_encrypted` | `storage_encrypted = true` (+ klucz KMS) |
| `CKV_AWS_293` | brak ochrony przed usunięciem | `deletion_protection = true` |
| `CKV_AWS_157`, `CKV_AWS_118`, `CKV_AWS_129`, `CKV_AWS_353` | brak Multi-AZ, monitoringu, logów, Performance Insights | zależnie od wymagań środowiska (produkcja — tak) |

Nie każda kontrola jest obowiązkowa dla każdego środowiska — np. replikacja międzyregionowa S3
(`CKV_AWS_144`) dla kubełka logów testowych to zbędny koszt. Decyzje zapisuj jako wyjątki z
uzasadnieniem (przepis 4) albo w konfiguracji (przepis 7).

### Przepis 3. Kubernetes — od 20 porażek do 1
```yaml
# k8s/deploy-dobry.yaml (fragment)
    spec:
      automountServiceAccountToken: false
      securityContext:
        runAsNonRoot: true
        seccompProfile: {type: RuntimeDefault}
      containers:
        - name: web
          image: nginx@sha256:…                  # skrót zamiast :latest
          imagePullPolicy: Always
          securityContext:
            privileged: false
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            runAsUser: 10001
            capabilities: {drop: [ALL]}
          resources:
            requests: {cpu: 100m, memory: 128Mi}
            limits: {cpu: 500m, memory: 256Mi}
          livenessProbe:  {httpGet: {path: /, port: 8080}}
          readinessProbe: {httpGet: {path: /, port: 8080}}
```
```bash
checkov -f k8s/deploy.yaml --compact --quiet | grep 'Passed checks'        # Passed 69, Failed 20
checkov -f k8s/deploy-dobry.yaml --compact --quiet | grep -E 'Passed|^Check:'
# Passed checks: 88, Failed checks: 1
# Check: CKV2_K8S_6: "Minimize the admission of pods which lack an associated NetworkPolicy"
```
Ostatnia kontrola wymaga osobnego zasobu `NetworkPolicy` dla podów aplikacji — to przykład kontroli
grafowej (`CKV2_…`), która patrzy na powiązania między zasobami, a nie na jeden plik.

### Przepis 4. Wyjątek z uzasadnieniem w kodzie
```hcl
resource "aws_security_group" "web" {
  #checkov:skip=CKV_AWS_24:SSH tylko z VPN klienta (reguła na zaporze nadrzędnej)
  name = "web"
  …
```
```bash
checkov -d infra --compact | grep -A2 CKV_AWS_24
# Check: CKV_AWS_24: …
# 	SKIPPED for resource: aws_security_group.web
# 	Suppress comment: SSH tylko z VPN klienta (reguła na zaporze nadrzędnej)
```
W Kubernetes wyjątek zapisuje się adnotacją zasobu: `metadata.annotations: {checkov.io/skip1: CKV_K8S_20=uzasadnienie}`.
Uzasadnienie trafia do raportu — przegląd wyjątków to przegląd decyzji bezpieczeństwa.

### Przepis 5. Tylko wybrane kontrole / bez wybranych
```bash
checkov -d infra --compact --quiet --check CKV_AWS_17,CKV_AWS_24
# Passed checks: 0, Failed checks: 1, Skipped checks: 1     ← CKV_AWS_24 pominięte komentarzem
checkov -d infra --compact --quiet --skip-check CKV_AWS_144,CKV2_AWS_62   # Failed 22 zamiast 24
checkov -d . --framework kubernetes --compact --quiet                     # tylko manifesty
```

### Przepis 6. Istniejący dług — baza znalezisk
```bash
checkov -d infra --create-baseline --quiet         # zapis infra/.checkov.baseline (1 668 B)
checkov -d infra --baseline infra/.checkov.baseline --quiet --compact
# (brak porażek — wszystkie znane znaleziska są w bazie)
# … dopisany nowy zasób aws_s3_bucket.logi …
checkov -d infra --baseline infra/.checkov.baseline --quiet --compact | grep -E '^Check:|FAILED'
# CKV2_AWS_62 / CKV_AWS_144 / CKV_AWS_18 / CKV_AWS_145 … FAILED for resource: aws_s3_bucket.logi
```
Baza pozwala włączyć bramkę od razu w starym repozytorium: istniejące problemy nie blokują, **nowe**
tak. Bazę trzymaj w repozytorium i zmniejszaj ją, naprawiając stare znaleziska.

### Przepis 7. Konfiguracja projektu `.checkov.yaml`
```yaml
compact: true
quiet: true
skip-check:
  - CKV_AWS_144      # replikacja międzyregionowa — nie dotyczy środowisk testowych
  - CKV2_AWS_62
framework:
  - terraform
```
```bash
checkov -d infra             # plik z bieżącego katalogu użyty automatycznie
# terraform scan results: Passed checks: 17, Failed checks: 27, Skipped checks: 1
checkov -d infra --skip-check CKV_AWS_144 --compact --create-config "$TMPDIR/ck-konf.yaml"
# wygenerowany plik: compact: true, directory: [infra], skip-check: [CKV_AWS_144], evaluate-variables: true, …
checkov --show-config        # skąd pochodzi każda wartość (wiersz poleceń / plik / domyślna)
```

### Przepis 8. Formaty dla CI i przeglądu
```bash
checkov -d infra -o json --quiet > "$TMPDIR/ck.json"
python3 -c "import json; d=json.load(open('$TMPDIR/ck.json')); d=d if isinstance(d,dict) else d[0]; print(d['check_type'], d['summary'])"
# terraform {'passed': 13, 'failed': 24, 'skipped': 1, 'parsing_errors': 0, 'resource_count': 4, 'checkov_version': '3.3.20'}
checkov -d infra -o sarif --output-file-path "$TMPDIR/ck-wyn" --quiet      # …/ck-wyn/results_sarif.sarif
checkov -d infra -o cli -o junitxml --output-file-path console,"$TMPDIR/ck-junit.xml" --quiet --compact
# <testsuites disabled="0" errors="0" failures="24" tests="38" …><testsuite … name="terraform scan" skipped="1" …>
```
Przy skanie kilku frameworków JSON jest **listą** obiektów (po jednym na framework), przy jednym —
obiektem; kod w przykładzie obsługuje oba przypadki. Pola nieudanej kontroli: `check_id`, `check_name`,
`file_path`, `file_line_range`, `resource`, `guideline`, `code_block`…

### Przepis 9. Raport bez blokowania (etap wdrażania)
```bash
checkov -d infra --soft-fail --quiet; echo $?          # 0 mimo porażek
checkov -d infra --soft-fail-on CKV_AWS_144,CKV_AWS_18 --quiet   # te nie blokują, reszta tak
```

### Przepis 10. GitHub Actions — wstrzyknięcie i uprawnienia
```yaml
on: [pull_request_target]
…
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.head.sha }}
      - run: echo "${{ github.event.pull_request.title }}"
```
```
Check: CKV_GHA_2: "Ensure run commands are not vulnerable to shell injection"      FAILED … ci.yml:10-12
Check: CKV2_GHA_1: "Ensure top-level permissions are not set to write-all"          FAILED … ci.yml:0-1
```
Tytuł PR z cudzego forka trafia wprost do powłoki — klasyczna luka. Naprawa: przekazać wartość przez
`env:` i używać `"$TYTUL"`, ustawić `permissions: {contents: read}`. Styl i semantykę tego samego pliku
sprawdzają `yamllint` i `actionlint` — checkov dodaje warstwę bezpieczeństwa.

### Przepis 11. Wiele katalogów, wykluczenia
```bash
checkov -d infra -d k8s --skip-path 'infra/stare/.*' --skip-path '.*\.generated\.yaml' --compact --quiet
```
`--skip-path` przyjmuje wyrażenia regularne ścieżek; katalogi `node_modules`, `.terraform` warto
wykluczyć zawsze.

### Przepis 12. Czego checkov nie znajdzie — hasła w zasobach
```bash
checkov -d . --framework secrets --compact --quiet
# (brak wyników — password = "Haslo123!" w aws_db_instance nie został zgłoszony)
trufflehog filesystem infra --no-verification --no-update
```
Rama `secrets` checkova rozpoznaje wzorce znanych kluczy (18 kontroli), nie dowolne hasła. Hasła w
Terraform wykrywaj narzędziami sekretów, a w kodzie przechowuj je w menedżerze sekretów (zmienne
`sensitive`, magazyn kluczy chmury).

### Przepis 13. Zestawienie do raportu z audytu (jq)
```bash
checkov -d . -o json --quiet > "$TMPDIR/ck-all.json"
jq -r '(if type=="array" then . else [.] end)[] | .check_type as $t | .results.failed_checks[] | $t' "$TMPDIR/ck-all.json" | sort | uniq -c
#   2 github_actions
#  40 kubernetes          ← wszystkie manifesty w k8s/ (także wersje próbne z przepisów 3 i 4)
#  31 terraform
jq -r '(if type=="array" then . else [.] end)[] | .results.failed_checks[] | .check_id' "$TMPDIR/ck-all.json" \
  | cut -d_ -f1-2 | sort | uniq -c | sort -rn
#  37 CKV_K8S  22 CKV_AWS  9 CKV2_AWS  3 CKV2_K8S  1 CKV_GHA
jq -r '(if type=="array" then . else [.] end)[] | .results.failed_checks[] | [.check_id, .resource, .file_path, (.file_line_range|join("-"))] | @tsv' "$TMPDIR/ck-all.json" | head
```
Prefiks identyfikatora mówi o obszarze (`CKV_AWS`, `CKV_K8S`, `CKV_GHA`, `CKV_DOCKER`), a `CKV2_`
oznacza kontrole grafowe (relacje między zasobami). W raporcie dla klienta: liczby per obszar,
lista najważniejszych kontroli z plikiem i linią, decyzje o wyjątkach.

## 6. Integracja z innymi programami serwera

- **`trivy`** — obrazy i zależności; `trivy config` jako druga opinia dla IaC.
- **`hadolint`** — Dockerfile; checkov dodaje kontrole `CKV_DOCKER_*` (np. brak `HEALTHCHECK`).
- **`yamllint`**, **`actionlint`** — składnia i semantyka plików, które checkov ocenia pod kątem bezpieczeństwa.
- **`trufflehog`**, **`gitleaks`** — sekrety (przepis 12).
- **`jq`** — obróbka JSON (np. lista `check_id` z liczbą wystąpień).
- **`lefthook`**/**`pre-commit`** — hak `pre-push` z `checkov -d infra --baseline …`.
- **`bramka`** — kod aplikacji; checkov — infrastruktura.

## 7. Wydajność

- Repozytorium próbne (3 frameworki, 6 zasobów): 2,4 s (3,2 s CPU). Duże repozytoria Terraform — dziesiątki
  sekund; ograniczaj `--framework` i `-d` do katalogów infrastruktury.
- Rozwijanie modułów zewnętrznych (`--download-external-modules`) wymaga sieci i wydłuża skan.
- Skan planu (`terraform show -json plan.out > plan.json`, `checkov -f plan.json`) widzi wartości po
  rozwinięciu zmiennych — dokładniejszy, ale wymaga `terraform plan` (i dostępu do chmury).

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| Dziesiątki porażek „nieistotnych” | domyślnie wszystkie kontrole | `.checkov.yaml` ze `skip-check` i uzasadnieniem, baza |
| Bramka blokuje stare repozytorium | istniejący dług | `--create-baseline` + `--baseline` |
| `#checkov:skip` nie działa | komentarz poza blokiem zasobu lub literówka w ID | komentarz wewnątrz zasobu, dokładny identyfikator |
| JSON raz lista, raz obiekt | liczba skanowanych frameworków | obsłuż oba (przepis 8) |
| Hasło w Terraform niezgłoszone | rama `secrets` szuka wzorców kluczy | trufflehog/gitleaks |
| `.external_modules` w repozytorium | pobrane moduły Terraform | `.gitignore` lub ścieżka w `$TMPDIR` |
| Kod 0 mimo problemów | `--soft-fail` w konfiguracji | usuń lub użyj `--soft-fail-on` dla wybranych |
| Kontrole CKV2 zgłaszają „brak powiązania” | kontrole grafowe potrzebują pełnego zestawu plików | skanuj katalog (`-d`), nie pojedynczy plik |

## 9. Checklista

- [ ] Skan `-d` katalogów infrastruktury z `--compact --quiet`; wynik przejrzany kontrola po kontroli.
- [ ] Wyjątki tylko z uzasadnieniem (`#checkov:skip=ID:powód`, adnotacje K8s), konfiguracja w `.checkov.yaml`.
- [ ] Istniejący dług w `.checkov.baseline`; nowe znaleziska blokują.
- [ ] Raport SARIF/JUnit w CI; wyniki w `$TMPDIR`/katalogu CI.
- [ ] Sekrety sprawdzone osobnym narzędziem; obrazy — trivy.
- [ ] Manifesty K8s: `securityContext`, zasoby, sondy, obraz ze skrótem, NetworkPolicy.
- [ ] Wyjątki w Kubernetes jako adnotacje `checkov.io/skipN: ID=powód` (sprawdzone: trafiają do raportu jako „Suppress comment”).

## 10. Ścieżka nauki

1. **Start:** przepis 1 — czytanie wyniku i przewodników.
2. **Naprawy:** przepisy 2, 3, 10 — Terraform, Kubernetes, GitHub Actions.
3. **Decyzje:** przepisy 4, 5, 7 — wyjątki, wybór kontroli, konfiguracja.
4. **Wdrożenie w zespole:** przepisy 6, 8, 9 — baza, formaty CI, łagodny start.
5. **Zakres:** przepisy 11, 12 — ścieżki, granice narzędzia.
6. **Zaawansowane:** skan planu Terraform, własne kontrole (`--external-checks-dir`, polityki YAML),
   kontrole grafowe CKV2 i łączenie z trivy/hadolint w jednym procesie CI.

## 11. Licencja

checkov — licencja **Apache-2.0**; swobodne użycie komercyjne. Opisy polityk i przewodniki: dokumentacja
Prisma Cloud (publiczna).
