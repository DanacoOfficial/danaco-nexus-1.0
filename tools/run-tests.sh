#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/run-tests.sh
# Responsibility:   Implements run-tests.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Kontrole i testy repozytorium. Każdy składnik ma własne polecenia (README składnika); ten skrypt uruchamia je zbiorczo.
#   tools/run-tests.sh fast    analiza statyczna, sekrety, standard projektu i wartości środowiska (minuty)
#   tools/run-tests.sh full    fast oraz testy jednostkowe usług i aplikacji (kilkanaście minut)
#   tools/run-tests.sh <składnik>...  tylko wskazane kroki (nazwy: lint, secrets, standard, environment, migrations, contracts, api,
#                              home, web, extension, desktop, mail, one)
# Wymagania: uv, node >= 24, pnpm 12 (corepack), shellcheck, gitleaks. Brakujące narzędzie kończy krok błędem.
set -uo pipefail

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$KORZEN" || exit 2
# Zmienne repozytorium z haka git (pre-push) nie mogą zmieniać korzenia ustalanego przez kontrole.
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_PREFIX
BLEDY=()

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
    git ls-files '*.sh' '.githooks/*' 'deploy/steps/*' 'apps/*/e2e/bin/*' 'apps/nexus-one-browser/build/linux/postinst' 'apps/nexus-one-browser/build/linux/prerm' 'design/mockups/shared/bin/*' | xargs shellcheck -x -S warning
}
secrets() { bash tools/secret-scan.sh --tree; }
standard() { bash tests/standard/test-standard.sh && python3 -I tools/standard/check-project-standard.py --root "$KORZEN" --full; }
environment() { python3 -I -m unittest discover -s tests/environment -p 'test_*.py'; }
migrations() { python3 -I -m unittest discover -s tests/migrations -p 'test_*.py'; }
contracts() { in_dir tests/contract/accounts python3 -m pytest -q -p no:cacheprovider; }
api() {
  in_dir services/nexus-api uv sync --frozen --extra test >/dev/null &&
    in_dir services/nexus-api .venv/bin/python -m pytest -q -p no:cacheprovider -n 4
}
home() {
  in_dir services/nexus-home uv sync --frozen --extra test >/dev/null &&
    in_dir services/nexus-home .venv/bin/python -m pytest -q -p no:cacheprovider
}
web() { in_dir apps/nexus-web sh -c 'npm ci --no-audit --no-fund --loglevel=error && npm test'; }
extension() { in_dir apps/nexus-extension sh -c 'npm ci --no-audit --no-fund --loglevel=error && npm test'; }
desktop() { in_dir apps/nexus-desktop sh -c 'npm ci --no-audit --no-fund --loglevel=error && npm test'; }
mail() {
  pnpm install --frozen-lockfile >/dev/null &&
    pnpm run test:nexus-mail && pnpm run test:nexus-mail-admin && pnpm run test:nexus-mail-assistant &&
    pnpm run test:nexus-mail-server
}
one() {
  pnpm install --frozen-lockfile >/dev/null &&
    pnpm run test:nexus-one-sync && pnpm run test:nexus-one-design-system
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
      ;;
    full)
      krok lint lint
      krok secrets secrets
      krok standard standard
      krok environment environment
      krok migrations migrations
      krok contracts contracts
      krok api api
      krok home home
      krok web web
      krok extension extension
      krok desktop desktop
      krok mail mail
      krok one one
      ;;
    lint | secrets | standard | environment | migrations | contracts | api | home | web | extension | desktop | mail | one) krok "$cel" "$cel" ;;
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
