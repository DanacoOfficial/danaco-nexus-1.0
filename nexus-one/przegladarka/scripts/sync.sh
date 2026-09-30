#!/usr/bin/env bash
# Fetches the Chromium tree pinned in CHROMIUM_VERSION into ${CHROMIUM_SRC_PARENT}.
# Shallow checkout (--no-history) keeps the tree around 60 GB instead of 130 GB;
# GIT_CACHE_PATH must stay unset: cache mode mirrors every branch with full history.
# the pinned tag is all the overlay model needs.
set -euo pipefail
. "$(dirname "$0")/env.sh"

version="$(tr -d '[:space:]' < "${NEXUS_BROWSER_ROOT}/CHROMIUM_VERSION")"
commit="$(sed -n 's/^commit=//p' "${NEXUS_BROWSER_ROOT}/CHROMIUM_REVISION")"
# Comma-separated gclient target_os list; "linux,win" adds the Windows cross-build dependencies.
target_os="${NEXUS_TARGET_OS:-linux}"
target_os_list="\"${target_os//,/\", \"}\""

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
  --jobs "$(nproc)"

gclient runhooks --jobs "$(nproc)"

actual="$(git -C src rev-parse HEAD)"
if [[ "${actual}" != "${commit}" ]]; then
  echo "Checked out ${actual}, expected ${commit} for ${version}" >&2
  exit 1
fi
echo "Chromium ${version} (${actual}) ready in ${CHROMIUM_SRC}"
