# shellcheck shell=bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Environment for Chromium tooling. Sourced by every script in this directory.
# depot_tools writes caches under $HOME by default; the home directory on the
# build hosts is read-only for new entries, so every cache is redirected.
NEXUS_BROWSER_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NEXUS_WORKSPACE_ROOT="$(cd "${NEXUS_BROWSER_ROOT}/.." && pwd)"
: "${NEXUS_CACHE_ROOT:=${XDG_CACHE_HOME:-/danaco-nexus/danaco-cache/accounts/${USER}}/nexus-one}"
: "${DEPOT_TOOLS_DIR:=/danaco-nexus/danaco-programs/code/chromium/depot_tools}"
# Drzewo budowy: twarde dowiązania czystych źródeł z programów serwera (chromium-drzewo) + wyniki out/.
: "${CHROMIUM_SRC_PARENT:=/danaco-nexus/danaco-projects/danaco-nexus-1.0/build/nexus-one/chromium}"
CHROMIUM_SRC="${CHROMIUM_SRC_PARENT}/src"
export NEXUS_BROWSER_ROOT NEXUS_WORKSPACE_ROOT NEXUS_CACHE_ROOT DEPOT_TOOLS_DIR CHROMIUM_SRC_PARENT CHROMIUM_SRC
export PATH="${DEPOT_TOOLS_DIR}:${PATH}"
export DEPOT_TOOLS_UPDATE=0
export DEPOT_TOOLS_METRICS=0
# A read-only depot_tools (server copy, root) has an execute-only CIPD client: its selfupdate cannot
# read the binary and the bootstrap cannot write a new one, so cipd runs the installed client as is.
if [[ -z "${CUSTOM_CIPD_CLIENT:-}" && -x "${DEPOT_TOOLS_DIR}/.cipd_client" && ! -w "${DEPOT_TOOLS_DIR}" ]]; then
  export CUSTOM_CIPD_CLIENT="${DEPOT_TOOLS_DIR}/.cipd_client"
fi
export VPYTHON_VIRTUALENV_ROOT="${NEXUS_CACHE_ROOT}/vpython-root"
export CIPD_CACHE_DIR="${NEXUS_CACHE_ROOT}/cipd"
export GCLIENT_PY3=1
export SISO_CACHE_DIR="${NEXUS_CACHE_ROOT}/siso"
# gsutil keeps tracker files in ~/.gsutil unless a boto config names another state_dir.
export BOTO_CONFIG="${NEXUS_CACHE_ROOT}/boto.cfg"
# Chromium bundles its own Go toolchain (Dawn/Tint generators); a host GOROOT makes the
# bundled `go` compile with mismatched standard library objects.
unset GOROOT GOTOOLCHAIN
# Windows cross-builds: MSVC + Windows SDK package built on the server (ADR-0039).
: "${NEXUS_WIN_TOOLCHAIN_ENV:=/danaco-nexus/danaco-programs/code/msvc/pakiet-chromium/chromium.env}"
# shellcheck source=/dev/null
[[ -f "${NEXUS_WIN_TOOLCHAIN_ENV}" ]] && . "${NEXUS_WIN_TOOLCHAIN_ENV}"
# Builds must never pick up Google API keys from the environment (ADR-0010).
unset GOOGLE_API_KEY GOOGLE_DEFAULT_CLIENT_ID GOOGLE_DEFAULT_CLIENT_SECRET
mkdir -p "${VPYTHON_VIRTUALENV_ROOT}" "${CIPD_CACHE_DIR}" "${SISO_CACHE_DIR}" "${NEXUS_CACHE_ROOT}/gsutil"
[[ -f "${BOTO_CONFIG}" ]] || printf '[GSUtil]\nstate_dir = %s\n' "${NEXUS_CACHE_ROOT}/gsutil" > "${BOTO_CONFIG}"
