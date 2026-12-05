#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-mail-mobile/scripts/maestro-stack.sh
# Responsibility:   Implements maestro-stack.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Maestro flows on an emulator against the e2e stack (tests/e2e/stack.sh, native-account.mjs).
#   DANACO_NEXUS_1_E2E_ADB_PORT=<adb server of the emulator> scripts/maestro-stack.sh [maestro test arguments]
# The airplane mode of the device also cuts the stack: adb reverse ignores it, so a root loop on the device
# resets the stack ports in iptables while the mode is on.
set -euo pipefail

ADB_PORT=${DANACO_NEXUS_1_E2E_ADB_PORT:-15037}
PORTS=(13002 13200 12080 13003)
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
ENV_FILE=${DANACO_NEXUS_1_E2E_NATIVE_ENV:-$ROOT/.run/e2e/native.env}
STATE=/data/local/tmp/nexus-offline

device() { adb -H 127.0.0.1 -P "$ADB_PORT" "$@"; }

[[ -r $ENV_FILE ]] || { echo "maestro-stack: $ENV_FILE missing (node tests/e2e/native-account.mjs)" >&2; exit 2; }
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

WATCH="iptables -N nexus_offline 2>/dev/null; iptables -F nexus_offline
for port in ${PORTS[*]}; do iptables -A nexus_offline -p tcp -d 127.0.0.1 --dport \$port -j REJECT --reject-with tcp-reset; done
echo \$\$ > $STATE.pid; on=0
while :; do
  mode=\$(settings get global airplane_mode_on)
  if [ \"\$mode\" = 1 ] && [ \$on = 0 ]; then iptables -I OUTPUT -j nexus_offline; on=1; fi
  if [ \"\$mode\" != 1 ] && [ \$on = 1 ]; then iptables -D OUTPUT -j nexus_offline; on=0; fi
  sleep 0.2
done"

cleanup() {
  device shell "kill \$(cat $STATE.pid) 2>/dev/null; iptables -D OUTPUT -j nexus_offline 2>/dev/null; rm -f $STATE.pid" || true
  [[ -n ${ADB_PROXY:-} ]] && kill "$ADB_PROXY" 2>/dev/null || true
}
trap cleanup EXIT

for port in "${PORTS[@]}"; do device reverse "tcp:$port" "tcp:$port" >/dev/null; done
device shell "nohup sh -c '$WATCH' >/dev/null 2>&1 &"

# Maestro talks to the adb server on 127.0.0.1:5037 only.
if [[ $ADB_PORT != 5037 ]]; then
  socat TCP-LISTEN:5037,bind=127.0.0.1,reuseaddr,fork "TCP:127.0.0.1:$ADB_PORT" &
  ADB_PROXY=$!
  sleep 1
fi

cd "$ROOT/apps/nexus-mail-mobile"
maestro test \
  -e DANACO_NEXUS_1_E2E_EMAIL="$DANACO_NEXUS_1_E2E_EMAIL" \
  -e DANACO_NEXUS_1_E2E_PASSWORD="$DANACO_NEXUS_1_E2E_PASSWORD" \
  -e DANACO_NEXUS_1_E2E_TOKENS="$DANACO_NEXUS_1_E2E_TOKENS" \
  -e DANACO_NEXUS_1_E2E_HOME_URL="$DANACO_NEXUS_1_E2E_HOME_URL" \
  "${@:-.maestro/}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
