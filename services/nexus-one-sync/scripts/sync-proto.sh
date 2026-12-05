#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-one-sync/scripts/sync-proto.sh
# Responsibility:   Implements sync-proto.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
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
  # chrome/VERSION holds MAJOR=, MINOR=, BUILD=, PATCH= lines. The committed file is read because
  # the Nexus overlay rewrites PATCH in the working tree.
  echo "chromium $(git -C "$src" show HEAD:chrome/VERSION | sed -n 's/^[A-Z]*=//p' | paste -sd.)"
  echo "revision $(git -C "$src" rev-parse HEAD)"
} > "$here/proto/chromium/REVISION"
cd "$here"
pnpm exec buf generate
# The committed classes are Prettier-formatted; .prettierignore only excludes them from the lint check.
pnpm exec prettier --ignore-path /dev/null --write src/proto/generated >/dev/null

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
