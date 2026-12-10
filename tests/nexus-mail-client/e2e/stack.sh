#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/nexus-mail-client/e2e/stack.sh
# Responsibility:   Implements stack.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# End-to-end stack of the clients on a real mail server: Nexus Home (backend and pages behind Caddy), the
# control plane (issuer of the mail-server tokens, ADR-0031), the administration API, the assistant and the
# three Next.js applications on one host, as in production (poczta.localhost behind Caddy: webmail at the
# root, settings under /ustawienia, portal under /admin). They sit on top of the server development stack
# (tools/nexus-mail-server/dev-stack.sh up: Stalwart, DNS, Mailpit), whose OIDC directory validates the mail
# tokens of the control plane.
#
#   tests/nexus-mail-client/e2e/stack.sh up     build and start the services (Nexus Home from services/nexus-home with
#     its .venv from `uv sync --extra test` and pages from apps/nexus-home-web; the Home data live in SQLite, aiosqlite;
#     DANACO_NEXUS_1_HOME_CODE points at another monorepo checkout)
#   tests/nexus-mail-client/e2e/stack.sh down   stop them and drop the Home data
#
# Addresses and test credentials of a running stack are written to .run/e2e/e2e.env of the repository root (mode 0600);
# the account of the desktop and mobile scenarios comes from `node tests/nexus-mail-client/e2e/native-account.mjs`
# (.run/e2e/native.env).
set -euo pipefail

# Monorepo layout: services/ (control plane, administration API, assistant), apps/nexus-mail-* (Next.js clients),
# tools/nexus-mail-server (development server stack) and tools/nexus-mail-stack (Compose infrastructure).
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
E2E=$ROOT/tests/nexus-mail-client/e2e
SERVER_TOOLS=$ROOT/tools/nexus-mail-server
STACK_RUN=${DANACO_NEXUS_1_STACK_RUN:-$ROOT/.run/nexus-mail-server}
RUN=${DANACO_NEXUS_1_E2E_RUN:-$ROOT/.run/e2e}
STACK_ENV=$STACK_RUN/stack.env
# The project Valkey asks for a password (ADR-0092): E2E_VALKEY_URL wins, otherwise the URL is built from the password
# file of the infrastructure (E2E_VALKEY_PASSWORD_FILE). The value is never printed.
VALKEY_PASSWORD_FILE=${E2E_VALKEY_PASSWORD_FILE:-$ROOT/tools/nexus-mail-stack/compose/secrets/valkey_password}
if [[ -n ${E2E_VALKEY_URL:-} ]]; then
  VALKEY=$E2E_VALKEY_URL
elif [[ -r $VALKEY_PASSWORD_FILE ]]; then
  VALKEY="redis://:$(tr -d '\r\n' <"$VALKEY_PASSWORD_FILE")@127.0.0.1:16379"
else
  VALKEY=redis://127.0.0.1:16379
fi
# Administrator role of the project PostgreSQL (compose.yaml: `nexus`; a container made by an earlier compose file keeps
# its own, E2E_POSTGRES_USER). The stack connects with its own role `nexus_e2e`, whose password lives in $RUN/secrets.
POSTGRES_USER=${E2E_POSTGRES_USER:-nexus}
STACK_ROLE=nexus_e2e

PORT_HOME=${E2E_PORT_HOME:-13200}
PORT_HOME_API=${E2E_PORT_HOME_API:-13201}
PORT_CONTROL_PLANE=13002
PORT_ASSISTANT=13003
PORT_NEXUS_API=${E2E_PORT_NEXUS_API:-13005}
PORT_ADMIN_API=13004
PORT_WEB=13100
PORT_CENTER=13101
PORT_ADMIN=13102
PORT_MAIL=${E2E_PORT_POCZTA:-13110}

HOME_URL=http://127.0.0.1:$PORT_HOME
WEB_URL=http://poczta.localhost:$PORT_MAIL
CENTER_URL=$WEB_URL/ustawienia
ADMIN_URL=$WEB_URL/admin
CONTROL_PLANE_URL=http://127.0.0.1:$PORT_CONTROL_PLANE
NATIVE_CALLBACK=pl.danaco-core.nexus-mail://callback
# Domain of the account addresses (decisions 33 and 34): an account is <name>@<domain> and that address is its mailbox.
ACCOUNT_DOMAIN=${E2E_ACCOUNT_DOMAIN:-example.edu}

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

psql_project() {
  local database=$1
  shift
  sudo docker exec -i nexus-mail-postgres psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$database" "$@"
}

stop_dev_issuer() {
  # `dev-stack.sh up` leaves a stand-in issuer on the port of the control plane (scripts/dev-issuer.mjs); the control
  # plane of this stack takes the port over, and the next `dev-stack.sh up` sees the port taken and starts none.
  local file=$STACK_RUN/pids/issuer.pid pid
  [[ -f $file ]] || return 0
  pid=$(cat "$file")
  kill -0 "$pid" 2>/dev/null || return 0
  kill "$pid"
  for _ in $(seq 1 50); do kill -0 "$pid" 2>/dev/null || return 0; sleep 0.2; done
  fail "the stand-in issuer $pid did not stop"
}

stack_role() {
  # The password goes through standard input, not the command line.
  local file=$RUN/secrets/postgres
  [[ -s $file ]] || (umask 077 && openssl rand -hex 24 >"$file")
  psql_project "$POSTGRES_USER" -q <<SQL
SELECT 'CREATE ROLE $STACK_ROLE LOGIN' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '$STACK_ROLE')
\gexec
ALTER ROLE $STACK_ROLE PASSWORD '$(cat "$file")';
SQL
}

database_url() {
  # The project PostgreSQL (15432) serves dedicated databases for this stack, owned by its role. A database left by an
  # earlier run under another role, or one started without Home data (FRESH_DATABASES), is made anew.
  local name=$1 owner
  owner=$(psql_project "$POSTGRES_USER" -tAc "SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname = '$name'")
  if [[ -n $owner && ($owner != "$STACK_ROLE" || -n ${FRESH_DATABASES:-}) ]]; then
    psql_project "$POSTGRES_USER" -qc "DROP DATABASE $name WITH (FORCE)"
    owner=
  fi
  [[ -n $owner ]] || psql_project "$POSTGRES_USER" -qc "CREATE DATABASE $name OWNER $STACK_ROLE"
  echo "postgres://$STACK_ROLE:$(cat "$RUN/secrets/postgres")@127.0.0.1:15432/$name"
}

write_home_clients() {
  # The desktop and mobile apps return on their private-use scheme (RFC 8252), as in the stage configuration of Home.
  printf '{"nexus-mail-web":{"powrot":["%s/auth/callback"],"wylogowanie":["%s/"]},"nexus-mail-account-center":{"powrot":["%s/auth/callback"],"wylogowanie":["%s/"]},"nexus-mail-admin":{"powrot":["%s/auth/callback"],"wylogowanie":["%s/"]},"nexus-mail-desktop":{"powrot":["%s"]},"nexus-mail-mobile":{"powrot":["%s"]}}' \
    "$WEB_URL" "$WEB_URL" "$CENTER_URL" "$CENTER_URL" "$ADMIN_URL" "$ADMIN_URL" "$NATIVE_CALLBACK" "$NATIVE_CALLBACK"
}

write_caddyfile() {
  cat >"$RUN/Caddyfile" <<CADDY
{
	admin off
	auto_https off
}

:$PORT_HOME {
	bind 127.0.0.1
	@zaplecze path /api/* /oauth/* /.well-known/*
	handle @zaplecze {
		reverse_proxy 127.0.0.1:$PORT_HOME_API
	}
	handle {
		root * $HOME_KOD/apps/nexus-home-web
		try_files {path} {path}.html {path}/index.html
		file_server
	}
}

:$PORT_MAIL {
	bind 127.0.0.1
	handle /ustawienia* {
		reverse_proxy 127.0.0.1:$PORT_CENTER
	}
	handle /admin* {
		reverse_proxy 127.0.0.1:$PORT_ADMIN
	}
	handle {
		reverse_proxy 127.0.0.1:$PORT_WEB
	}
}
CADDY
}

build() {
  # Node services are always rebuilt (seconds with tsc): a stale build silently misses changes.
  # Only the Nexus Mail packages: building every package of the workspace would also rebuild the Nexus One brand
  # package, which rewrites tracked files.
  (cd "$ROOT" && pnpm -r --filter './packages/nexus-mail-*' --filter @nexus-mail/control-plane \
    --filter @nexus-mail/admin-api --filter @nexus-mail/assistant run build >/dev/null)
  local app
  for app in web account-center admin; do
    [[ -f $ROOT/apps/nexus-mail-$app/.next/BUILD_ID ]] || (cd "$ROOT/apps/nexus-mail-$app" && npx next build >/dev/null)
  done
}

register_owner() {
  # The platform owner of the portal must be known before the administration API starts (PLATFORM_OWNERS).
  [[ -s $RUN/secrets/owner.env ]] && return
  local password name email response id
  password="Nx-$(openssl rand -hex 12)"
  name="wlasciciel-$(openssl rand -hex 4)"
  email="$name@$ACCOUNT_DOMAIN"
  response=$(curl -fsS -X POST "$HOME_URL/api/account/registration" -H 'content-type: application/json' \
    -H 'x-nexus-request: 1' -d "{\"nazwa\":\"$name\",\"password\":\"$password\",\"name\":\"Właściciel Platformy\",\"zgoda\":true}")
  id=$(printf %s "$response" | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>console.log(JSON.parse(d).id))')
  (umask 077 && printf 'E2E_OWNER_EMAIL=%s\nE2E_PASSWORD=%s\nE2E_PLATFORM_OWNER=%s\n' "$email" "$password" "$id" \
    >"$RUN/secrets/owner.env")
}

up() {
  [[ -f $STACK_ENV ]] || fail "server stack is not running: $SERVER_TOOLS/dev-stack.sh up"
  # The plan is applied again through dev-stack.sh after the issuer starts; it needs the Stalwart directory too.
  [[ -n ${DANACO_NEXUS_1_MAIL_SERVER_DIR:-}${STALWART_DIR:-} ]] ||
    fail "set DANACO_NEXUS_1_MAIL_SERVER_DIR (directory with app/<version>/stalwart and stalwart-cli), as for dev-stack.sh"
  HOME_KOD=${DANACO_NEXUS_1_HOME_CODE:-$ROOT}
  [[ -x $HOME_KOD/services/nexus-home/.venv/bin/uvicorn ]] ||
    fail "no Nexus Home environment: (cd $HOME_KOD/services/nexus-home && uv sync --extra test)"
  # Mailboxes of the control plane carry the ids of the Stalwart that made them; without Home data (first start, after
  # `down`, a new working tree) the databases start empty, so the ids of a new Stalwart do not collide with old rows.
  [[ -d $RUN/home ]] || FRESH_DATABASES=1
  mkdir -p "$RUN/secrets" "$RUN/caddy" "$RUN/home"
  chmod 700 "$RUN/secrets"
  # shellcheck disable=SC1090
  . "$STACK_ENV"

  build

  local app_key app_key_hash
  [[ -s $RUN/secrets/home-app-key ]] || (umask 077 && printf 'nxa_%s' "$(openssl rand -hex 24)" >"$RUN/secrets/home-app-key")
  app_key=$(cat "$RUN/secrets/home-app-key")
  app_key_hash=$(printf %s "$app_key" | sha256sum | cut -d' ' -f1)
  [[ -s $RUN/secrets/mail-token.key ]] ||
    (umask 077 && openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out "$RUN/secrets/mail-token.key" 2>/dev/null)

  log 'Nexus Home'
  write_caddyfile
  # Home asks Mail for the mailbox of a new account (POST <MAIL_URL>/v1/service/accounts/<sub>/mailbox, ADR-0100) with its own
  # token (HOME_SERVICE_TOKENS of the control plane, opens only that route, not SERVICE_TOKENS) and sends account events with its
  # own secret (HOME_EVENT_SECRETS, header X-Nexus-Sekret, ADR-0102). Variable names are those of config.py of Home (eab49b5d).
  secret home-service 48 >/dev/null
  secret home-event 48 >/dev/null
  start home env DANACO_NEXUS_1_HOME_DATABASE_URL="sqlite+aiosqlite:///$RUN/home/home.db" DANACO_NEXUS_1_HOME_DATA_DIR="$RUN/home/app" \
    DANACO_NEXUS_1_HOME_COOKIE_SECURE=false DANACO_NEXUS_1_HOME_PUBLIC_URL="$HOME_URL" \
    DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS="$ACCOUNT_DOMAIN" DANACO_NEXUS_1_HOME_MAIL_URL="$CONTROL_PLANE_URL" \
    DANACO_NEXUS_1_HOME_MAIL_SECRET_FILE="$RUN/secrets/home-service" DANACO_NEXUS_1_HOME_EVENTS_MAIL_SECRET_FILE="$RUN/secrets/home-event" \
    DANACO_NEXUS_1_HOME_KEYS_APP="{\"nexus-mail\":\"$app_key_hash\"}" DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS="$(write_home_clients)" \
    bash -c "cd '$HOME_KOD/services/nexus-home' && exec .venv/bin/uvicorn --factory nexus_home.api.app:create_app --host 127.0.0.1 --port $PORT_HOME_API"
  start caddy env XDG_DATA_HOME="$RUN/caddy" XDG_CONFIG_HOME="$RUN/caddy" caddy run --config "$RUN/Caddyfile" --adapter caddyfile
  wait_http "$HOME_URL/.well-known/openid-configuration" home
  wait_http "$HOME_URL/login" caddy

  # The control plane signs the mail tokens that Stalwart's OIDC directory discovers at its issuer address
  # (dev-environment.mjs), so it answers before the plan is applied again. The API key of Stalwart is
  # read from the file at the first call that needs it, i.e. after the switch below has created it.
  log 'control plane'
  stack_role
  stop_dev_issuer
  start control-plane env NODE_ENV=development PORT=$PORT_CONTROL_PLANE HOST=127.0.0.1 \
    DATABASE_URL="$(database_url nexus_e2e_control)" STALWART_URL="$STALWART_HTTP_URL" \
    STALWART_API_KEY_PATH="$STACK_RUN/secrets/e2e-api-key" \
    SERVICE_TOKENS="$(secret control-service 48)" WEBHOOK_SECRET="$(cat "$STACK_RUN/secrets/webhook")" \
    HOME_SERVICE_TOKENS="$(secret home-service 48)" HOME_EVENT_SECRETS="$(secret home-event 48)" PERSONAL_MAIL_DOMAIN="$ACCOUNT_DOMAIN" \
    HOME_ISSUER="$HOME_URL" HOME_APP_KEY="$app_key" \
    MAIL_TOKEN_ISSUER="$CONTROL_PLANE_URL/mail-tokens" MAIL_TOKEN_SIGNING_KEY="$(cat "$RUN/secrets/mail-token.key")" \
    SYSTEM_DOMAINS=example.edu SELF_SERVICE_DOMAINS=example.edu \
    REPORT_DOMAIN=example.com MAIL_HOST=mail.example.com WEB_HOST=mail.example.com MAIL_HOST_IPV4=127.0.0.1 \
    DNS_RESOLVER="$DEV_DNS" PROBATION_DAYS=0 \
    node "$ROOT/services/nexus-mail-control-plane/dist/main.js"
  wait_http "$CONTROL_PLANE_URL/mail-tokens/.well-known/openid-configuration" control-plane

  # Bearer tokens are verified only by Stalwart's default directory. After this switch the development
  # plan cannot be applied (`dev-stack.sh up`) until `stack.sh down`. The plan is applied again now that
  # the issuer answers: Stalwart checks the OIDC discovery on reload.
  "$SERVER_TOOLS/dev-stack.sh" up >"$RUN/dev-stack.log" 2>&1 || fail "plan apply failed (see $RUN/dev-stack.log)"
  node "$SERVER_TOOLS/e2e-stalwart.mjs" default-directory on
  log 'Stalwart default directory: mail tokens of the control plane'
  wait_http "$CONTROL_PLANE_URL/health/ready" control-plane
  # example.edu already exists on the mail server; the control plane adopts it as a system domain.
  psql_project nexus_e2e_control -qc \
    "INSERT INTO domains (name, organization_id, kind, ownership_token, verified_at) VALUES ('example.edu', NULL, 'system', 'e2e', now()) ON CONFLICT DO NOTHING" >/dev/null

  # The account of the platform owner is made like any other: Home reserves the address and asks Mail for the mailbox, which the
  # control plane can do only now (the key of Stalwart exists after the switch, the domain is adopted). The administration API
  # needs its subject before it starts (PLATFORM_OWNERS).
  register_owner
  # shellcheck disable=SC1091
  . "$RUN/secrets/owner.env"

  # Double of the Nexus assistant API (the real one runs in production only) and the assistant service on it.
  start nexus-api env E2E_PORT_NEXUS_API="$PORT_NEXUS_API" node "$E2E/nexus-assistant-double.mjs"
  wait_http "http://127.0.0.1:$PORT_NEXUS_API/health" nexus-api
  start assistant env NODE_ENV=development PORT=$PORT_ASSISTANT HOST=127.0.0.1 \
    HOME_ISSUER="$HOME_URL" DANACO_NEXUS_1_API_URL="http://127.0.0.1:$PORT_NEXUS_API" RATE_LIMIT_BURST=100 \
    node "$ROOT/services/nexus-mail-assistant/dist/main.js"
  wait_http "http://127.0.0.1:$PORT_ASSISTANT/health" assistant

  # Administration portal (ADR-0025): the administration API with the control plane's service token.
  start admin-api env NODE_ENV=development PORT=$PORT_ADMIN_API HOST=127.0.0.1 \
    DATABASE_URL="$(database_url nexus_e2e_admin)" HOME_ISSUER="$HOME_URL" HOME_APP_KEY="$app_key" \
    PLATFORM_OWNERS="$E2E_PLATFORM_OWNER" \
    CONTROL_PLANE_URL="$CONTROL_PLANE_URL" CONTROL_PLANE_TOKEN="$(secret control-service 48)" \
    node "$ROOT/services/nexus-mail-admin-api/dist/main.js"
  wait_http "http://127.0.0.1:$PORT_ADMIN_API/health" admin-api

  start web env NODE_ENV=production PUBLIC_URL="$WEB_URL" HOME_ISSUER="$HOME_URL" \
    CONTROL_PLANE_URL="$CONTROL_PLANE_URL" ACCOUNT_CENTER_URL="$CENTER_URL" \
    JMAP_URL="$STALWART_HTTP_URL" VALKEY_URL="$VALKEY/6" SESSION_KEY="$(secret session-key)" \
    ASSISTANT_URL="http://127.0.0.1:$PORT_ASSISTANT" REQUEST_LIMITS=off \
    bash -c "cd '$ROOT/apps/nexus-mail-web' && exec npx next start -H 127.0.0.1 -p $PORT_WEB"
  start account-center env NODE_ENV=production PUBLIC_URL="$CENTER_URL" HOME_ISSUER="$HOME_URL" \
    HOME_ACCOUNT_URL="$HOME_URL/account" CONTROL_PLANE_URL="$CONTROL_PLANE_URL" WEBMAIL_URL="$WEB_URL" \
    MAIL_DOMAINS=example.edu VALKEY_URL="$VALKEY/7" SESSION_KEY="$(secret center-session-key)" \
    bash -c "cd '$ROOT/apps/nexus-mail-account-center' && exec npx next start -H 127.0.0.1 -p $PORT_CENTER"
  start admin env NODE_ENV=production PUBLIC_URL="$ADMIN_URL" HOME_ISSUER="$HOME_URL" \
    ADMIN_API_URL="http://127.0.0.1:$PORT_ADMIN_API" VALKEY_URL="$VALKEY/8" SESSION_KEY="$(secret admin-session-key)" \
    bash -c "cd '$ROOT/apps/nexus-mail-admin' && exec npx next start -H 127.0.0.1 -p $PORT_ADMIN"
  wait_http "http://127.0.0.1:$PORT_WEB/signed-out" web
  wait_http "http://127.0.0.1:$PORT_CENTER/ustawienia/signed-out" account-center
  wait_http "http://127.0.0.1:$PORT_ADMIN/admin/signed-out" admin
  wait_http "$WEB_URL/ustawienia/signed-out" caddy

  (
    umask 077
    cat >"$RUN/e2e.env" <<ENV
E2E_HOME_URL=$HOME_URL
E2E_ACCOUNT_DOMAIN=$ACCOUNT_DOMAIN
WEBMAIL_URL=$WEB_URL
ACCOUNT_CENTER_URL=$CENTER_URL
ADMIN_URL=$ADMIN_URL
E2E_CONTROL_PLANE_URL=$CONTROL_PLANE_URL
E2E_CONTROL_PLANE_TOKEN=$(secret control-service 48)
E2E_OWNER_EMAIL=$E2E_OWNER_EMAIL
E2E_PASSWORD=$E2E_PASSWORD
E2E_PLATFORM_OWNER=$E2E_PLATFORM_OWNER
ENV
  )
  log "e2e stack ready — settings in $RUN/e2e.env"
}

down() {
  node "$SERVER_TOOLS/e2e-stalwart.mjs" default-directory off || log "Stalwart directory not reset"
  stop admin
  stop account-center
  stop web
  stop admin-api
  stop assistant
  stop nexus-api
  stop control-plane
  stop caddy
  stop home
  # The Home account database goes with the stack: the platform owner is registered anew on the next start.
  rm -rf "${RUN:?}/home" "${RUN:?}/secrets/owner.env" "${RUN:?}/e2e.env" "${RUN:?}/native.env"
}

case ${1:-} in
  up) up ;;
  down) down ;;
  *) sed -n '3,15p' "$0"; exit 2 ;;
esac

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
