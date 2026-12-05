#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/build.sh
# Responsibility:   Implements build.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Usage: build.sh <variant> [targets...]
#   variant: linux-x64, linux-x64-testing, linux-arm64, win-x64, win-arm64, mac-x64, mac-arm64,
#            android-arm64, android-x64
#   targets default to "chrome"; Android: chrome_public_apk chrome_public_bundle;
#   macOS: chrome chrome/installer/mac (the packaging directory of sign_chrome.py).
set -euo pipefail
. "$(dirname "$0")/env.sh"

variant="${1:?usage: build.sh <variant> [targets...]}"
shift
targets=("$@")
[[ ${#targets[@]} -gt 0 ]] || targets=(chrome)

args_file="${DANACO_NEXUS_1_BROWSER_ROOT}/build/args/${variant}.gn"
[[ -f "${args_file}" ]] || { echo "unknown variant: ${variant}" >&2; exit 2; }

"${DANACO_NEXUS_1_BROWSER_ROOT}/scripts/apply-patches.sh"

# WebUI pages are built with Vite before GRIT packs them (ADR-0026).
pnpm -C "${DANACO_NEXUS_1_BROWSER_ROOT}/webui" install --frozen-lockfile
pnpm -C "${DANACO_NEXUS_1_BROWSER_ROOT}/webui" build

out="out/${variant}"
cd "${CHROMIUM_SRC}"
mkdir -p "${out}"
printf 'import("//nexus/build/args/%s.gn")\n' "${variant}" > "${out}/args.gn"
# Google Safe Browsing is opt-in (ADR-0047, blocker B-03): a build gets the Google API key only when
# the owner points DANACO_NEXUS_1_GOOGLE_API_KEY_FILE at a key file. Without it the key stays empty and the
# switch in the protection settings is inactive. The key goes only into the (untracked) args.gn of
# the output directory, which is made private; it is never printed.
if [[ -n "${DANACO_NEXUS_1_GOOGLE_API_KEY_FILE:-}" ]]; then
  [[ -r "${DANACO_NEXUS_1_GOOGLE_API_KEY_FILE}" ]] || { echo "unreadable DANACO_NEXUS_1_GOOGLE_API_KEY_FILE" >&2; exit 2; }
  google_api_key="$(tr -d '[:space:]' < "${DANACO_NEXUS_1_GOOGLE_API_KEY_FILE}")"
  [[ "${google_api_key}" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "DANACO_NEXUS_1_GOOGLE_API_KEY_FILE does not hold a key" >&2; exit 2; }
  chmod 600 "${out}/args.gn"
  printf 'google_api_key = "%s"\n' "${google_api_key}" >> "${out}/args.gn"
  unset google_api_key
fi
gn gen "${out}"
# Low priority: the host also serves other workloads (ionice exists on Linux only).
low_priority=(nice -n 10)
command -v ionice > /dev/null && low_priority+=(ionice -c3)
"${low_priority[@]}" autoninja -C "${out}" "${targets[@]}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
