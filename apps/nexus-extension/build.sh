#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-extension/build.sh
# Responsibility:   Implements build.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Budowa rozszerzenia przeglądarki Danaco Nexus (Chrome, Edge, Danaco Lynx).
#
#   extension/buduj.sh [katalog-wyjściowy]
#
# Wynik (domyślnie): .tmp/rozszerzenie/out/nexus-rozszerzenie/ (do „Załaduj rozpakowane”)
# oraz .tmp/rozszerzenie/out/nexus-rozszerzenie.zip. Wersja z extension/manifest.json, a w kontroli
# wydań z DANACO_NEXUS_1_VERSION (tools/nexus/release-checks/clients.sh) — wpisana tylko do manifestu w katalogu wyjściowym.
# DANACO_NEXUS_1_PROJECT (opcjonalnie; domyślnie repozytorium, w którym leży skrypt) — katalog projektu, w którego .cache
# leży pamięć podręczna npm; ustawione npm_config_cache ma pierwszeństwo.
set -euo pipefail

KATALOG="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJEKT="${DANACO_NEXUS_1_PROJECT:-$(dirname "$KATALOG")}"
cd "$KATALOG"

# Node z $DANACO_NEXUS_1_PROGRAMS_DIR (backend/nexus/paths_programs.py).
NODE_BIN=${DANACO_NEXUS_1_PROGRAMS_DIR:?ustaw DANACO_NEXUS_1_PROGRAMS_DIR}/code/node/bin
if [[ -d "$NODE_BIN" ]]; then
  export PATH="$NODE_BIN:$PATH"
fi
if [[ -d "$PROJEKT/.cache" ]]; then
  export npm_config_cache="${npm_config_cache:-$PROJEKT/.cache/npm}"
fi

# Zależności z blokady: nie tylko „gdy brak esbuild”, ale też gdy node_modules rozjechały się
# z package-lock.json (inna wersja, paczka spoza blokady) — wtedy dotąd budowało się z tego,
# co akurat leżało w katalogu. Bez skryptu kontroli (np. kopia źródeł z wydania) — jak dawniej.
DRYF="$PROJEKT/tools/check/drift-node-modules.mjs"
if [[ ! -d node_modules/esbuild ]] || { [[ -f "$DRYF" ]] && ! node "$DRYF" "$KATALOG" >/dev/null; }; then
  npm ci --no-audit --no-fund
fi

npx tsc --noEmit
node build.mjs "$@"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
