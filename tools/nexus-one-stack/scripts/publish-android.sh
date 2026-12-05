#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-one-stack/scripts/publish-android.sh
# Responsibility:   Implements publish-android.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Publishes an Android build of Nexus One (docs/android-plan.md) from the output of
# przegladarka/scripts/package-android.sh: the APK signed with the release key goes to the repository
# the update servers serve. The AAB is not published here: Google Play takes it from publish-play.sh.
#
# Usage: publish-android.sh [--wariant android-arm64|android-x64] [--sklep] <staging|production> <android dir> [repository dir]
# The former stage names przedsionek and produkcja are accepted as well.
# Release order: staging first (a test phone installs the APK from it), then production.
#
# The layout follows publish-windows.sh. Both stages serve the same repository directory, so each stage
# has its own subdirectory and a build tested on staging never replaces what production serves:
#   <repository>/android/<stage>/   the APK and SHA256SUMS-<variant> of the stage, at
#                                   <update URL>/repo/android/<stage>/
#   <repository>/android/<former name>  symbolic link to <stage>: addresses published under przedsionek or
#                                   produkcja keep working
#   <repository>/wydania.json       download manifest for the product page, written on production only;
#                                   copy it to nexus-home strona/download/nexus-one.json
# Android is not in the Omaha catalog: the browser is updated by Google Play, an APK installed by hand
# is replaced by hand. Only the android-arm64 build is listed in the manifest (the phones of users);
# android-x64 is for the emulator and stays in the directory of its stage.
#
# --sklep adds the Google Play page to the manifest (kind "sklep", an address without a file). Use it
# only after the owner has published the app in Play Console: the page links to a store entry that
# must exist.
#
# The APK of production must carry the certificate of the release key (android-apk.p12 of the secrets
# directory, the one package-android.sh signs with); an APK signed with the debug key of the Chromium
# tree, or with another key, is refused. staging accepts any valid signature and warns.
#
# Needs: apksigner and keytool, python3, read access to the release keystore and its password file
# (DANACO_NEXUS_1_ONE_ANDROID_APK_KEYSTORE, DANACO_NEXUS_1_ONE_ANDROID_APK_PASSWORD_FILE as in package-android.sh).
set -euo pipefail

workspace="$(cd "$(dirname "$0")/../.." && pwd)"
project=${DANACO_NEXUS_1_PROJECT_DIR:?ustaw DANACO_NEXUS_1_PROJECT_DIR}
secrets=${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}/nexus-one
public_base='https://api.danaco-nexus.pl/nexus-one2/update/repo'
store_page='https://play.google.com/store/apps/details?id=pl.danaco.nexusone'
alias=nexusone

variant=android-arm64
store=0
while [[ "${1:-}" == --* ]]; do
  case "$1" in
    --wariant)
      variant="${2:?--wariant needs android-arm64 or android-x64}"
      shift 2
      ;;
    --sklep)
      store=1
      shift
      ;;
    *)
      echo "unknown option $1" >&2
      exit 2
      ;;
  esac
done

stage_arg="${1:?stage: staging or production (the former przedsionek or produkcja is accepted too)}"
android_dir="$(realpath "${2:?directory with the output of package-android.sh}")"
repo="$(realpath -m "${3:-${DANACO_NEXUS_1_ONE_REPO_DIR:-${project}/releases/nexus-one/repo}}")"

# stage is the canonical name (directory, URL); stage_legacy is the former Polish name of the same stage.
case "${stage_arg}" in
  staging | przedsionek)
    stage=staging
    stage_legacy=przedsionek
    stage_base='https://test.danaco-nexus.pl/nexus-one2/update/repo'
    ;;
  production | produkcja)
    stage=production
    stage_legacy=produkcja
    stage_base="${public_base}"
    ;;
  *)
    echo "unknown stage ${stage_arg}" >&2
    exit 2
    ;;
esac
case "${variant}" in
  android-arm64)
    arch=arm64
    ;;
  android-x64)
    arch=x64
    ;;
  *)
    echo "unknown variant ${variant}" >&2
    exit 2
    ;;
esac
if [[ ${store} -eq 1 ]]; then
  [[ "${stage}" == production && "${variant}" == android-arm64 ]] || {
    echo "--sklep is for production and the android-arm64 build" >&2
    exit 2
  }
fi

shopt -s nullglob
apks=("${android_dir}"/NexusOne-*-"${variant}".apk)
[[ ${#apks[@]} -eq 1 ]] || {
  echo "expected one NexusOne-<version>-${variant}.apk in ${android_dir}" >&2
  exit 2
}
apk="${apks[0]}"
version="$(basename "${apk}" | sed -E "s/^NexusOne-([0-9.]+)-${variant}\.apk\$/\1/")"
[[ "${version}" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || {
  echo "bad version in the APK name: ${version}" >&2
  exit 2
}
sums="${android_dir}/SHA256SUMS-${variant}"
[[ -f "${sums}" ]] || {
  echo "missing ${sums}; run package-android.sh first" >&2
  exit 2
}
# The sums were written when the file was packaged: a changed file stops here.
(cd "${android_dir}" && sha256sum --check --ignore-missing --quiet "${sums##*/}") || {
  echo "${apk##*/} does not match ${sums##*/}" >&2
  exit 2
}

# The APK must be validly signed (v2/v3, minimum SDK of the browser) by someone; whose certificate it is
# decides about production.
signature="$(apksigner verify --min-sdk-version 29 --print-certs "${apk}")" || {
  echo "${apk##*/} has no valid signature" >&2
  exit 3
}
apk_certificate="$(sed -n 's/^Signer #1 certificate SHA-256 digest: //p' <<<"${signature}" | head -n 1)"
[[ -n "${apk_certificate}" ]] || {
  echo "no signer certificate in ${apk##*/}" >&2
  exit 3
}
keystore="${DANACO_NEXUS_1_ONE_ANDROID_APK_KEYSTORE:-${secrets}/android-apk.p12}"
password="${DANACO_NEXUS_1_ONE_ANDROID_APK_PASSWORD_FILE:-${secrets}/android-apk-haslo}"
release_certificate=
if [[ -r "${keystore}" && -r "${password}" ]]; then
  # A keytool error (wrong alias or password) leaves the fingerprint empty, which the checks below treat as unreadable.
  release_certificate="$(keytool -list -keystore "${keystore}" -storepass:file "${password}" -alias "${alias}" 2>/dev/null |
    sed -n 's/^Certificate fingerprint (SHA-256): //p' | tr -d ':' | tr 'A-F' 'a-f' || true)"
fi
if [[ -z "${release_certificate}" ]]; then
  [[ "${stage}" == staging ]] || {
    echo "the release keystore is not readable (${keystore}); production needs to compare the certificate" >&2
    exit 3
  }
  echo "warning: the release keystore is not readable; the certificate of ${apk##*/} is not compared" >&2
elif [[ "${apk_certificate}" != "${release_certificate}" ]]; then
  [[ "${stage}" == staging ]] || {
    echo "${apk##*/} is not signed with the release key (production publishes only that)" >&2
    exit 3
  }
  echo "warning: ${apk##*/} is not signed with the release key; a phone cannot update it to the release build" >&2
fi

stage_dir="${repo}/android/${stage}"
legacy_dir="${repo}/android/${stage_legacy}"
# A directory published under the former name becomes the canonical one; the former name stays as a link.
if [[ -d "${legacy_dir}" && ! -L "${legacy_dir}" && ! -e "${stage_dir}" ]]; then
  mv "${legacy_dir}" "${stage_dir}"
fi
mkdir -p "${stage_dir}"
[[ -e "${legacy_dir}" || -L "${legacy_dir}" ]] || ln -s "${stage}" "${legacy_dir}"
cp -f "${apk}" "${stage_dir}/"
# The sums of the stage list only the file the stage serves (the packaging sums also name the AAB, which stays out).
(cd "${stage_dir}" && sha256sum "${apk##*/}" >"SHA256SUMS-${variant}")

if [[ "${stage}" == production && "${variant}" == android-arm64 ]]; then
  notes=()
  [[ -f "${workspace}/docs/wydania/${version}.md" ]] && notes=(--notes "${workspace}/docs/wydania/${version}.md")
  links=()
  [[ ${store} -eq 0 ]] || links=(--link "android,${arch},sklep,${store_page}")
  python3 "${workspace}/infrastruktura/deploy/katalog-wydan.py" strona \
    --manifest "${repo}/wydania.json" --version "${version}" --date "$(date -u +%F)" "${notes[@]}" \
    --file "android,${arch},apk,${stage_dir}/${apk##*/},${stage_base}/android/${stage}/${apk##*/}" "${links[@]}"
fi

echo "published ${apk##*/} to ${stage}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
