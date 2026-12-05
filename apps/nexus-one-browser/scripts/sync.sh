#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/sync.sh
# Responsibility:   Implements sync.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Fetches the Chromium tree pinned in CHROMIUM_VERSION into ${CHROMIUM_SRC_PARENT}.
# Shallow checkout (--no-history) keeps the tree around 60 GB instead of 130 GB;
# GIT_CACHE_PATH must stay unset: cache mode mirrors every branch with full history.
# the pinned tag is all the overlay model needs.
set -euo pipefail
. "$(dirname "$0")/env.sh"

version="$(tr -d '[:space:]' < "${DANACO_NEXUS_1_BROWSER_ROOT}/CHROMIUM_VERSION")"
commit="$(sed -n 's/^commit=//p' "${DANACO_NEXUS_1_BROWSER_ROOT}/CHROMIUM_REVISION")"
# Comma-separated gclient target_os list; Windows is cross-built on Linux (ADR-0039).
# Android adds "android" (docs/android-plan.md, stage A: about 40 GB more); a Mac
# builds with "mac" (docs/adr/0056-macos-build-and-signing.md).
target_os="${DANACO_NEXUS_1_TARGET_OS:-linux,win}"
target_os_list="\"${target_os//,/\", \"}\""
# Comma-separated gclient target_cpu list. Empty keeps the host CPU; linux-arm64 and win-arm64 need
# "x64,arm64" (the arm64 sysroot of Linux and, with it, the arm64 side of the Windows toolchain).
target_cpu="${DANACO_NEXUS_1_TARGET_CPU:-}"
target_cpu_line=""
if [[ -n "${target_cpu}" ]]; then
  target_cpu_line="target_cpu = [\"${target_cpu//,/\", \"}\"]"
fi
# getconf exists on Linux and macOS; nproc only on Linux.
jobs="$(getconf _NPROCESSORS_ONLN)"

mkdir -p "${CHROMIUM_SRC_PARENT}"
cd "${CHROMIUM_SRC_PARENT}"

cat > .gclient <<GCLIENT
solutions = [
  {
    "name": "src",
    "url": "https://chromium.googlesource.com/chromium/src.git",
    "managed": False,
    "custom_deps": {},
    "custom_vars": {
      "checkout_pgo_profiles": True,
    },
  },
]
target_os = [${target_os_list}]
${target_cpu_line}
GCLIENT

# A tag revision makes gclient re-run a full `git fetch origin` on every sync of an existing
# checkout; the commit hash lets it skip fetching when the object is already present.
if [[ -d src/.git ]] && git -C src cat-file -e "${commit}^{commit}" 2>/dev/null; then
  revision="${commit}"
else
  revision="refs/tags/${version}"
fi

gclient sync \
  --revision "src@${revision}" \
  --no-history \
  --with_tags \
  --delete_unversioned_trees \
  --nohooks \
  --jobs "${jobs}"

gclient runhooks --jobs "${jobs}"

actual="$(git -C src rev-parse HEAD)"
if [[ "${actual}" != "${commit}" ]]; then
  echo "Checked out ${actual}, expected ${commit} for ${version}" >&2
  exit 1
fi
echo "Chromium ${version} (${actual}) ready in ${CHROMIUM_SRC}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
