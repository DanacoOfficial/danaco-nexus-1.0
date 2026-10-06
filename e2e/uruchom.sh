#!/usr/bin/env bash
# Testy przeglądarkowe Nexus Home: tymczasowa baza SQLite i katalogi w $TMPDIR, serwery zatrzymywane po testach.
# Użycie: e2e/uruchom.sh [argumenty playwright test]
set -euo pipefail
KAT="$(cd "$(dirname "$0")" && pwd)"
cd "$KAT"
if [ ! -x node_modules/.bin/playwright ]; then
  npm install --no-audit --no-fund --loglevel=error
fi
export E2E_DANE="$(mktemp -d "${TMPDIR:-/tmp}/nexus-home-e2e.XXXXXX")"
trap 'rm -rf "$E2E_DANE"' EXIT
export PLAYWRIGHT_BROWSERS_PATH=/danaco/programy/web/playwright
node_modules/.bin/playwright test "$@"
