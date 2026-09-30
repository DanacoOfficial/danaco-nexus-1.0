#!/bin/sh
# Applies the Nexus plan to the Stalwart data volume before the server starts (see Dockerfile).
# Secrets arrive as files (NEXUS_ADMIN_PASSWORD_FILE, NEXUS_SYSTEM_PASSWORD_FILE, NEXUS_WEBHOOK_KEY_FILE).
set -eu

for name in NEXUS_ADMIN_PASSWORD NEXUS_SYSTEM_PASSWORD NEXUS_WEBHOOK_KEY; do
  file=$(printenv "${name}_FILE" || true)
  if [ -n "$file" ] && [ -z "$(printenv "$name" || true)" ]; then
    export "$name=$(cat "$file")"
  fi
done

mkdir -p /var/lib/stalwart/logs
config=/tmp/stalwart-init.json
echo '{"@type": "RocksDb", "path": "/var/lib/stalwart/"}' >"$config"
recovery=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
port=18080

# Recovery mode lives only inside this container, on loopback, for the duration of the apply.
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

export STALWART_URL=http://127.0.0.1:$port STALWART_USER=admin STALWART_PASSWORD=$recovery
node /opt/stalwart-plan/dist/cli.js --container | stalwart-cli --no-color apply --stdin
stalwart-cli --no-color create Action/ReloadSettings >/dev/null
echo 'stalwart-init: plan applied'

# The control plane manages Stalwart with an API key (Basic stops working with the OIDC default directory).
if [ -n "${API_KEY_FILE:-}" ]; then
  node /opt/create-api-key.mjs "$STALWART_URL" admin "$recovery" "$API_KEY_FILE"
fi
