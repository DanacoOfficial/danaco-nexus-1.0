#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-one-stack/scripts/publish-windows.sh
# Responsibility:   Implements publish-windows.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Publishes a Windows build of Nexus One (ADR-0050) from the output of przegladarka/scripts/package-windows.sh.
#
# Usage: publish-windows.sh <staging|production> <windows dir> [repository dir]
# The former stage names przedsionek and produkcja are accepted as well.
# Release order: staging first (the update check of a test machine), then production.
#
# One layout, read by the update servers of both stages (stos/compose.yaml). Both stages serve the same
# repository directory, so each stage has its own subdirectory and a build tested on staging never
# replaces what production serves:
#   <repository>/windows/<stage>/           the CRX3 package of the installer (what the updater downloads),
#                                           the full installer, NexusOneSetup.exe and SHA256SUMS-win-x64
#                                           of the stage, at <update URL>/repo/windows/<stage>/
#   <repository>/windows/<former name>      symbolic link to <stage>: addresses published under przedsionek or
#                                           produkcja keep working
#   <repository>/windows/                   NexusOneSetup.exe and SHA256SUMS-win-x64, the stable download
#                                           address: a copy written on production only
#   <stage data>/update/releases.json       Omaha catalog of the stage (RELEASES_FILE), reloaded on SIGHUP
#   <repository>/wydania.json               download manifest for the product page, written on production
#                                           only; copy it to nexus-home strona/download/nexus-one.json
# Linux is not in the Omaha catalog: publish-packages.sh covers apt, dnf and the archive.
#
# Needs (osslsigncode is optional: it only checks the signatures for the warning): the CRX3 tool of the Chromium tree (DANACO_NEXUS_1_CRX_TOOL, default out/linux-x64/crx3_build_action),
# the release key $DANACO_NEXUS_1_SECRETS_DIR/nexus-one/crx-wydania.der (group danaco-official), zip, python3.
set -euo pipefail

workspace="$(cd "$(dirname "$0")/../.." && pwd)"
project=${DANACO_NEXUS_1_PROJECT_DIR:?ustaw DANACO_NEXUS_1_PROJECT_DIR}
stage_arg="${1:?stage: staging or production (the former przedsionek or produkcja is accepted too)}"
windows_dir="$(realpath "${2:?directory with the output of package-windows.sh}")"
repo="$(realpath -m "${3:-${DANACO_NEXUS_1_ONE_REPO_DIR:-${project}/releases/nexus-one/repo}}")"
crx_tool="${DANACO_NEXUS_1_CRX_TOOL:-${project}/build/nexus-one/chromium/src/out/linux-x64/crx3_build_action}"
key=${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}/nexus-one/crx-wydania.der
appid='{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}'
public_base='https://api.danaco-nexus.pl/nexus-one2/update/repo'

# stage is the canonical name (directory, URL, container); stage_legacy is the former Polish name that older
# catalogs, manifests and containers may still carry.
case "${stage_arg}" in
  staging | przedsionek)
    stage=staging
    stage_legacy=przedsionek
    data_dir="${project}/environments/staging/nexus-one/data"
    stage_base='https://test.danaco-nexus.pl/nexus-one2/update/repo'
    ;;
  production | produkcja)
    stage=production
    stage_legacy=produkcja
    data_dir="${project}/environments/production/nexus-one/data"
    stage_base="${public_base}"
    ;;
  *)
    echo "unknown stage ${stage_arg}" >&2
    exit 2
    ;;
esac

shopt -s nullglob
installers=("${windows_dir}"/NexusOne-*-win-x64.exe)
[[ ${#installers[@]} -eq 1 ]] || {
  echo "expected one NexusOne-<version>-win-x64.exe in ${windows_dir}" >&2
  exit 2
}
installer="${installers[0]}"
setup="${windows_dir}/NexusOneSetup.exe"
# package-windows.sh always writes the metainstaller (owner decision 79); a directory without it comes
# from an older packaging run.
[[ -f "${setup}" ]] || {
  echo "missing ${setup}; run package-windows.sh again" >&2
  exit 2
}
# Publishing without an Authenticode signature is allowed on both stages (decision 79), with a warning in
# the log: Windows SmartScreen then shows "unknown publisher". The metainstaller of an unsigned run carries
# only a throwaway signature for its tag, which no CA vouches for, so the check fails for it too.
if command -v osslsigncode >/dev/null 2>&1; then
  for file in "${installer}" "${setup}"; do
    osslsigncode verify -in "${file}" >/dev/null 2>&1 ||
      echo "warning: ${file##*/} has no Authenticode signature trusted by a public CA; publishing it unsigned" >&2
  done
else
  echo "warning: osslsigncode is missing; the Authenticode signatures are not checked" >&2
fi
version="$(basename "${installer}" | sed -E 's/^NexusOne-([0-9.]+)-win-x64\.exe$/\1/')"
[[ "${version}" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || {
  echo "bad version in the installer name: ${version}" >&2
  exit 2
}
crx_name="nexus-one-${version}-win-x64.crx3"

work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
cp "${installer}" "${work}/mini_installer.exe"
(cd "${work}" && zip -q -X payload.zip mini_installer.exe)

stage_dir="${repo}/windows/${stage}"
legacy_dir="${repo}/windows/${stage_legacy}"
# A directory published under the former name becomes the canonical one; the former name stays as a link.
if [[ -d "${legacy_dir}" && ! -L "${legacy_dir}" && ! -e "${stage_dir}" ]]; then
  mv "${legacy_dir}" "${stage_dir}"
fi
mkdir -p "${stage_dir}"
[[ -e "${legacy_dir}" || -L "${legacy_dir}" ]] || ln -s "${stage}" "${legacy_dir}"
"${crx_tool}" "${stage_dir}/${crx_name}" "${work}/payload.zip" "${key}"
cp -f "${installer}" "${windows_dir}/SHA256SUMS-win-x64" "${stage_dir}/"
cp -f "${setup}" "${stage_dir}/"

python3 "${workspace}/infrastruktura/deploy/katalog-wydan.py" omaha \
  --catalog "${data_dir}/update/releases.json" --version "${version}" --appid "${appid}" \
  --crx "${stage_dir}/${crx_name}" --url "${stage_base}/windows/${stage}/${crx_name}"

if [[ "${stage}" == production ]]; then
  cp -f "${setup}" "${windows_dir}/SHA256SUMS-win-x64" "${repo}/windows/"
  notes=()
  [[ -f "${workspace}/docs/wydania/${version}.md" ]] && notes=(--notes "${workspace}/docs/wydania/${version}.md")
  python3 "${workspace}/infrastruktura/deploy/katalog-wydan.py" strona \
    --manifest "${repo}/wydania.json" --version "${version}" --date "$(date -u +%F)" "${notes[@]}" \
    --file "windows,x64,metainstalator,${repo}/windows/NexusOneSetup.exe,${public_base}/windows/NexusOneSetup.exe" \
    --file "windows,x64,instalator,${stage_dir}/$(basename "${installer}"),${public_base}/windows/${stage}/$(basename "${installer}")"
fi

# The container is nexus-one-<staging|production>-update-server-1; the former Polish name serves until stack.sh migrates.
/usr/bin/sg docker -c "docker kill -s HUP nexus-one-${stage}-update-server-1 || docker kill -s HUP nexus-one-${stage_legacy}-update-server-1" >/dev/null 2>&1 ||
  echo "warning: the update server of ${stage} was not signalled; restart danaco-nexus-one@${stage} to load the catalog" >&2
echo "published ${crx_name} to ${stage}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
