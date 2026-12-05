#!/bin/sh
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-mail-server/docker/stalwart-init/init.sh
# Responsibility:   Implements init.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Applies the Nexus plan to the Stalwart data volume before the server starts (see Dockerfile).
# Secrets arrive as files (DANACO_NEXUS_1_ADMIN_PASSWORD_FILE, DANACO_NEXUS_1_SYSTEM_PASSWORD_FILE, DANACO_NEXUS_1_WEBHOOK_KEY_FILE).
set -eu

for name in DANACO_NEXUS_1_ADMIN_PASSWORD DANACO_NEXUS_1_SYSTEM_PASSWORD DANACO_NEXUS_1_WEBHOOK_KEY; do
  file=$(printenv "${name}_FILE" || true)
  if [ -n "$file" ] && [ -z "$(printenv "$name" || true)" ]; then
    # A plain assignment makes an unreadable file stop the script (`set -e`).
    value=$(cat "$file")
    export "$name=$value"
  fi
done

mkdir -p /var/lib/stalwart/logs
config=/tmp/stalwart-init.json
echo '{"@type": "RocksDb", "path": "/var/lib/stalwart/"}' >"$config"
recovery=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
port=18080
accounts=/var/lib/stalwart/.nexus-accounts

# Stalwart 0.16 creates the default roles and the Authentication object that assigns them to administrators
# and users only on a normal start (recovery mode skips them, manager/defaults.rs), and only while no
# Authentication object exists. The plan's switch of the default directory writes that object, so on an
# empty volume it must not come first: administrators would keep the Admin role with no permissions (403).
# A fresh volume therefore gets one normal start that creates the defaults; nothing listens outside this
# container and the server stops as soon as it answers.
if [ ! -f "$accounts" ]; then
  stalwart --config="$config" &
  defaults=$!
  attempt=0
  until node -e "fetch('http://127.0.0.1:8080/healthz/live').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"; do
    attempt=$((attempt + 1))
    if [ "$attempt" -ge 150 ]; then
      echo 'stalwart-init: server did not start to create its defaults' >&2
      exit 1
    fi
    sleep 0.2
  done
  kill -INT "$defaults"
  wait "$defaults" || true
fi

# Recovery mode lives only in this one-shot container, for the duration of the apply, behind a random
# password; the port is not published.
STALWART_RECOVERY_MODE=1 STALWART_RECOVERY_ADMIN="admin:$recovery" STALWART_RECOVERY_MODE_PORT=$port \
  stalwart --config="$config" &
server=$!
trap 'kill -INT "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true' EXIT

attempt=0
until node -e "fetch('http://127.0.0.1:$port/healthz/live').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"; do
  attempt=$((attempt + 1))
  [ "$attempt" -ge 100 ] && { echo 'stalwart-init: server did not start' >&2; exit 1; }
  sleep 0.2
done

export STALWART_URL=http://127.0.0.1:$port STALWART_USER=admin STALWART_PASSWORD="$recovery"
# stalwart-cli keeps state under the home directory, which the unprivileged user cannot write.
export HOME=/tmp XDG_CONFIG_HOME=/tmp XDG_CACHE_HOME=/tmp XDG_DATA_HOME=/tmp

# apply_plan <mail-token directory as default: true|false> <set account credentials: true|false>
apply_plan() {
  # Through a file, not a pipe: POSIX sh has no pipefail, so a failing generator would go unnoticed.
  # The plan may carry account passwords, hence a private file.
  (umask 077 && OIDC_DEFAULT_DIRECTORY=$1 ACCOUNT_CREDENTIALS=$2 node /opt/stalwart-plan/dist/cli.js --container >/tmp/plan.ndjson)
  stalwart-cli --no-color apply --stdin </tmp/plan.ndjson
  rm -f /tmp/plan.ndjson
  stalwart-cli --no-color create Action/ReloadSettings >/dev/null
}

# Once the mail-token directory is the default, Stalwart treats every account as external and refuses to
# set their credentials (jmap registry/mapping/principal.rs). So the first run creates the accounts with
# their passwords and the control plane's API key under the internal directory, and only then
# switches the default; later runs leave the credentials (and the key and app passwords kept with them).
default_directory=${OIDC_DEFAULT_DIRECTORY:-true}
if [ ! -f "$accounts" ]; then
  apply_plan false true
  if [ -n "${API_KEY_FILE:-}" ]; then
    node /opt/create-api-key.mjs "$STALWART_URL" admin "$recovery" "$API_KEY_FILE"
  fi
  : >"$accounts"
  if [ "$default_directory" != false ]; then
    apply_plan true false
  fi
else
  apply_plan "$default_directory" false
  # The control plane manages Stalwart with this key (Basic stops working with the OIDC default directory).
  if [ -n "${API_KEY_FILE:-}" ] && [ ! -s "$API_KEY_FILE" ]; then
    node /opt/create-api-key.mjs "$STALWART_URL" admin "$recovery" "$API_KEY_FILE"
  fi
fi
echo 'stalwart-init: plan applied'

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
