#!/usr/bin/env bash
# Packages a Windows build of Nexus One (cross-built on this host, ADR-0039, ADR-0050).
# Usage: package-windows.sh [--require-signature] [output dir]
# Reads out/win-x64 of the Chromium tree and writes to <output dir>/windows (default dist/windows):
#   NexusOne-<version>-win-x64.exe   browser installer (mini_installer.exe), packed by publish-windows.sh
#   NexusOneSetup.exe                Nexus One Updater metainstaller tagged with the browser appid;
#                                    the one file users download, under a stable name
#   SHA256SUMS-win-x64               sums of both files
# Both files are signed with Authenticode when the certificate is installed (sign-windows.sh);
# --require-signature turns a missing certificate into an error. The tag is written after the
# signature, the order the Chromium updater tooling uses, because the tag is an extra certificate
# appended to the signed file.
# Needs: out/win-x64/{mini_installer.exe,UpdaterSetup.exe} (targets mini_installer and the
# updater metainstaller of the win-x64 build) and the host tag tool (target chrome/updater/tools:tag_exe,
# NEXUS_TAG_TOOL, default out/linux-x64/tag_exe).
set -euo pipefail
# shellcheck source=env.sh
. "$(dirname "$0")/env.sh"

require_signature=0
if [[ "${1:-}" == --require-signature ]]; then
  require_signature=1
  shift
fi
dest="$(realpath -m "${1:-${NEXUS_BROWSER_ROOT}/../dist}")/windows"
out="${CHROMIUM_SRC}/out/win-x64"
tag_tool="${NEXUS_TAG_TOOL:-${CHROMIUM_SRC}/out/linux-x64/tag_exe}"
appid='{8A4E2B91-5C3D-4F76-A1E8-6B9D0C2F4E37}'
tag="appguid=${appid}&appname=Nexus%20One&needsadmin=false&"

for file in "${out}/mini_installer.exe" "${out}/UpdaterSetup.exe"; do
  [[ -f "${file}" ]] || { echo "missing ${file}; build win-x64 first" >&2; exit 2; }
done
[[ -x "${tag_tool}" ]] || { echo "missing tag tool ${tag_tool}" >&2; exit 2; }

version="$(awk -F= '{v[$1]=$2} END {print v["MAJOR"]"."v["MINOR"]"."v["BUILD"]"."v["PATCH"]}' \
  "${NEXUS_BROWSER_ROOT}/overrides/chrome/VERSION")"
installer="NexusOne-${version}-win-x64.exe"
setup=NexusOneSetup.exe

work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
mkdir -p "${dest}"

# Writes the signed file to the target; without an installed certificate it copies the file
# unsigned unless a signature is required.
sign_or_copy() {
  local source="$1" target="$2" status=0
  "$(dirname "$0")/sign-windows.sh" "${source}" "${target}" >&2 || status=$?
  if [[ ${status} -eq 3 && ${require_signature} -eq 0 ]]; then
    echo "warning: ${target##*/} is not signed (no Authenticode certificate)" >&2
    cp "${source}" "${target}"
  elif [[ ${status} -ne 0 ]]; then
    exit "${status}"
  fi
}

sign_or_copy "${out}/mini_installer.exe" "${dest}/${installer}"
sign_or_copy "${out}/UpdaterSetup.exe" "${work}/UpdaterSetup.signed.exe"
"${tag_tool}" "--set-tag=${tag}" "--out=${dest}/${setup}" "${work}/UpdaterSetup.signed.exe" >/dev/null
[[ "$("${tag_tool}" --get-tag "${dest}/${setup}")" == "${tag}" ]] || {
  echo "tag of ${setup} does not read back" >&2
  exit 1
}

(cd "${dest}" && sha256sum "${installer}" "${setup}" >SHA256SUMS-win-x64)
echo "${dest}/${installer}"
echo "${dest}/${setup}"
