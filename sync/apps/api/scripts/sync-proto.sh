#!/usr/bin/env bash
# Copies the Chromium Sync protocol definitions of the pinned Chromium version and regenerates the
# TypeScript message classes. ADR-0005: the server speaks the upstream protocol byte for byte, so
# the .proto files are taken verbatim; Nexus types live in proto/nexus (ADR-0013).
#
# Usage: scripts/sync-proto.sh <chromium src directory>
set -euo pipefail
src="${1:?path to chromium/src}"
here="$(cd "$(dirname "$0")/.." && pwd)"
target="$here/proto/chromium/components/sync/protocol"
rm -rf "$here/proto/chromium"
mkdir -p "$target"
cp "$src"/components/sync/protocol/*.proto "$target/"
# Chromium builds these with optimize_for = LITE_RUNTIME; the option has no effect on protoc-gen-es.
{
  # chrome/VERSION holds MAJOR=, MINOR=, BUILD=, PATCH= lines.
  echo "chromium $(sed -n 's/^[A-Z]*=//p' "$src/chrome/VERSION" | paste -sd.)"
  echo "revision $(git -C "$src" rev-parse HEAD)"
} > "$here/proto/chromium/REVISION"
cd "$here"
pnpm exec buf generate
