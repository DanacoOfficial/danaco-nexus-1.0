#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/run-tests.sh
# Responsibility:   Implements run-tests.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Kontrole i testy repozytorium. Każdy składnik ma własne polecenia (README składnika); ten skrypt uruchamia je zbiorczo.
#   tools/run-tests.sh fast    analiza statyczna, sekrety, standard projektu, wartości środowiska i odnośniki dokumentacji (minuty)
#   tools/run-tests.sh full    fast, podatności zależności, testy umów, testy jednostkowe usług i aplikacji oraz e2e Nexus Home (kilkanaście minut)
#   tools/run-tests.sh <składnik>...  tylko wskazane kroki (nazwy: lint, secrets, standard, environment, migrations, links, platform, dependencies, contracts, api,
#                              home, e2e, web, extension, desktop, mail, one)
# Wymagania: uv, node >= 24, pnpm 12 (corepack), shellcheck, gitleaks, osv-scanner, lychee, a dla e2e caddy, mailpit i openssl. Brakujące narzędzie kończy krok błędem.
# Zmienne z pliku .env w korzeniu (jeśli istnieje) są wczytywane przed krokami. Przeglądarki Playwright leżą w
# PLAYWRIGHT_BROWSERS_PATH, a bez tej zmiennej w $DANACO_NEXUS_1_PROGRAMS_DIR/web/playwright. Natywny moduł SWC
# wymaga katalogu pamięci podręcznej bez praw zapisu innych kont: SWC_NATIVE_BINDING_CACHE, domyślnie katalog
# w $XDG_RUNTIME_DIR (albo /tmp) nazwany identyfikatorem konta.
set -uo pipefail

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$KORZEN" || exit 2
# Zmienne repozytorium z haka git (pre-push) nie mogą zmieniać korzenia ustalanego przez kontrole.
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_PREFIX
BLEDY=()

if [ -f "$KORZEN/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$KORZEN/.env"
  set +a
fi
if [ -z "${PLAYWRIGHT_BROWSERS_PATH:-}" ] && [ -n "${DANACO_NEXUS_1_PROGRAMS_DIR:-}" ]; then
  export PLAYWRIGHT_BROWSERS_PATH="$DANACO_NEXUS_1_PROGRAMS_DIR/web/playwright"
fi
export SWC_NATIVE_BINDING_CACHE="${SWC_NATIVE_BINDING_CACHE:-${XDG_RUNTIME_DIR:-/tmp}/swc-native-$(id -u)}"
install -d -m 700 "$SWC_NATIVE_BINDING_CACHE"

krok() {
  local nazwa="$1"
  shift
  echo "=== $nazwa"
  if ! "$@"; then
    BLEDY+=("$nazwa")
  fi
}

in_dir() {
  local katalog="$1"
  shift
  (cd "$katalog" && "$@")
}

lint() {
  ruff check --no-cache . &&
    git ls-files '*.sh' '.githooks/*' 'deploy/steps/*' 'apps/*/e2e/bin/*' 'apps/nexus-one-browser/build/linux/postinst' 'apps/nexus-one-browser/build/linux/prerm' 'tools/brand-mockups/mockup' | xargs shellcheck -x -S warning
}
secrets() { bash tools/secret-scan.sh --tree; }
standard() { bash tests/standard/test-standard.sh && python3 -I tools/standard/check-project-standard.py --root "$KORZEN" --full; }
environment() { python3 -I -m unittest discover -s tests/environment -p 'test_*.py'; }
migrations() { python3 -I -m unittest discover -s tests/migrations -p 'test_*.py'; }
# Logika testów e2e platformy (tests/e2e/platform) na mocku usług, bez żywego etapu.
platform() {
  uv run --quiet --no-project --isolated --with 'pytest>=9' python -m pytest -q -p no:cacheprovider tests/e2e/platform/tests
}
# Odnośniki lokalne w plikach Markdown śledzonych przez git: istnienie plików i kotwic (#nagłówek), bez ruchu sieciowego.
# Treść portalu Nexusa (services/nexus-api/content/portal) odsyła do tras witryny, nie do plików, więc kontrola jej pomija.
links() {
  git ls-files -z '*.md' ':!:services/nexus-api/content/portal/**' | xargs -0 lychee --no-progress --offline --include-fragments --root-dir "$KORZEN" --format compact
}
# Podatności zależności (osv-scanner, wszystkie pliki blokad): krok kończy się błędem przy ocenie >= 7.0, której nie
# obejmuje wyjątek z terminem w osv-scanner.toml obok pliku blokady. Wymaga dostępu do api.osv.dev.
dependencies() {
  local raport
  raport="$(mktemp)"
  osv-scanner scan source -r . --experimental-exclude 'g:**/node_modules/**' --experimental-exclude 'g:**/target/**' \
    --format json --output-file "$raport" >/dev/null 2>&1
  python3 -I -c '
import json, sys
wyniki = json.load(open(sys.argv[1], encoding="utf-8")).get("results") or []
wysokie = []
for wynik in wyniki:
    for pakiet in wynik.get("packages", []):
        for grupa in pakiet.get("groups", []):
            try:
                ocena = float(grupa.get("max_severity") or 0)
            except ValueError:
                ocena = 0.0
            if ocena >= 7.0:
                wysokie.append(f"{wynik["source"]["path"]}: {pakiet["package"]["name"]}@{pakiet["package"]["version"]} {grupa["ids"][0]} ({ocena})")
print("\n".join(wysokie) or "osv-scanner: brak podatności >= 7.0 poza wyjątkami")
sys.exit(1 if wysokie else 0)
' "$raport"
  local wynik=$?
  rm -f "$raport"
  return "$wynik"
}
# Testy umów: każdy katalog tests/contract/<umowa> osobno, w środowisku z Nexus Home i zależnościami umowy kont.
contracts() {
  local umowa wynik=0
  for umowa in tests/contract/*/; do
    uv run --quiet --no-project --isolated --with-editable services/nexus-home \
      --with 'pytest>=9' --with 'pyyaml>=6' --with 'jsonschema>=4.26' --with 'openapi-spec-validator>=0.7' \
      --with 'schemathesis>=4.28,<5' --with 'httpx>=0.28,<1' --with 'pyjwt[crypto]>=2.10,<3' --with aiosqlite \
      python -m pytest -q -p no:cacheprovider "$umowa" || wynik=1
  done
  return "$wynik"
}
# Testy jednostkowe Nexusa ustawiają katalogi testowe tylko wtedy, gdy zmienne DANACO_NEXUS_1_* nie są ustawione;
# krok usuwa je ze środowiska (także te z .env), żeby wynik nie zależał od konfiguracji stanowiska.
api() {
  local zmienne=() nazwa
  for nazwa in $(compgen -e); do
    case "$nazwa" in DANACO_NEXUS_1_*) zmienne+=(-u "$nazwa") ;; esac
  done
  in_dir services/nexus-api uv sync --frozen --extra test >/dev/null &&
    in_dir services/nexus-api env "${zmienne[@]}" .venv/bin/python -m pytest -q -p no:cacheprovider -n 4
}
home() {
  in_dir services/nexus-home uv sync --frozen --extra test >/dev/null &&
    in_dir services/nexus-home .venv/bin/python -m pytest -q -p no:cacheprovider
}
# Testy przeglądarkowe Nexus Home (Playwright, Caddy, Mailpit) w środowisku nexus-home.
e2e() {
  in_dir services/nexus-home uv sync --frozen --extra test >/dev/null &&
    bash tests/e2e/nexus-home/run.sh --reporter=line
}
# Krok pretest klienta Nexusa uruchamia skrypt narzędzi w środowisku nexus-api, więc środowisko powstaje najpierw.
# Media marki są w testach opcjonalne; budowa wydania (prebuild) wymaga ich kompletu.
web() {
  in_dir services/nexus-api uv sync --frozen --extra test >/dev/null &&
    in_dir apps/nexus-web sh -c 'npm ci --no-audit --no-fund --loglevel=error && DANACO_NEXUS_1_MEDIA_OPTIONAL=1 npm test'
}
extension() { in_dir apps/nexus-extension sh -c 'npm ci --no-audit --no-fund --loglevel=error && npm test'; }
desktop() { in_dir apps/nexus-desktop sh -c 'npm ci --no-audit --no-fund --loglevel=error && npm test'; }
# Obszar pnpm: instalacja i budowa pakietów Nexus Mail, których aplikacje używają przez pole exports (katalog dist).
pnpm_workspace() {
  pnpm install --frozen-lockfile >/dev/null &&
    pnpm -r --filter './packages/nexus-mail-*' run build >/dev/null
}
# Każdy zestaw uruchamia się niezależnie od wyniku poprzedniego; krok kończy się błędem, gdy padł którykolwiek.
pnpm_suites() {
  local zestaw wynik=0
  for zestaw in "$@"; do
    pnpm run "$zestaw" || wynik=1
  done
  return "$wynik"
}
# Krok mail: lint (ESLint z typami) i testy jednostkowe czterech obszarów Nexus Mail.
mail() {
  pnpm_workspace &&
    pnpm_suites lint:nexus-mail lint:nexus-mail-admin lint:nexus-mail-assistant lint:nexus-mail-server \
      test:nexus-mail test:nexus-mail-admin test:nexus-mail-assistant test:nexus-mail-server
}
# Strony wbudowane Nexus One (apps/nexus-one-browser/webui, osobny obszar pnpm) używają zbudowanych pakietów
# @nexus/lit, @nexus/styles i @nexus/tokens; pakiet marki nie jest budowany, bo nadpisuje śledzone pliki znaku.
one() {
  local wynik=0
  pnpm_workspace || return 1
  pnpm_suites test:nexus-one-sync test:nexus-one-design-system || wynik=1
  pnpm -r --filter @nexus/lit --filter @nexus/styles --filter @nexus/tokens run build >/dev/null &&
    in_dir apps/nexus-one-browser/webui sh -c 'pnpm install --frozen-lockfile >/dev/null && pnpm run typecheck && pnpm test' ||
    wynik=1
  return "$wynik"
}

wybor=("$@")
[ "${#wybor[@]}" -gt 0 ] || wybor=(fast)
for cel in "${wybor[@]}"; do
  case "$cel" in
    fast)
      krok lint lint
      krok secrets secrets
      krok standard standard
      krok environment environment
      krok migrations migrations
      krok links links
      krok platform platform
      ;;
    full)
      krok lint lint
      krok secrets secrets
      krok standard standard
      krok environment environment
      krok migrations migrations
      krok links links
      krok platform platform
      krok dependencies dependencies
      krok contracts contracts
      krok api api
      krok home home
      krok e2e e2e
      krok web web
      krok extension extension
      krok desktop desktop
      krok mail mail
      krok one one
      ;;
    lint | secrets | standard | environment | migrations | links | platform | dependencies | contracts | api | home | e2e | web | extension | desktop | mail | one) krok "$cel" "$cel" ;;
    *)
      echo "run-tests: nieznany cel: $cel" >&2
      exit 2
      ;;
  esac
done

if [ "${#BLEDY[@]}" -gt 0 ]; then
  echo "NIEZDANE: ${BLEDY[*]}" >&2
  exit 1
fi
echo "wszystkie kroki zdane"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
