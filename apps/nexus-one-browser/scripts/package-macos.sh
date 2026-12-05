#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/package-macos.sh
# Responsibility:   Implements package-macos.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Packages a macOS build of Nexus One: signs it with the Developer ID certificate, has Apple
# notarize it and writes the .dmg (docs/adr/0056-macos-build-and-signing.md).
# Runs on a Mac or a macOS runner: codesign, notarytool and the DMG tools are macOS tools, and
# Chromium does not build for macOS on Linux (ADR-0040).
# Usage: package-macos.sh [--require-signature] <variant> [output dir]
#   variant: mac-arm64 or mac-x64; out/<variant> of the Chromium tree must be built with
#            build.sh <variant> chrome chrome/installer/mac
# Writes <output dir>/macos/NexusOne-<version>-<variant>.dmg and SHA256SUMS-<variant>.
# The signing is the one of Chromium (chrome/installer/mac/sign_chrome.py), which reads the
# product, bundle id and version from the build and signs every helper with its own entitlements.
#
# Secrets are files; their paths come from the environment, never from the command line:
#   DANACO_NEXUS_1_ONE_APPLE_P12                  Developer ID Application certificate with its key (PKCS#12)
#   DANACO_NEXUS_1_ONE_APPLE_P12_PASSWORD_FILE    the password of that file
#   DANACO_NEXUS_1_ONE_APPLE_NOTARY_KEY           App Store Connect API key (.p8) for notarytool
#   DANACO_NEXUS_1_ONE_APPLE_NOTARY_ENV           file with NOTARY_KEY_ID= and NOTARY_ISSUER_ID= lines
# Defaults are the files in $DANACO_NEXUS_1_SECRETS_DIR/nexus-one (apple-developer-id.p12,
# apple-developer-id-haslo, apple-notary.p8, apple-notary.env); a Mac copies them there or sets
# the variables. Without the certificate the disk image is signed ad hoc and runs on this Mac only;
# --require-signature turns the missing certificate into exit status 3. Without the notarization
# key the image is signed but not notarized, and Gatekeeper warns on other Macs.
#
# env.sh needs DANACO_NEXUS_1_CACHE_ROOT, DEPOT_TOOLS_DIR and CHROMIUM_SRC_PARENT pointing at directories
# of this Mac, as for build.sh.
set -euo pipefail
# shellcheck source=env.sh
. "$(dirname "$0")/env.sh"

require_signature=0
if [[ "${1:-}" == --require-signature ]]; then
  require_signature=1
  shift
fi
variant="${1:?usage: package-macos.sh [--require-signature] <variant> [output dir]}"
case "${variant}" in
  mac-arm64 | mac-x64) ;;
  *) echo "package-macos.sh packages macOS variants only: ${variant}" >&2; exit 2 ;;
esac
[[ "$(uname -s)" == Darwin ]] || { echo "package-macos.sh runs on macOS only" >&2; exit 2; }
dest_root="${2:-${DANACO_NEXUS_1_BROWSER_ROOT}/../dist}"
mkdir -p "${dest_root}"
dest="$(cd "${dest_root}" && pwd)/macos"

branding="${DANACO_NEXUS_1_BROWSER_ROOT}/overrides/chrome/app/theme/chromium/BRANDING"
product="$(sed -n 's/^PRODUCT_FULLNAME=//p' "${branding}")"
version="$(awk -F= '{v[$1]=$2} END {print v["MAJOR"]"."v["MINOR"]"."v["BUILD"]"."v["PATCH"]}' \
  "${DANACO_NEXUS_1_BROWSER_ROOT}/overrides/chrome/VERSION")"
out="${CHROMIUM_SRC}/out/${variant}"
packaging="${out}/${product} Packaging"
[[ -d "${out}/${product}.app" ]] || { echo "missing ${out}/${product}.app; run build.sh ${variant} chrome chrome/installer/mac" >&2; exit 2; }
[[ -f "${packaging}/sign_chrome.py" ]] || { echo "missing ${packaging}; build the target chrome/installer/mac" >&2; exit 2; }

secrets=${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}/nexus-one
p12="${DANACO_NEXUS_1_ONE_APPLE_P12:-${secrets}/apple-developer-id.p12}"
p12_password_file="${DANACO_NEXUS_1_ONE_APPLE_P12_PASSWORD_FILE:-${secrets}/apple-developer-id-haslo}"
notary_key="${DANACO_NEXUS_1_ONE_APPLE_NOTARY_KEY:-${secrets}/apple-notary.p8}"
notary_env="${DANACO_NEXUS_1_ONE_APPLE_NOTARY_ENV:-${secrets}/apple-notary.env}"

work="$(mktemp -d)"
keychain="${work}/signing.keychain-db"
cleanup() {
  security delete-keychain "${keychain}" > /dev/null 2>&1 || true
  rm -rf "${work}"
}
trap cleanup EXIT

sign_args=()
if [[ -r "${p12}" && -r "${p12_password_file}" ]]; then
  # A keychain of this run only; its password never leaves this shell.
  keychain_password="$(uuidgen)"
  security create-keychain -p "${keychain_password}" "${keychain}"
  security set-keychain-settings -lut 3600 "${keychain}"
  security unlock-keychain -p "${keychain_password}" "${keychain}"
  security import "${p12}" -P "$(cat "${p12_password_file}")" -f pkcs12 -k "${keychain}" \
    -T /usr/bin/codesign > /dev/null
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "${keychain_password}" \
    "${keychain}" > /dev/null
  # shellcheck disable=SC2046
  security list-keychains -d user -s "${keychain}" $(security list-keychains -d user | tr -d '"')
  identity="$(security find-identity -v -p codesigning "${keychain}" |
    sed -n 's/.*"\(Developer ID Application: .*\)"$/\1/p' | head -n 1)"
  [[ -n "${identity}" ]] || { echo "no Developer ID Application identity in ${p12}" >&2; exit 1; }
  sign_args=(--identity "${identity}")
  if [[ -r "${notary_key}" && -r "${notary_env}" ]]; then
    notary_key_id="$(sed -n 's/^NOTARY_KEY_ID=//p' "${notary_env}")"
    notary_issuer_id="$(sed -n 's/^NOTARY_ISSUER_ID=//p' "${notary_env}")"
    [[ -n "${notary_key_id}" && -n "${notary_issuer_id}" ]] ||
      { echo "${notary_env} needs NOTARY_KEY_ID= and NOTARY_ISSUER_ID=" >&2; exit 1; }
    sign_args+=(--notarize staple
      "--notary-arg=--key" "--notary-arg=${notary_key}"
      "--notary-arg=--key-id" "--notary-arg=${notary_key_id}"
      "--notary-arg=--issuer" "--notary-arg=${notary_issuer_id}")
  else
    echo "warning: no notarization key; the disk image is signed but not notarized" >&2
  fi
else
  if [[ ${require_signature} -eq 1 ]]; then
    echo "Developer ID certificate or its password file is not readable: ${p12}" >&2
    exit 3
  fi
  echo "warning: no Developer ID certificate; ad hoc signature, runs on this Mac only" >&2
  sign_args=(--identity - --development)
fi

signed="${work}/signed"
python3 "${packaging}/sign_chrome.py" --input "${out}" --output "${signed}" "${sign_args[@]}"

image="$(find "${signed}" -maxdepth 1 -name '*.dmg' | head -n 1)"
[[ -n "${image}" ]] || { echo "sign_chrome.py wrote no disk image to ${signed}" >&2; exit 1; }
mkdir -p "${dest}"
target="NexusOne-${version}-${variant}.dmg"
cp "${image}" "${dest}/${target}"
(cd "${dest}" && shasum -a 256 "${target}" > "SHA256SUMS-${variant}")
echo "${dest}/${target}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
