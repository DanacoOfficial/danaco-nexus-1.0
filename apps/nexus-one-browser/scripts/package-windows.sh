#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/package-windows.sh
# Responsibility:   Implements package-windows.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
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
# the certificate is optional (owner decision 79): without it the installer is written unsigned and
# Windows SmartScreen shows "unknown publisher". --require-signature turns a missing certificate
# into an error. The tag is written after the signature, the order the Chromium updater tooling
# uses, because tag_exe stores the tag as an extra certificate inside the PKCS#7 signature of the
# file and cannot tag a file without one. Without the certificate the metainstaller is therefore
# given a carrier signature: a throwaway self-signed certificate made for this run (subject "Nexus
# One - carrier of the tag, not a publisher signature"), which only gives the tag a place to live,
# is trusted by nobody and is replaced by the real signature as soon as the certificate is installed.
# The updater reads its tag from its own image without checking that signature.
# Needs: out/<variant>/{mini_installer.exe,UpdaterSetup.exe} (targets mini_installer and the
# updater metainstaller of that build), the host tag tool (target chrome/updater/tools:tag_exe,
# DANACO_NEXUS_1_TAG_TOOL, default out/linux-x64/tag_exe), and osslsigncode and openssl for the carrier
# signature when there is no certificate.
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
dest="$(realpath -m "${1:-${DANACO_NEXUS_1_BROWSER_ROOT}/../dist}")/windows"
out="${CHROMIUM_SRC}/out/${variant}"
tag_tool="${DANACO_NEXUS_1_TAG_TOOL:-${CHROMIUM_SRC}/out/linux-x64/tag_exe}"
appid='{8A4E2B91-5C3D-4F76-A1E8-6B9D0C2F4E37}'
tag="appguid=${appid}&appname=Nexus%20One&needsadmin=false&"

for file in "${out}/mini_installer.exe" "${out}/UpdaterSetup.exe"; do
  [[ -f "${file}" ]] || { echo "missing ${file}; build ${variant} first" >&2; exit 2; }
done
[[ -x "${tag_tool}" ]] || { echo "missing tag tool ${tag_tool}" >&2; exit 2; }

version="$(awk -F= '{v[$1]=$2} END {print v["MAJOR"]"."v["MINOR"]"."v["BUILD"]"."v["PATCH"]}' \
  "${DANACO_NEXUS_1_BROWSER_ROOT}/overrides/chrome/VERSION")"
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

# Signs the metainstaller with a throwaway self-signed certificate so that tag_exe can store the tag
# in it. The certificate and its key live in the work directory of this run and are never kept.
carrier_sign() {
  local source="$1" target="$2"
  openssl req -x509 -newkey rsa:3072 -nodes -keyout "${work}/carrier.key" -out "${work}/carrier.pem" -days 30 \
    -subj "/CN=Nexus One - carrier of the tag, not a publisher signature" \
    -addext "extendedKeyUsage=codeSigning" 2>/dev/null
  osslsigncode sign -certs "${work}/carrier.pem" -key "${work}/carrier.key" -n "Nexus One" -h sha256 \
    -in "${source}" -out "${target}" >/dev/null
}

sign_or_copy "${out}/mini_installer.exe" "${dest}/${installer}"
sign_or_copy "${out}/UpdaterSetup.exe" "${work}/UpdaterSetup.signed.exe"
rm -f "${dest}/${setup}"
if [[ "${updater_signed}" -eq 0 ]]; then
  # No certificate: the tag still needs a signature to live in.
  carrier_sign "${out}/UpdaterSetup.exe" "${work}/UpdaterSetup.signed.exe"
  echo "warning: ${setup} carries a throwaway signature for the tag only; it is not an Authenticode signature of a publisher" >&2
fi
"${tag_tool}" "--set-tag=${tag}" "--out=${dest}/${setup}" "${work}/UpdaterSetup.signed.exe" >/dev/null
[[ "$("${tag_tool}" --get-tag "${dest}/${setup}")" == "${tag}" ]] || {
  echo "tag of ${setup} does not read back" >&2
  exit 1
}

(cd "${dest}" && sha256sum "${installer}" "${setup}" >"SHA256SUMS-${variant}")
echo "${dest}/${installer}"
echo "${dest}/${setup}"
exit 0

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
