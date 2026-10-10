#!/usr/bin/env bash
# Publishes the Linux packages (.deb from przegladarka/scripts/package.sh) as an apt
# repository signed with the OpenPGP key of the Nexus One packages (ADR-0040, ADR-0046).
# The update servers serve it at <update URL>/repo/ (REPO_DIR in deploy/stos/compose.yaml).
#
# Usage: publish-packages.sh [packages dir] [repository dir]
#   defaults: <workspace>/dist (*.deb) and <workspace>/dist/repo
# Needs: dpkg-scanpackages (dpkg-dev), gpg, read access to
# /danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/gpg (group admin).
set -euo pipefail

workspace="$(cd "$(dirname "$0")/../.." && pwd)"
packages="$(realpath "${1:-${workspace}/dist}")"
repo="$(realpath -m "${2:-${workspace}/dist/repo}")"
keyring=/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/gpg
fingerprint="$(cat /danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/gpg-odcisk)"

shopt -s nullglob
debs=("${packages}"/*.deb)
[[ ${#debs[@]} -gt 0 ]] || {
  echo "no .deb in ${packages}" >&2
  exit 2
}

mkdir -p "${repo}/pool/main" "${repo}/dists/stable/main/binary-amd64"
cp -f "${debs[@]}" "${repo}/pool/main/"

cd "${repo}"
dpkg-scanpackages --multiversion pool/main >dists/stable/main/binary-amd64/Packages
gzip -9kf dists/stable/main/binary-amd64/Packages
# Release index (what apt-ftparchive release writes): checksums of every index file.
{
  echo "Origin: Danaco"
  echo "Label: Nexus One"
  echo "Suite: stable"
  echo "Codename: stable"
  echo "Date: $(LC_ALL=C date -u '+%a, %d %b %Y %H:%M:%S UTC')"
  echo "Architectures: amd64"
  echo "Components: main"
  echo "Description: Nexus One browser"
  for algorithm in MD5Sum:md5sum SHA256:sha256sum; do
    echo "${algorithm%%:*}:"
    for index in main/binary-amd64/Packages main/binary-amd64/Packages.gz; do
      printf ' %s %16d %s\n' "$("${algorithm#*:}" "dists/stable/${index}" | cut -d' ' -f1)" \
        "$(stat -c %s "dists/stable/${index}")" "${index}"
    done
  done
} >dists/stable/Release

# gpg writes lock files into its home: sign from a private copy of the keyring.
home="$(mktemp -d)"
trap 'rm -rf "${home}"' EXIT
cp -r "${keyring}/." "${home}/"
chmod 700 "${home}"
gpg=(gpg --homedir "${home}" --batch --yes --pinentry-mode loopback --passphrase '' --local-user "${fingerprint}")
"${gpg[@]}" --clearsign -o dists/stable/InRelease dists/stable/Release
"${gpg[@]}" --armor --detach-sign -o dists/stable/Release.gpg dists/stable/Release
"${gpg[@]}" --armor --export "${fingerprint}" >nexus-one.asc
"${gpg[@]}" --verify dists/stable/InRelease 2>/dev/null

# yum/dnf repository of the .rpm packages: signed packages, repodata signed by the same key.
rpms=("${packages}"/*.rpm)
if [[ ${#rpms[@]} -gt 0 ]]; then
  mkdir -p "${repo}/rpm"
  cp -f "${rpms[@]}" "${repo}/rpm/"
  for package in "${repo}"/rpm/*.rpm; do
    GNUPGHOME="${home}" rpmsign --addsign --define "_gpg_path ${home}" \
      --define "_openpgp_sign_id ${fingerprint}" --define "_gpg_name ${fingerprint}" \
      --define "_gpg_sign_cmd_extra_args --batch --pinentry-mode loopback --passphrase ''" \
      "${package}" >/dev/null
  done
  # createrepo_c is not packaged on this host; a Fedora container indexes the directory.
  /usr/bin/sg docker -c "docker run --rm -v '${repo}/rpm:/repo' fedora:latest sh -c \
    'dnf -y -q install createrepo_c > /dev/null && createrepo_c -q /repo && chown -R $(id -u):$(id -g) /repo'"
  "${gpg[@]}" --armor --detach-sign -o rpm/repodata/repomd.xml.asc rpm/repodata/repomd.xml
  cat >nexus-one.repo <<REPO
[nexus-one]
name=Nexus One
baseurl=https://api.danaco-nexus.pl/nexus-one2/update/repo/rpm
enabled=1
gpgcheck=1
repo_gpgcheck=1
gpgkey=https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.asc
REPO
fi

echo "published ${#debs[@]} .deb and ${#rpms[@]} .rpm package(s) to ${repo}"
