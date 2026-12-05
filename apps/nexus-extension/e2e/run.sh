#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-extension/e2e/run.sh
# Responsibility:   Implements run.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Testy e2e rozszerzenia na serwerze: budowa, serwer testowy Nexusa (SQLite, 127.0.0.1),
# Chromium z rozpakowanym rozszerzeniem (Playwright).
#
#   extension/e2e/run.sh <katalog-testowy> [port]
#
# Katalog testowy musi zawierać venv/ z zainstalowanym backendem (pip install -e backend[test]).
set -euo pipefail

TEST="$(cd "$1" && pwd)"
PORT="${2:-18913}"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Node i przeglądarki Playwright z $DANACO_NEXUS_1_PROGRAMS_DIR (katalogi zgodne z
# backend/nexus/paths_programs.py; pilnuje test_sciezki_programow).
NODE_BIN=${DANACO_NEXUS_1_PROGRAMS_DIR:?ustaw DANACO_NEXUS_1_PROGRAMS_DIR}/code/node/bin
PRZEGLADARKI=${DANACO_NEXUS_1_PROGRAMS_DIR:?ustaw DANACO_NEXUS_1_PROGRAMS_DIR}/web/playwright
export PATH="$NODE_BIN:$PATH"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PRZEGLADARKI}"
export DANACO_NEXUS_1_E2E_TMP="$TEST"
export npm_config_cache="${npm_config_cache:-${DANACO_NEXUS_1_HOST_CACHE_DIR:?ustaw DANACO_NEXUS_1_CACHE_DIR}/npm}"

"$REPO/extension/buduj.sh" "$TEST/out"

DANE="$TEST/dane-e2e"
rm -rf "$DANE"
mkdir -p "$DANE"
BAZA="sqlite+aiosqlite:///$DANE/nexus.db"
(cd "$REPO/backend" && "$TEST/venv/bin/python" "$REPO/extension/e2e/key_test.py" "$BAZA" "$DANE/klucz")

DANACO_NEXUS_1_DATABASE_URL="$BAZA" DANACO_NEXUS_1_DATA_DIR="$DANE/app" DANACO_NEXUS_1_STATIC_DIR="$DANE/brak" DANACO_NEXUS_1_REDIS_URL="" \
DANACO_NEXUS_1_VOICE_WARM_UP=false DANACO_NEXUS_1_COOKIE_SECURE=false DANACO_NEXUS_1_QDRANT_URL="http://127.0.0.1:1" \
  "$TEST/venv/bin/python" -m uvicorn nexus.api.app:app --app-dir "$REPO/backend" --host 127.0.0.1 --port "$PORT" \
  >"$DANE/uvicorn.log" 2>&1 &
SERWER_PID=$!
trap 'kill $SERWER_PID 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do
  curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1 && break
  sleep 0.5
done
curl -fsS "http://127.0.0.1:$PORT/api/health"
echo
KOD=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/api/rozszerzenie/konfiguracja")
echo "Bez klucza: HTTP $KOD (oczekiwane 401)"

DANACO_NEXUS_1_TEST_SERVER="http://127.0.0.1:$PORT" DANACO_NEXUS_1_TEST_KEY="$(cat "$DANE/klucz")" \
  node "$REPO/extension/e2e/panel.e2e.mjs" "$TEST/out/nexus-rozszerzenie"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
