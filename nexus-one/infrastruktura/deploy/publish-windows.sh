#!/usr/bin/env bash
# Publishes a Windows build of Nexus One for the Nexus One Updater (ADR-0050): the browser
# installer packed as a CRX3 archive in <repository>/windows/ and its entry in
# <repository>/releases.json, which the update servers read (RELEASES_FILE) and reload on SIGHUP.
#
# Usage: publish-windows.sh <mini_installer.exe> <version> [repository dir]
#   default repository: <workspace>/dist/repo (served at <update URL>/repo/)
# Needs: the CRX3 tool of the Chromium tree (out/linux-x64/crx3_build_action) and the release
# key /danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/crx-wydania.der (group admin).
set -euo pipefail

workspace="$(cd "$(dirname "$0")/../.." && pwd)"
installer="$(realpath "${1:?installer}")"
version="${2:?version}"
repo="$(realpath -m "${3:-${workspace}/dist/repo}")"
crx_tool="${workspace}/chromium/src/out/linux-x64/crx3_build_action"
key=/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/crx-wydania.der
appid='{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}'
base_url='https://api.danaco-nexus.pl/nexus-one2/update/repo'
name="nexus-one-${version}-win-x64.crx3"

[[ "${version}" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || {
  echo "bad version ${version}" >&2
  exit 2
}
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
cp "${installer}" "${work}/mini_installer.exe"
(cd "${work}" && zip -q -X payload.zip mini_installer.exe)
mkdir -p "${repo}/windows"
"${crx_tool}" "${repo}/windows/${name}" "${work}/payload.zip" "${key}"

python3 - "${repo}/releases.json" "${repo}/windows/${name}" "${version}" "${appid}" \
  "${base_url}/windows/${name}" <<'PY'
import hashlib, json, pathlib, sys

catalog, crx, version, appid, url = sys.argv[1:]
data = pathlib.Path(crx).read_bytes()
path = pathlib.Path(catalog)
releases = json.loads(path.read_text()) if path.exists() else []
# One entry per version and platform; a re-published version replaces its entry.
releases = [r for r in releases
            if not (r['appid'] == appid and r['version'] == version and r['platform'] == 'win')]
releases.append({
    'appid': appid,
    'version': version,
    'channel': 'stable',
    'platform': 'win',
    'arch': 'x64',
    'full': {'url': url, 'sha256': hashlib.sha256(data).hexdigest(), 'size': len(data)},
    # Per-user install without starting the browser; the updater runs it in the background.
    'installer': {'path': 'mini_installer.exe', 'arguments': '--do-not-launch-chrome'},
})
path.write_text(json.dumps(releases, indent=2) + '\n')
print(f'{len(releases)} release(s) in {path}')
PY

# The update servers of both stages read the same catalog.
for stage in przedsionek produkcja; do
  /usr/bin/sg docker -c "docker kill -s HUP nexus-one-${stage}-update-server-1" >/dev/null 2>&1 ||
    true
done
echo "published ${name}"
