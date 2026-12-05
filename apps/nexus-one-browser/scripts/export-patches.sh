#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/export-patches.sh
# Responsibility:   Implements export-patches.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Writes the current changes of the Chromium tree back to patches/. Each patch covers one area of
# upstream paths (patches/areas.txt: "<patch name> <path>..."), so a rebase onto a new Chromium
# version touches as few patches as possible (ADR-0001). Files copied from overrides/ and the
# //nexus symlink are not part of any patch.
#   Usage: export-patches.sh            write every area that has changes
#          export-patches.sh --check    fail if a changed upstream file belongs to no area
set -euo pipefail
. "$(dirname "$0")/env.sh"

areas="${DANACO_NEXUS_1_BROWSER_ROOT}/patches/areas.txt"
series="${DANACO_NEXUS_1_BROWSER_ROOT}/patches/series"
check_only=false
[[ "${1:-}" == "--check" ]] && check_only=true

cd "${CHROMIUM_SRC}"

overridden=()
if [[ -d "${DANACO_NEXUS_1_BROWSER_ROOT}/overrides" ]]; then
  while IFS= read -r -d '' file; do
    overridden+=("${file#./}")
  done < <(cd "${DANACO_NEXUS_1_BROWSER_ROOT}/overrides" && find . -type f ! -name README.md -print0)
fi

# Strings rewritten by rebrand-strings.py are generated at apply time.
while IFS= read -r file; do
  overridden+=("${file}")
done < <(python3 "${DANACO_NEXUS_1_BROWSER_ROOT}/scripts/rebrand-strings.py" "${CHROMIUM_SRC}" --list)

is_overridden() {
  local candidate="$1" file
  for file in "${overridden[@]}"; do
    [[ "${file}" == "${candidate}" ]] && return 0
  done
  return 1
}

# Changed and new upstream files, excluding overrides.
mapfile -t changed < <(git status --porcelain=v1 --untracked-files=all -- . ':!nexus' |
  sed -E 's/^.{3}//; s/^"(.*)"$/\1/')
unassigned=()
declare -A files_by_patch=()
for file in "${changed[@]}"; do
  is_overridden "${file}" && continue
  owner=""
  while read -r name paths; do
    [[ -z "${name}" || "${name}" == \#* ]] && continue
    for prefix in ${paths}; do
      if [[ "${file}" == "${prefix}"* ]]; then
        owner="${name}"
        break 2
      fi
    done
  done < "${areas}"
  if [[ -z "${owner}" ]]; then
    unassigned+=("${file}")
  else
    files_by_patch["${owner}"]+="${file}"$'\n'
  fi
done

if [[ ${#unassigned[@]} -gt 0 ]]; then
  printf 'No patch area for:\n' >&2
  printf '  %s\n' "${unassigned[@]}" >&2
  exit 1
fi
${check_only} && exit 0

for name in "${!files_by_patch[@]}"; do
  mapfile -t files < <(printf '%s' "${files_by_patch[${name}]}" | sort -u)
  # New files enter the diff through intent-to-add, without staging their content. The diff is
  # taken against HEAD: `git apply --3way` stages what it applies, so a diff against the index
  # would be empty for those files.
  git add --intent-to-add -- "${files[@]}"
  git diff HEAD --no-color --no-ext-diff --full-index -- "${files[@]}" > "${DANACO_NEXUS_1_BROWSER_ROOT}/patches/${name}"
  if [[ ! -s "${DANACO_NEXUS_1_BROWSER_ROOT}/patches/${name}" ]]; then
    echo "empty diff for patches/${name}" >&2
    exit 1
  fi
  grep -qxF "${name}" "${series}" || echo "${name}" >> "${series}"
  echo "wrote patches/${name} (${#files[@]} files)"
done

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
