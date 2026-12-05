#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/sign-windows.sh
# Responsibility:   Implements sign-windows.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Signs a Windows executable with Authenticode (osslsigncode) and verifies the result.
# Usage: sign-windows.sh <input.exe> <output.exe>
# The certificate is a PKCS#12 file and its password a separate file; both are read from the
# paths in the environment, never from the command line or the repository:
#   DANACO_NEXUS_1_ONE_AUTHENTICODE_PFX          default $DANACO_NEXUS_1_SECRETS_DIR/nexus-one/authenticode.pfx
#   DANACO_NEXUS_1_ONE_AUTHENTICODE_PASSWORD_FILE default $DANACO_NEXUS_1_SECRETS_DIR/nexus-one/authenticode-haslo
#   DANACO_NEXUS_1_ONE_TIMESTAMP_URL              RFC 3161 server, default http://timestamp.digicert.com
# Exit status 3 when the certificate is not installed, so callers can tell "not signed yet"
# from a signing failure.
set -euo pipefail

input="$(realpath "${1:?usage: sign-windows.sh <input.exe> <output.exe>}")"
output="$(realpath -m "${2:?usage: sign-windows.sh <input.exe> <output.exe>}")"
secrets=${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}/nexus-one
pfx="${DANACO_NEXUS_1_ONE_AUTHENTICODE_PFX:-${secrets}/authenticode.pfx}"
password_file="${DANACO_NEXUS_1_ONE_AUTHENTICODE_PASSWORD_FILE:-${secrets}/authenticode-haslo}"
timestamp_url="${DANACO_NEXUS_1_ONE_TIMESTAMP_URL:-http://timestamp.digicert.com}"

if [[ ! -r "${pfx}" || ! -r "${password_file}" ]]; then
  echo "Authenticode certificate or its password file is not readable: ${pfx}" >&2
  exit 3
fi

osslsigncode sign -pkcs12 "${pfx}" -readpass "${password_file}" \
  -n "Nexus One" -i https://danaco-nexus.pl/nexus-one \
  -h sha256 -ts "${timestamp_url}" -in "${input}" -out "${output}" >/dev/null
osslsigncode verify -in "${output}" >/dev/null
echo "signed ${output}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
