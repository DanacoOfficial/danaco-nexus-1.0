#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/sync-design-tokens.sh
# Responsibility:   Implements sync-design-tokens.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Copies the Chromium build of the Nexus Design System tokens (colours, sizes, motion) into
# browser/ui/color/. The design system repository is the source of truth; `--check` fails when the
# copy is out of date (release gate).
#   Usage: sync-design-tokens.sh [--check]
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
source="${DANACO_NEXUS_1_DESIGN_SYSTEM:-${root}/../system-projektowy}/packages/tokens/dist/chromium/nexus_design_tokens.h"
target="${root}/browser/ui/color/nexus_design_tokens.h"

[[ -f "${source}" ]] || { echo "missing ${source}; run pnpm build in nexus-design-system" >&2; exit 2; }
if [[ "${1:-}" == "--check" ]]; then
  cmp -s "${source}" "${target}" || { echo "browser/ui/color/nexus_design_tokens.h is out of date" >&2; exit 1; }
  exit 0
fi
install -m 0644 "${source}" "${target}"
echo "tokens: ${target}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
