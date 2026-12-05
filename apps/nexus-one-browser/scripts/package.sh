#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/package.sh
# Responsibility:   Implements package.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Packages a Linux build of Nexus One.
# Usage: package.sh <variant> [output dir]
#   variant: linux-x64 or linux-arm64 (out/<variant> must be built with build.sh).
# Writes nexus-one-<version>-<arch>.tar.xz and nexus-one_<version>_<arch>.deb with SHA-256 sums.
# Windows packages come from package-windows.sh, macOS ones from package-macos.sh (on a Mac) and
# Android ones from package-android.sh. There is no AppImage (ADR-0052): Linux is distributed as
# .deb and .rpm from signed repositories and as .tar.xz. linux-arm64 is packaged like linux-x64; it
# is a cross-build that needs the arm64 sysroot (DANACO_NEXUS_1_TARGET_CPU=x64,arm64 in sync.sh) and is
# published only after the owner's decision on the first release
# (docs/adr/0057-first-release-platforms.md).
set -euo pipefail
. "$(dirname "$0")/env.sh"

variant="${1:?usage: package.sh <variant> [output dir]}"
dest="$(realpath -m "${2:-${DANACO_NEXUS_1_BROWSER_ROOT}/../dist}")"
case "${variant}" in
  linux-x64*) arch=amd64 ;;
  linux-arm64*) arch=arm64 ;;
  *) echo "package.sh packages Linux variants only: ${variant}" >&2; exit 2 ;;
esac

out="${CHROMIUM_SRC}/out/${variant}"
[[ -x "${out}/chrome" ]] || { echo "missing ${out}/chrome; run build.sh ${variant}" >&2; exit 2; }
# Product version: Chromium's MAJOR.MINOR.BUILD with the Nexus PATCH (overrides/chrome/VERSION).
version="$(awk -F= '{v[$1]=$2} END {print v["MAJOR"]"."v["MINOR"]"."v["BUILD"]"."v["PATCH"]}' \
  "${DANACO_NEXUS_1_BROWSER_ROOT}/overrides/chrome/VERSION")"

# The browser's resource pack must be newer than the built WebUI pages, or the package ships stale
# pages (the chrome target was not rebuilt after `pnpm -C webui build`).
newest_page="$(find "${DANACO_NEXUS_1_BROWSER_ROOT}/webui/dist" -type f -printf '%T@\n' | sort -n | tail -n 1)"
pack_time="$(stat -c '%Y' "${out}/resources.pak")"
if [[ -n "${newest_page}" && "${pack_time}" -lt "${newest_page%.*}" ]]; then
  echo "${out}/resources.pak is older than webui/dist; rebuild the chrome target first" >&2
  exit 3
fi

work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
app="${work}/pkgroot/opt/nexus-one"
mkdir -p "${app}" "${dest}"

# Runtime files of the browser (the list chrome/installer/linux ships).
files=(chrome chrome_crashpad_handler chrome_sandbox icudtl.dat v8_context_snapshot.bin
  chrome_100_percent.pak chrome_200_percent.pak resources.pak libEGL.so libGLESv2.so
  libvk_swiftshader.so libvulkan.so.1 vk_swiftshader_icd.json)
for file in "${files[@]}"; do
  [[ -e "${out}/${file}" ]] && cp -a "${out}/${file}" "${app}/"
done
mkdir -p "${app}/locales"
cp -a "${out}"/locales/*.pak "${app}/locales/"
# Component builds (testing variants) also need their shared libraries.
compgen -G "${out}/*.so" > /dev/null && cp -a "${out}"/*.so "${app}/"
mv "${app}/chrome" "${app}/nexus-one"
# The setuid helper is a separate target (chrome_sandbox); release builds include it.
if [[ -e "${app}/chrome_sandbox" ]]; then
  mv "${app}/chrome_sandbox" "${app}/chrome-sandbox"
else
  echo "warning: ${out}/chrome_sandbox not built; the package relies on user namespaces" >&2
fi

mkdir -p "${work}/pkgroot/usr/bin" "${work}/pkgroot/usr/share/applications"
ln -s /opt/nexus-one/nexus-one "${work}/pkgroot/usr/bin/nexus-one"
cp "${DANACO_NEXUS_1_BROWSER_ROOT}/build/linux/nexus-one.desktop" "${work}/pkgroot/usr/share/applications/"
for size in 16 24 32 48 64 128 256; do
  icon="${CHROMIUM_SRC}/chrome/app/theme/chromium/product_logo_${size}.png"
  target="${work}/pkgroot/usr/share/icons/hicolor/${size}x${size}/apps"
  [[ -f "${icon}" ]] && mkdir -p "${target}" && cp "${icon}" "${target}/nexus-one.png"
done

# Build outputs are group-writable; installed files must not be.
chmod -R go-w "${work}/pkgroot"
for file in "${files[@]}"; do
  [[ "${file}" == chrome_sandbox || -e "${out}/${file}" ]] && continue
  echo "warning: ${out}/${file} missing" >&2
done

tarball="${dest}/nexus-one-${version}-${arch}.tar.xz"
tar -C "${work}/pkgroot/opt" -cJf "${tarball}" nexus-one

# RPM from the same tree, before the Debian control files join it.
rpm_arch="$([[ "${arch}" == amd64 ]] && echo x86_64 || echo aarch64)"
rpm=""
if command -v rpmbuild > /dev/null; then
  mkdir -p "${work}/rpm"
  sed -e "s/@VERSION@/${version}/" "${DANACO_NEXUS_1_BROWSER_ROOT}/build/linux/nexus-one.spec.in" \
    > "${work}/rpm/nexus-one.spec"
  rpmbuild -bb --quiet --target "${rpm_arch}" \
    --define "_topdir ${work}/rpm" --define "staged ${work}/pkgroot" \
    "${work}/rpm/nexus-one.spec" > /dev/null
  rpm="${dest}/nexus-one-${version}-1.${rpm_arch}.rpm"
  cp "${work}/rpm/RPMS/${rpm_arch}/$(basename "${rpm}")" "${rpm}"
else
  echo "warning: rpmbuild missing; no .rpm" >&2
fi

mkdir -p "${work}/pkgroot/DEBIAN"
sed -e "s/@VERSION@/${version}/" -e "s/@ARCH@/${arch}/" \
  "${DANACO_NEXUS_1_BROWSER_ROOT}/build/linux/control.in" > "${work}/pkgroot/DEBIAN/control"
install -m 0755 "${DANACO_NEXUS_1_BROWSER_ROOT}/build/linux/postinst" "${work}/pkgroot/DEBIAN/postinst"
install -m 0755 "${DANACO_NEXUS_1_BROWSER_ROOT}/build/linux/prerm" "${work}/pkgroot/DEBIAN/prerm"
deb="${dest}/nexus-one_${version}_${arch}.deb"
dpkg-deb --root-owner-group --build "${work}/pkgroot" "${deb}" > /dev/null

(cd "${dest}" && sha256sum "$(basename "${tarball}")" "$(basename "${deb}")" \
  ${rpm:+"$(basename "${rpm}")"} > "SHA256SUMS-${arch}")
echo "${tarball}"
echo "${deb}"
[[ -z "${rpm}" ]] || echo "${rpm}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
