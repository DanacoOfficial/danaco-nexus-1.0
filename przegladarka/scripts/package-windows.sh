#!/usr/bin/env bash
# Packages a Windows build of Nexus One (cross-built on this host, ADR-0039, ADR-0050).
# Usage: package-windows.sh [--require-signature] [--variant win-x64|win-arm64] [output dir]
# Reads out/<variant> of the Chromium tree (win-x64 by default) and writes to <output dir>/windows
# (default dist/windows):
#   NexusOne-<version>-<variant>.exe browser installer (mini_installer.exe), packed by publish-windows.sh
#   NexusOneSetup.exe                Nexus One Updater metainstaller tagged with the browser appid;
#                                    the one file users download, under a stable name
#                                    (NexusOneSetup-arm64.exe for win-arm64)
#   SHA256SUMS-<variant>             sums of both files
# win-arm64 is packaged the same way; publish-windows.sh publishes win-x64 only until the owner
# decides on the platforms of the first release (docs/adr/0057-first-release-platforms.md).
# Both files are signed with Authenticode when the certificate is installed (sign-windows.sh);
# --require-signature turns a missing certificate into an error. The tag is written after the
# signature, the order the Chromium updater tooling uses, because the tag is an extra certificate
# appended to the signed file. Without the certificate the installer is written unsigned, the tag
# is skipped with a warning and NexusOneSetup.exe is not written (an untagged metainstaller would
# not install the browser); test machines use the full installer.
# Needs: out/<variant>/{mini_installer.exe,UpdaterSetup.exe} (targets mini_installer and the
# updater metainstaller of that build) and the host tag tool (target chrome/updater/tools:tag_exe,
# NEXUS_TAG_TOOL, default out/linux-x64/tag_exe).
set -euo pipefail
# shellcheck source=env.sh
. "$(dirname "$0")/env.sh"

require_signature=0
variant=win-x64
while [[ "${1:-}" == --* ]]; do
  case "$1" in
    --require-signature)
      require_signature=1
      shift
      ;;
    --variant)
      variant="${2:?--variant needs win-x64 or win-arm64}"
      shift 2
      ;;
    *)
      echo "unknown option $1" >&2
      exit 2
      ;;
  esac
done
case "${variant}" in
  win-x64) setup=NexusOneSetup.exe ;;
  win-arm64) setup=NexusOneSetup-arm64.exe ;;
  *) echo "unknown variant ${variant}" >&2; exit 2 ;;
esac
dest="$(realpath -m "${1:-${NEXUS_BROWSER_ROOT}/../dist}")/windows"
out="${CHROMIUM_SRC}/out/${variant}"
tag_tool="${NEXUS_TAG_TOOL:-${CHROMIUM_SRC}/out/linux-x64/tag_exe}"
appid='{8A4E2B91-5C3D-4F76-A1E8-6B9D0C2F4E37}'
tag="appguid=${appid}&appname=Nexus%20One&needsadmin=false&"

for file in "${out}/mini_installer.exe" "${out}/UpdaterSetup.exe"; do
  [[ -f "${file}" ]] || { echo "missing ${file}; build ${variant} first" >&2; exit 2; }
done
[[ -x "${tag_tool}" ]] || { echo "missing tag tool ${tag_tool}" >&2; exit 2; }

version="$(awk -F= '{v[$1]=$2} END {print v["MAJOR"]"."v["MINOR"]"."v["BUILD"]"."v["PATCH"]}' \
  "${NEXUS_BROWSER_ROOT}/overrides/chrome/VERSION")"
installer="NexusOne-${version}-${variant}.exe"

work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
mkdir -p "${dest}"

updater_signed=1

# Writes the signed file to the target; without an installed certificate it copies the file
# unsigned unless a signature is required, and clears updater_signed.
sign_or_copy() {
  local source="$1" target="$2" status=0
  "$(dirname "$0")/sign-windows.sh" "${source}" "${target}" >&2 || status=$?
  if [[ ${status} -eq 3 && ${require_signature} -eq 0 ]]; then
    echo "warning: ${target##*/} is not signed (no Authenticode certificate)" >&2
    cp "${source}" "${target}"
    updater_signed=0
  elif [[ ${status} -ne 0 ]]; then
    exit "${status}"
  fi
}

sign_or_copy "${out}/mini_installer.exe" "${dest}/${installer}"
sign_or_copy "${out}/UpdaterSetup.exe" "${work}/UpdaterSetup.signed.exe"
rm -f "${dest}/${setup}"
if [[ "${updater_signed}" -eq 1 ]]; then
  "${tag_tool}" "--set-tag=${tag}" "--out=${dest}/${setup}" "${work}/UpdaterSetup.signed.exe" >/dev/null
  [[ "$("${tag_tool}" --get-tag "${dest}/${setup}")" == "${tag}" ]] || {
    echo "tag of ${setup} does not read back" >&2
    exit 1
  }
else
  # The tag is an extra certificate appended to a signed file, so tag_exe cannot tag an unsigned
  # one, and an untagged metainstaller would install the updater without the browser.
  echo "warning: ${setup} was not written: the metainstaller cannot be tagged without an Authenticode certificate" >&2
fi

sums=("${installer}")
[[ -f "${dest}/${setup}" ]] && sums+=("${setup}")
(cd "${dest}" && sha256sum "${sums[@]}" >"SHA256SUMS-${variant}")
echo "${dest}/${installer}"
[[ -f "${dest}/${setup}" ]] && echo "${dest}/${setup}"
exit 0
