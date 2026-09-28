#!/usr/bin/env bash
# Budowa rozszerzenia przeglądarki Danaco Nexus (Chrome, Edge, Danaco Lynx).
#
#   extension/buduj.sh [katalog-wyjściowy]
#
# Wynik (domyślnie): .tmp/rozszerzenie/out/nexus-rozszerzenie/ (do „Załaduj rozpakowane”)
# oraz .tmp/rozszerzenie/out/nexus-rozszerzenie.zip. Wersja z extension/manifest.json.
# NEXUS_PROJEKT (opcjonalnie; domyślnie obecny serwer) — katalog projektu, w którego .cache
# leży pamięć podręczna npm; ustawione npm_config_cache ma pierwszeństwo.
set -euo pipefail

KATALOG="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJEKT="${NEXUS_PROJEKT:-/danaco/projekty/danaco-nexus}"
cd "$KATALOG"

# Node w układzie /danaco/programy według dziedzin (ns341156) albo w starym.
NODE_BIN=/danaco/programy/kod/node/bin
[[ -d "$NODE_BIN" ]] || NODE_BIN=/danaco/programy/node/bin
if [[ -d "$NODE_BIN" ]]; then
  export PATH="$NODE_BIN:$PATH"
fi
if [[ -d "$PROJEKT/.cache" ]]; then
  export npm_config_cache="${npm_config_cache:-$PROJEKT/.cache/npm}"
fi

if [[ ! -d node_modules/esbuild ]]; then
  npm ci --no-audit --no-fund
fi

npx tsc --noEmit
node buduj.mjs "$@"
