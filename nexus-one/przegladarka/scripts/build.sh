#!/usr/bin/env bash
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

args_file="${NEXUS_BROWSER_ROOT}/build/args/${variant}.gn"
[[ -f "${args_file}" ]] || { echo "unknown variant: ${variant}" >&2; exit 2; }

"${NEXUS_BROWSER_ROOT}/scripts/apply-patches.sh"

# WebUI pages are built with Vite before GRIT packs them (ADR-0026).
pnpm -C "${NEXUS_BROWSER_ROOT}/webui" install --frozen-lockfile
pnpm -C "${NEXUS_BROWSER_ROOT}/webui" build

out="out/${variant}"
cd "${CHROMIUM_SRC}"
mkdir -p "${out}"
printf 'import("//nexus/build/args/%s.gn")\n' "${variant}" > "${out}/args.gn"
gn gen "${out}"
# Low priority: the host also serves other workloads (ionice exists on Linux only).
low_priority=(nice -n 10)
command -v ionice > /dev/null && low_priority+=(ionice -c3)
"${low_priority[@]}" autoninja -C "${out}" "${targets[@]}"
