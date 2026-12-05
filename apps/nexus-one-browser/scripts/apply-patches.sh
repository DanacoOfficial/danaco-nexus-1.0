#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/apply-patches.sh
# Responsibility:   Implements apply-patches.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Links this repository into the Chromium tree as //nexus, copies overrides/ over the tree and
# applies patches/ in the order given by patches/series. Idempotent: patches already present
# (their reverse applies cleanly) are skipped, so the script is safe to re-run after edits.
set -euo pipefail
. "$(dirname "$0")/env.sh"

cd "${CHROMIUM_SRC}"

if [[ -L nexus ]]; then
  [[ "$(readlink nexus)" == "${DANACO_NEXUS_1_BROWSER_ROOT}" ]] || ln -sfn "${DANACO_NEXUS_1_BROWSER_ROOT}" nexus
elif [[ -e nexus ]]; then
  echo "${CHROMIUM_SRC}/nexus exists and is not a symlink" >&2
  exit 1
else
  ln -s "${DANACO_NEXUS_1_BROWSER_ROOT}" nexus
fi
grep -qxF '/nexus' .git/info/exclude || echo '/nexus' >> .git/info/exclude

if [[ -d "${DANACO_NEXUS_1_BROWSER_ROOT}/overrides" ]]; then
  (cd "${DANACO_NEXUS_1_BROWSER_ROOT}/overrides" && find . -type f ! -name README.md -print0) |
    while IFS= read -r -d '' file; do
      # install -D is GNU only; macOS builds run this script too.
      mkdir -p "$(dirname "${CHROMIUM_SRC}/${file}")"
      install -m 0644 "${DANACO_NEXUS_1_BROWSER_ROOT}/overrides/${file}" "${CHROMIUM_SRC}/${file}"
    done
fi

series="${DANACO_NEXUS_1_BROWSER_ROOT}/patches/series"
applied=0
skipped=0
while IFS= read -r patch || [[ -n "${patch}" ]]; do
  [[ -z "${patch}" || "${patch}" == \#* ]] && continue
  file="${DANACO_NEXUS_1_BROWSER_ROOT}/patches/${patch}"
  if git apply --check --reverse "${file}" 2>/dev/null; then
    skipped=$((skipped + 1))
    continue
  fi
  if ! git apply --3way --whitespace=nowarn "${file}"; then
    echo "Patch failed: ${patch}" >&2
    exit 1
  fi
  applied=$((applied + 1))
done < "${series}"
echo "patches: ${applied} applied, ${skipped} already present"
# `git apply --3way` also stages what it applies. The tree's index stays at HEAD, so
# `git checkout -- .` really restores upstream and export-patches.sh sees every change.
git reset -q

# Product name in user-visible strings; generated, not kept as a patch.
python3 "${DANACO_NEXUS_1_BROWSER_ROOT}/scripts/rebrand-strings.py" "${CHROMIUM_SRC}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
