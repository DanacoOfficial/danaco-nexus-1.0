#!/usr/bin/env bash
# End-to-end stack of the webmail: Nexus Accounts (13001) and the webmail BFF (13100) on top of the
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
  # The project PostgreSQL (15432) serves a dedicated database for this stack.
  local base
  base=$(cat "$ACCOUNTS/.run/test-database-url")
  sudo docker exec nexus-mail-postgres psql -U accounts -d accounts -tAc \
    "SELECT 1 FROM pg_database WHERE datname = 'nexus_e2e'" | grep -q 1 ||
    sudo docker exec nexus-mail-postgres psql -U accounts -d accounts -c 'CREATE DATABASE nexus_e2e' >/dev/null
  echo "${base%/*}/nexus_e2e"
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
    "post_logout_redirect_uris": ["http://127.0.0.1:13100/signed-out"],
    "grant_types": ["authorization_code", "refresh_token"],
    "token_endpoint_auth_method": "none"
  }
]
JSON

  [[ -f $ACCOUNTS/dist/main.js ]] || (cd "$ACCOUNTS" && pnpm build >/dev/null)
  start accounts env NODE_ENV=development PORT=13001 HOST=127.0.0.1 \
    PUBLIC_URL=http://127.0.0.1:13001 ACCOUNT_CENTER_URL=http://127.0.0.1:13101 \
    DATABASE_URL="$(database_url)" VALKEY_URL=redis://127.0.0.1:16379/5 \
    DATA_ENCRYPTION_KEY="$(secret data-key)" COOKIE_KEYS="$(secret cookie-key 48)" \
    OIDC_CLIENTS_FILE="$RUN/clients.json" CONTROL_PLANE_URL=http://127.0.0.1:13002 \
    SMTP_HOST=127.0.0.1 SMTP_PORT="$SINK_SMTP_PORT" SMTP_SECURE=false SMTP_CA_FILE="$TLS_CA" MAIL_FROM='Nexus <no-reply@example.edu>' \
    CAPTCHA_PROVIDER=none WEBAUTHN_RP_ID=127.0.0.1 WEBAUTHN_ORIGINS=http://127.0.0.1:13001 \
    PASSWORD_MIN_LENGTH=12 REGISTRATIONS_PER_IP_PER_DAY=1000 LOG_LEVEL=warn \
    node "$ACCOUNTS/dist/main.js"
  wait_http http://127.0.0.1:13001/oidc/.well-known/openid-configuration accounts

  [[ -f $ROOT/apps/web/.next/BUILD_ID ]] || (cd "$ROOT/apps/web" && npx next build >/dev/null)
  start web env NODE_ENV=production PUBLIC_URL=http://127.0.0.1:13100 \
    ACCOUNTS_ISSUER=http://127.0.0.1:13001/oidc JMAP_URL="$STALWART_HTTP_URL" \
    VALKEY_URL=redis://127.0.0.1:16379/6 SESSION_KEY="$(secret session-key)" \
    bash -c "cd '$ROOT/apps/web' && exec npx next start -H 127.0.0.1 -p 13100"
  wait_http http://127.0.0.1:13100/signed-out web

  # Bearer tokens of Nexus Accounts are verified only by Stalwart's default directory. After this
  # switch the development plan cannot be re-applied (`dev-stack.sh up`) until `stack.sh down`.
  # The plan is re-applied now that Accounts answers: Stalwart checks the OIDC discovery on reload.
  "$SERVER/scripts/dev-stack.sh" up >"$RUN/dev-stack.log" 2>&1 || fail "plan apply failed (see $RUN/dev-stack.log)"
  node "$SERVER/scripts/e2e-stalwart.mjs" default-directory on
  log "Stalwart default directory: Nexus Accounts"

  cat >"$RUN/e2e.env" <<ENV
WEBMAIL_URL=http://127.0.0.1:13100
ACCOUNTS_URL=http://127.0.0.1:13001
MAILPIT_URL=$SINK_HTTP_URL
STALWART_SMTP_PORT=$STALWART_SMTP_PORT
ENV
  log "e2e stack ready — settings in $RUN/e2e.env"
}

down() {
  node "$SERVER/scripts/e2e-stalwart.mjs" default-directory off || log "Stalwart directory not reset"
  stop web
  stop accounts
}

case ${1:-} in
  up) up ;;
  down) down ;;
  *) sed -n '2,7p' "$0"; exit 2 ;;
esac
