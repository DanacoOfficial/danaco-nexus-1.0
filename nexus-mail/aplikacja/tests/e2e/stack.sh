#!/usr/bin/env bash
# End-to-end stack of the webmail: Nexus Accounts (13001), the assistant (13003, on the local Ollama)
# and the webmail BFF (13100) on top of the
# server development stack (nexus-mail-server/scripts/dev-stack.sh up: Stalwart, DNS, Mailpit).
# Accounts of the example.edu domain authenticate in Stalwart through Nexus Accounts (OIDC directory).
#
#   tests/e2e/stack.sh up      build and start accounts and webmail
#   tests/e2e/stack.sh down    stop them
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WORKSPACE=$(cd "$ROOT/.." && pwd)
ACCOUNTS=$WORKSPACE/nexus-mail-accounts
SERVER=$WORKSPACE/nexus-mail-server
COPILOT=$WORKSPACE/nexus-mail-copilot
ADMIN=$WORKSPACE/nexus-mail-admin
RUN=${NEXUS_E2E_RUN:-$ROOT/.run/e2e}
STACK_ENV=$SERVER/.run/stack.env

log() { printf '%s %s\n' "$(date +%H:%M:%S)" "$*"; }
fail() { printf 'e2e-stack: %s\n' "$*" >&2; exit 1; }

pidfile() { echo "$RUN/$1.pid"; }
running() { [[ -f $(pidfile "$1") ]] && kill -0 "$(cat "$(pidfile "$1")")" 2>/dev/null; }

start() {
  local name=$1
  shift
  if running "$name"; then log "$name already running"; return; fi
  setsid "$@" >"$RUN/$name.log" 2>&1 </dev/null &
  echo $! >"$(pidfile "$name")"
  log "$name started (pid $!)"
}

stop() {
  if running "$1"; then
    # setsid made the process a group leader: stopping the group also stops children (next-server).
    kill -- "-$(cat "$(pidfile "$1")")"
    log "$1 stopped"
  fi
  rm -f "$(pidfile "$1")"
}

wait_http() {
  for _ in $(seq 1 150); do
    curl -fsS -o /dev/null "$1" && return 0
    sleep 0.2
  done
  fail "$2 did not answer at $1 (see $RUN/$2.log)"
}

secret() {
  local file=$RUN/secrets/$1
  [[ -s $file ]] || (umask 077 && openssl rand "${2:-32}" | base64 -w0 >"$file")
  cat "$file"
}

database_url() {
  # The project PostgreSQL (15432) serves dedicated databases for this stack.
  local base name=${1:-nexus_e2e}
  base=$(cat "$ACCOUNTS/.run/test-database-url")
  sudo docker exec nexus-mail-postgres psql -U accounts -d accounts -tAc \
    "SELECT 1 FROM pg_database WHERE datname = '$name'" | grep -q 1 ||
    sudo docker exec nexus-mail-postgres psql -U accounts -d accounts -c "CREATE DATABASE $name" >/dev/null
  echo "${base%/*}/$name"
}

up() {
  [[ -f $STACK_ENV ]] || fail "server stack is not running: $SERVER/scripts/dev-stack.sh up"
  mkdir -p "$RUN/secrets"
  chmod 700 "$RUN/secrets"
  # shellcheck disable=SC1090
  . "$STACK_ENV"

  cat >"$RUN/clients.json" <<JSON
[
  {
    "client_id": "nexus-webmail",
    "client_name": "Nexus Mail",
    "redirect_uris": ["http://127.0.0.1:13100/auth/callback"],
    "post_logout_redirect_uris": ["http://127.0.0.1:13100/"],
    "grant_types": ["authorization_code", "refresh_token"],
    "token_endpoint_auth_method": "none"
  },
  {
    "client_id": "nexus-account-center",
    "client_name": "Konto Nexus",
    "redirect_uris": ["http://127.0.0.1:13101/auth/callback"],
    "post_logout_redirect_uris": ["http://127.0.0.1:13101/"],
    "grant_types": ["authorization_code", "refresh_token"],
    "token_endpoint_auth_method": "none"
  },
  {
    "client_id": "nexus-mobile",
    "client_name": "Nexus Mail (Android, iOS)",
    "redirect_uris": ["pl.danaco-core.nexus-mail:/callback"],
    "grant_types": ["authorization_code", "refresh_token"],
    "token_endpoint_auth_method": "none"
  },
  {
    "client_id": "nexus-account-center-service",
    "client_name": "Konto Nexus (usługa)",
    "grant_types": ["client_credentials"],
    "token_endpoint_auth_method": "client_secret_basic",
    "client_secret_env": "ACCOUNT_CENTER_SERVICE_SECRET",
    "resource_scopes": ["accounts:admin"]
  },
  {
    "client_id": "nexus-admin",
    "client_name": "Nexus Mail — administracja",
    "redirect_uris": ["http://127.0.0.1:13102/auth/callback"],
    "post_logout_redirect_uris": ["http://127.0.0.1:13102/"],
    "grant_types": ["authorization_code", "refresh_token"],
    "token_endpoint_auth_method": "none"
  },
  {
    "client_id": "nexus-admin-service",
    "client_name": "Nexus Mail — administracja (usługa)",
    "grant_types": ["client_credentials"],
    "token_endpoint_auth_method": "client_secret_basic",
    "client_secret_env": "ADMIN_SERVICE_SECRET",
    "resource_scopes": ["accounts:admin"]
  }
]
JSON

  # Node services are always rebuilt (seconds with tsc): a stale build silently misses changes.
  (cd "$ACCOUNTS" && pnpm build >/dev/null)
  start accounts env NODE_ENV=development PORT=13001 HOST=127.0.0.1 \
    PUBLIC_URL=http://127.0.0.1:13001 ACCOUNT_CENTER_URL=http://127.0.0.1:13101 \
    DATABASE_URL="$(database_url)" VALKEY_URL=redis://127.0.0.1:16379/5 \
    DATA_ENCRYPTION_KEY="$(secret data-key)" COOKIE_KEYS="$(secret cookie-key 48)" \
    OIDC_CLIENTS_FILE="$RUN/clients.json" CONTROL_PLANE_URL=http://127.0.0.1:13002 \
    SMTP_HOST=127.0.0.1 SMTP_PORT="$SINK_SMTP_PORT" SMTP_SECURE=false SMTP_CA_FILE="$TLS_CA" MAIL_FROM='Nexus <no-reply@example.edu>' \
    CAPTCHA_PROVIDER=none WEBAUTHN_RP_ID=127.0.0.1 WEBAUTHN_ORIGINS=http://127.0.0.1:13001 \
    PASSWORD_MIN_LENGTH=12 REGISTRATIONS_PER_IP_PER_DAY=1000 LOG_LEVEL=warn \
    ACCOUNT_CENTER_SERVICE_SECRET="$(secret center-service 48)" ADMIN_SERVICE_SECRET="$(secret admin-service 48)" \
    node "$ACCOUNTS/dist/main.js"
  wait_http http://127.0.0.1:13001/oidc/.well-known/openid-configuration accounts

  # Assistant (ADR-0024) on the local Ollama of the development stack (container nexus-mail-ollama).
  (cd "$COPILOT" && pnpm build >/dev/null)
  start assistant env NODE_ENV=development PORT=13003 HOST=127.0.0.1 \
    ACCOUNTS_ISSUER=http://127.0.0.1:13001/oidc ASSISTANT_PROVIDERS=ollama \
    OLLAMA_URL="${OLLAMA_URL:-http://127.0.0.1:11434}" OLLAMA_MODEL="${OLLAMA_MODEL:-qwen2.5:0.5b}" \
    RATE_LIMIT_BURST=100 MAX_OUTPUT_TOKENS=256 \
    node "$COPILOT/apps/assistant/dist/main.js"
  wait_http http://127.0.0.1:13003/health assistant

  [[ -f $ROOT/apps/web/.next/BUILD_ID ]] || (cd "$ROOT/apps/web" && npx next build >/dev/null)
  start web env NODE_ENV=production PUBLIC_URL=http://127.0.0.1:13100 \
    ACCOUNTS_ISSUER=http://127.0.0.1:13001/oidc JMAP_URL="$STALWART_HTTP_URL" \
    VALKEY_URL=redis://127.0.0.1:16379/6 SESSION_KEY="$(secret session-key)" \
    ASSISTANT_URL=http://127.0.0.1:13003 \
    bash -c "cd '$ROOT/apps/web' && exec npx next start -H 127.0.0.1 -p 13100"
  wait_http http://127.0.0.1:13100/signed-out web

  # Bearer tokens of Nexus Accounts are verified only by Stalwart's default directory. After this
  # switch the development plan cannot be re-applied (`dev-stack.sh up`) until `stack.sh down`.
  # The plan is re-applied now that Accounts answers: Stalwart checks the OIDC discovery on reload.
  "$SERVER/scripts/dev-stack.sh" up >"$RUN/dev-stack.log" 2>&1 || fail "plan apply failed (see $RUN/dev-stack.log)"
  node "$SERVER/scripts/e2e-stalwart.mjs" default-directory on
  log "Stalwart default directory: Nexus Accounts"

  # Control plane: self-service mailboxes in example.edu, managing Stalwart with the E2E API key.
  (cd "$SERVER" && pnpm --filter @nexus-mail/control-plane build >/dev/null)
  local control_db
  control_db=$(database_url nexus_e2e_control)
  start control-plane env NODE_ENV=development PORT=13002 HOST=127.0.0.1 \
    DATABASE_URL="$control_db" STALWART_URL="$STALWART_HTTP_URL" \
    STALWART_API_KEY="$(cat "$SERVER/.run/secrets/e2e-api-key")" \
    SERVICE_TOKENS="$(secret control-service 48)" WEBHOOK_SECRET="$(secret control-webhook 48)" \
    ACCOUNTS_ISSUER=http://127.0.0.1:13001/oidc SYSTEM_DOMAINS=example.edu SELF_SERVICE_DOMAINS=example.edu \
    REPORT_DOMAIN=example.com MAIL_HOST=mail.example.com WEB_HOST=mail.example.com MAIL_HOST_IPV4=127.0.0.1 \
    DNS_RESOLVER="$DEV_DNS" PROBATION_DAYS=0 \
    node "$SERVER/apps/control-plane/dist/main.js"
  wait_http http://127.0.0.1:13002/health/ready control-plane
  # example.edu already exists on the mail server; the control plane adopts it as a system domain.
  sudo docker exec nexus-mail-postgres psql -U accounts -d nexus_e2e_control -qc \
    "INSERT INTO domains (name, organization_id, kind, ownership_token, verified_at) VALUES ('example.edu', NULL, 'system', 'e2e', now()) ON CONFLICT DO NOTHING" >/dev/null

  [[ -f $ROOT/apps/account-center/.next/BUILD_ID ]] || (cd "$ROOT/apps/account-center" && npx next build >/dev/null)
  start account-center env NODE_ENV=production PUBLIC_URL=http://127.0.0.1:13101 \
    ACCOUNTS_ISSUER=http://127.0.0.1:13001/oidc ACCOUNTS_URL=http://127.0.0.1:13001 \
    SERVICE_CLIENT_SECRET="$(secret center-service 48)" CONTROL_PLANE_URL=http://127.0.0.1:13002 \
    WEBMAIL_URL=http://127.0.0.1:13100 MAIL_DOMAINS=example.edu \
    VALKEY_URL=redis://127.0.0.1:16379/7 SESSION_KEY="$(secret center-session-key)" \
    bash -c "cd '$ROOT/apps/account-center' && exec npx next start -H 127.0.0.1 -p 13101"
  wait_http http://127.0.0.1:13101/signed-out account-center

  # Administration portal (ADR-0025): admin-api with the control plane's service token, then the portal.
  (cd "$ADMIN" && pnpm build >/dev/null)
  start admin-api env NODE_ENV=development PORT=13004 HOST=127.0.0.1 \
    DATABASE_URL="$(database_url nexus_e2e_admin)" \
    ACCOUNTS_ISSUER=http://127.0.0.1:13001/oidc ACCOUNTS_URL=http://127.0.0.1:13001 \
    CONTROL_PLANE_URL=http://127.0.0.1:13002 CONTROL_PLANE_TOKEN="$(secret control-service 48)" \
    SERVICE_CLIENT_SECRET="$(secret admin-service 48)" \
    node "$ADMIN/apps/admin-api/dist/main.js"
  wait_http http://127.0.0.1:13004/health admin-api

  [[ -f $ROOT/apps/admin/.next/BUILD_ID ]] || (cd "$ROOT/apps/admin" && npx next build >/dev/null)
  start admin env NODE_ENV=production PUBLIC_URL=http://127.0.0.1:13102 \
    ACCOUNTS_ISSUER=http://127.0.0.1:13001/oidc ADMIN_API_URL=http://127.0.0.1:13004 \
    VALKEY_URL=redis://127.0.0.1:16379/8 SESSION_KEY="$(secret admin-session-key)" \
    bash -c "cd '$ROOT/apps/admin' && exec npx next start -H 127.0.0.1 -p 13102"
  wait_http http://127.0.0.1:13102/signed-out admin

  cat >"$RUN/e2e.env" <<ENV
ADMIN_URL=http://127.0.0.1:13102
WEBMAIL_URL=http://127.0.0.1:13100
ACCOUNTS_URL=http://127.0.0.1:13001
ACCOUNT_CENTER_URL=http://127.0.0.1:13101
MAILPIT_URL=$SINK_HTTP_URL
STALWART_SMTP_PORT=$STALWART_SMTP_PORT
ENV
  log "e2e stack ready — settings in $RUN/e2e.env"
}

down() {
  node "$SERVER/scripts/e2e-stalwart.mjs" default-directory off || log "Stalwart directory not reset"
  stop admin
  stop admin-api
  stop account-center
  stop control-plane
  stop web
  stop assistant
  stop accounts
}

case ${1:-} in
  up) up ;;
  down) down ;;
  *) sed -n '2,7p' "$0"; exit 2 ;;
esac
