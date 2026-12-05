#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/package-android.sh
# Responsibility:   Implements package-android.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Signs the Android build of Nexus One: the APK for the update server and the AAB for Google Play
# (docs/android-plan.md, stage C).
# Usage: package-android.sh [--require-signature] <variant> [output dir]
#   variant: android-arm64 or android-x64; out/<variant> of the Chromium tree must be built with
#            build.sh <variant> chrome_public_apk chrome_public_bundle
# Writes <output dir>/android/ (default dist/android):
#   NexusOne-<version>-<variant>.apk   v2/v3 signature of the release key (apksigner), the file of
#                                      the update server and of the first installation by hand
#   NexusOne-<version>-<variant>.aab   signature of the upload key (jarsigner), the file of Google
#                                      Play; Play App Signing re-signs what users install
#   SHA256SUMS-<variant>               sums of both files
# The two keys differ on purpose: an APK of the update server and an app installed from Play carry
# different certificates, so one cannot update the other. The certificate of Play App Signing (from
# Play Console) and the one of the release key both go to the assetlinks.json of the issuer, so the
# sign-in returns to the app from either source (docs/android-plan.md).
#
# Keystores are PKCS#12 or JKS files with one key; their passwords are files. Paths come from the
# environment, never from the command line:
#   DANACO_NEXUS_1_ONE_ANDROID_APK_KEYSTORE            default <secrets>/android-apk.p12
#   DANACO_NEXUS_1_ONE_ANDROID_APK_PASSWORD_FILE       default <secrets>/android-apk-haslo
#   DANACO_NEXUS_1_ONE_ANDROID_UPLOAD_KEYSTORE         default <secrets>/android-upload.p12
#   DANACO_NEXUS_1_ONE_ANDROID_UPLOAD_PASSWORD_FILE    default <secrets>/android-upload-haslo
# <secrets> is $DANACO_NEXUS_1_SECRETS_DIR/nexus-one. Both keys use the alias "nexusone".
# Without the keystores the files are copied unsigned unless --require-signature turns that into
# exit status 3. Keys are generated once with keytool on the production server (docs/android-plan.md).
set -euo pipefail
# shellcheck source=env.sh
. "$(dirname "$0")/env.sh"

require_signature=0
if [[ "${1:-}" == --require-signature ]]; then
  require_signature=1
  shift
fi
variant="${1:?usage: package-android.sh [--require-signature] <variant> [output dir]}"
case "${variant}" in
  android-arm64 | android-x64) ;;
  *) echo "package-android.sh packages Android variants only: ${variant}" >&2; exit 2 ;;
esac
dest="$(realpath -m "${2:-${DANACO_NEXUS_1_BROWSER_ROOT}/../dist}")/android"
out="${CHROMIUM_SRC}/out/${variant}/apks"
for file in "${out}/ChromePublic.apk" "${out}/ChromePublic.aab"; do
  [[ -f "${file}" ]] || { echo "missing ${file}; build ${variant} first" >&2; exit 2; }
done
version="$(awk -F= '{v[$1]=$2} END {print v["MAJOR"]"."v["MINOR"]"."v["BUILD"]"."v["PATCH"]}' \
  "${DANACO_NEXUS_1_BROWSER_ROOT}/overrides/chrome/VERSION")"

secrets=${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}/nexus-one
apk_keystore="${DANACO_NEXUS_1_ONE_ANDROID_APK_KEYSTORE:-${secrets}/android-apk.p12}"
apk_password="${DANACO_NEXUS_1_ONE_ANDROID_APK_PASSWORD_FILE:-${secrets}/android-apk-haslo}"
upload_keystore="${DANACO_NEXUS_1_ONE_ANDROID_UPLOAD_KEYSTORE:-${secrets}/android-upload.p12}"
upload_password="${DANACO_NEXUS_1_ONE_ANDROID_UPLOAD_PASSWORD_FILE:-${secrets}/android-upload-haslo}"
alias=nexusone

work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
mkdir -p "${dest}"
apk="${dest}/NexusOne-${version}-${variant}.apk"
aab="${dest}/NexusOne-${version}-${variant}.aab"

# Whether a keystore and its password file are readable; a missing one is an error only when a
# signature is required.
available() {
  if [[ -r "$1" && -r "$2" ]]; then
    return 0
  fi
  if [[ ${require_signature} -eq 1 ]]; then
    echo "keystore or its password file is not readable: $1" >&2
    exit 3
  fi
  return 1
}

if available "${apk_keystore}" "${apk_password}"; then
  # The build output is aligned; apksigner keeps the alignment and replaces the debug signature.
  apksigner sign --ks "${apk_keystore}" --ks-key-alias "${alias}" \
    --ks-pass "file:${apk_password}" --out "${apk}" "${out}/ChromePublic.apk"
  apksigner verify --min-sdk-version 29 "${apk}"
else
  echo "warning: ${apk##*/} is not signed (no release keystore)" >&2
  cp "${out}/ChromePublic.apk" "${apk}"
fi

if available "${upload_keystore}" "${upload_password}"; then
  cp "${out}/ChromePublic.aab" "${work}/bundle.aab"
  # The build signs with the debug key of the tree; the upload key replaces that signature.
  zip -q -d "${work}/bundle.aab" 'META-INF/*.SF' 'META-INF/*.RSA' 'META-INF/*.DSA' \
    'META-INF/*.EC' 'META-INF/MANIFEST.MF' || true
  jarsigner -keystore "${upload_keystore}" -storepass:file "${upload_password}" \
    -sigalg SHA256withRSA -digestalg SHA-256 -signedjar "${aab}" "${work}/bundle.aab" "${alias}"
  jarsigner -verify "${aab}" > /dev/null
else
  echo "warning: ${aab##*/} is not signed (no upload keystore)" >&2
  cp "${out}/ChromePublic.aab" "${aab}"
fi

(cd "${dest}" && sha256sum "${apk##*/}" "${aab##*/}" > "SHA256SUMS-${variant}")
echo "${apk}"
echo "${aab}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
