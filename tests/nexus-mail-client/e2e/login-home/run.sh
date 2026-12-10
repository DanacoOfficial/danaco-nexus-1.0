#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/nexus-mail-client/e2e/login-home/run.sh
# Responsibility:   Implements run.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Sign-in E2E of Nexus Mail with a Nexus Home account, without the mail server: Nexus Home (backend on
# SQLite and its pages behind Caddy), the control plane and admin-api on in-memory databases
# (services.mjs), a JMAP double and the three Next.js applications on one host as in production
# (poczta.localhost behind Caddy: webmail at the root, settings under /ustawienia, admin portal under
# /admin, each with its own session cookies). Data, keys and logs live in a temporary directory under $TMPDIR, removed at the end;
# the sessions in the Valkey databases E2E_VALKEY_DB..+2 of the project Valkey are flushed.
#
#   tests/nexus-mail-client/e2e/login-home/run.sh [playwright args]
#   (DANACO_NEXUS_1_HOME_CODE: another monorepo checkout with services/nexus-home/.venv; default: this repository)
set -euo pipefail

HERE=$(cd "$(dirname "$0")" && pwd)
APP=$(cd "$HERE/../../../.." && pwd)
HOME_KOD=${DANACO_NEXUS_1_HOME_CODE:-$APP}
[[ -x $HOME_KOD/services/nexus-home/.venv/bin/uvicorn ]] ||
  { printf 'login-home: no Nexus Home environment: (cd %s/services/nexus-home && uv sync --extra test)\n' "$HOME_KOD" >&2; exit 1; }
# The project Valkey asks for a password (ADR-0092): E2E_VALKEY_URL wins, otherwise the URL is built from the password file.
VALKEY_PASSWORD_FILE=${E2E_VALKEY_PASSWORD_FILE:-$APP/tools/nexus-mail-stack/compose/secrets/valkey_password}
if [[ -n ${E2E_VALKEY_URL:-} ]]; then
  VALKEY=$E2E_VALKEY_URL
elif [[ -r $VALKEY_PASSWORD_FILE ]]; then
  VALKEY="redis://:$(tr -d '\r\n' <"$VALKEY_PASSWORD_FILE")@127.0.0.1:16379"
else
  VALKEY=redis://127.0.0.1:16379
fi
VALKEY_DB=${E2E_VALKEY_DB:-12}

export E2E_PORT_HOME=${E2E_PORT_HOME:-19300} E2E_PORT_HOME_API=${E2E_PORT_HOME_API:-19301}
export E2E_PORT_CONTROL_PLANE=${E2E_PORT_CONTROL_PLANE:-19302} E2E_PORT_ADMIN_API=${E2E_PORT_ADMIN_API:-19304}
export E2E_PORT_JMAP=${E2E_PORT_JMAP:-19305} E2E_PORT_WEB=${E2E_PORT_WEB:-19310}
export E2E_PORT_CENTER=${E2E_PORT_CENTER:-19311} E2E_PORT_ADMIN=${E2E_PORT_ADMIN:-19312}
export E2E_PORT_POCZTA=${E2E_PORT_POCZTA:-19313}

DANE=$(mktemp -d "${TMPDIR:-/tmp}/nexus-mail-logowanie.XXXXXX")
PIDS=()
log() { printf '%s %s\n' "$(date +%H:%M:%S)" "$*"; }
fail() { printf 'logowanie-home: %s\n' "$*" >&2; exit 1; }

# shellcheck disable=SC2329 # invoked by cleanup on the EXIT trap
flush_sessions() {
  (cd "$APP/apps/nexus-mail-web" && node --input-type=module -e "
    import { Redis } from 'ioredis';
    for (let db = $VALKEY_DB; db < $VALKEY_DB + 3; db += 1) {
      const valkey = new Redis('$VALKEY/' + db, { maxRetriesPerRequest: 1 });
      await valkey.flushdb();
      valkey.disconnect();
    }") || log "Valkey: sesje testu nie zostały wyczyszczone"
}

# shellcheck disable=SC2329 # invoked by the EXIT trap
cleanup() {
  for pid in "${PIDS[@]}"; do kill -- "-$pid" 2>/dev/null || true; done
  flush_sessions
  rm -rf "$DANE"
}
trap cleanup EXIT

for port in "$E2E_PORT_HOME" "$E2E_PORT_HOME_API" "$E2E_PORT_CONTROL_PLANE" "$E2E_PORT_ADMIN_API" \
  "$E2E_PORT_JMAP" "$E2E_PORT_WEB" "$E2E_PORT_CENTER" "$E2E_PORT_ADMIN" "$E2E_PORT_POCZTA"; do
  ss -ltn "sport = :$port" | grep -q LISTEN && fail "port $port jest zajęty (zmienne E2E_PORT_*)"
done

start() {
  local name=$1
  shift
  setsid "$@" >"$DANE/$name.log" 2>&1 </dev/null &
  PIDS+=("$!")
}

wait_http() {
  for _ in $(seq 1 300); do
    curl -fsS -o /dev/null "$1" 2>/dev/null && return 0
    sleep 0.2
  done
  tail -n 30 "$DANE/$2.log" >&2 || true
  fail "$2 nie odpowiada pod $1"
}

secret() { openssl rand -base64 32 | tr -d '\n'; }

HOME_URL=http://127.0.0.1:$E2E_PORT_HOME
WEB_URL=http://poczta.localhost:$E2E_PORT_POCZTA
CENTER_URL=$WEB_URL/ustawienia
ADMIN_URL=$WEB_URL/admin
APP_KEY="nxa_$(openssl rand -hex 24)"
APP_KEY_HASH=$(printf %s "$APP_KEY" | sha256sum | cut -d' ' -f1)
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out "$DANE/mail-token.key" 2>/dev/null

log 'budowa usług i aplikacji'
(cd "$APP" && pnpm -r --filter './packages/nexus-mail-*' --filter @nexus-mail/control-plane --filter @nexus-mail/admin-api \
  run build >"$DANE/budowa.log" 2>&1) || fail "budowa pakietów ($DANE/budowa.log)"
for app in web account-center admin; do
  (cd "$APP/apps/nexus-mail-$app" && npx next build >>"$DANE/budowa.log" 2>&1) || fail "next build $app ($DANE/budowa.log)"
done

log 'Nexus Home'
cat >"$DANE/Caddyfile" <<CADDY
{
	admin off
	auto_https off
}

:$E2E_PORT_HOME {
	bind 127.0.0.1
	@zaplecze path /api/* /oauth/* /.well-known/*
	handle @zaplecze {
		reverse_proxy 127.0.0.1:$E2E_PORT_HOME_API
	}
	handle {
		root * $HOME_KOD/apps/nexus-home-web
		try_files {path} {path}.html {path}/index.html
		file_server
	}
}

:$E2E_PORT_POCZTA {
	bind 127.0.0.1
	handle /ustawienia* {
		reverse_proxy 127.0.0.1:$E2E_PORT_CENTER
	}
	handle /admin* {
		reverse_proxy 127.0.0.1:$E2E_PORT_ADMIN
	}
	handle {
		reverse_proxy 127.0.0.1:$E2E_PORT_WEB
	}
}
CADDY
CLIENTS=$(printf '{"nexus-mail-web":{"powrot":["%s/auth/callback"],"wylogowanie":["%s/"]},"nexus-mail-account-center":{"powrot":["%s/auth/callback"],"wylogowanie":["%s/"]},"nexus-mail-admin":{"powrot":["%s/auth/callback"],"wylogowanie":["%s/"]}}' \
  "$WEB_URL" "$WEB_URL" "$CENTER_URL" "$CENTER_URL" "$ADMIN_URL" "$ADMIN_URL")
start home env DANACO_NEXUS_1_HOME_DATABASE_URL="sqlite+aiosqlite:///$DANE/home.db" DANACO_NEXUS_1_HOME_DATA_DIR="$DANE/home/app" \
  DANACO_NEXUS_1_HOME_COOKIE_SECURE=false DANACO_NEXUS_1_HOME_PUBLIC_URL="$HOME_URL" \
  DANACO_NEXUS_1_HOME_KEYS_APP="{\"nexus-mail\":\"$APP_KEY_HASH\"}" DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS="$CLIENTS" \
  bash -c "cd '$HOME_KOD/services/nexus-home' && exec .venv/bin/uvicorn --factory nexus_home.api.app:create_app --host 127.0.0.1 --port $E2E_PORT_HOME_API"
start caddy env XDG_DATA_HOME="$DANE/caddy" XDG_CONFIG_HOME="$DANE/caddy" caddy run --config "$DANE/Caddyfile" --adapter caddyfile
wait_http "$HOME_URL/.well-known/openid-configuration" home
wait_http "$HOME_URL/login" caddy

# The platform owner of the portal must be known before admin-api starts (PLATFORM_OWNERS).
E2E_PASSWORD="Nx-$(openssl rand -hex 12)"
E2E_OWNER_EMAIL="wlasciciel-$(openssl rand -hex 4)@example.org"
export E2E_PASSWORD E2E_OWNER_EMAIL
owner=$(curl -fsS -X POST "$HOME_URL/api/account/registration" -H 'content-type: application/json' -H 'x-nexus-request: 1' \
  -d "{\"email\":\"$E2E_OWNER_EMAIL\",\"password\":\"$E2E_PASSWORD\",\"name\":\"Właściciel Platformy\",\"zgoda\":true}")
E2E_PLATFORM_OWNER=$(printf %s "$owner" | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>console.log(JSON.parse(d).id))')
export E2E_PLATFORM_OWNER

log 'płaszczyzna sterowania, admin-api, dubler JMAP'
start uslugi env HOME_ISSUER="$HOME_URL" E2E_SERVICE_TOKEN="$(secret)" E2E_WEBHOOK_SECRET="$(secret)" \
  E2E_HOME_APP_KEY="$APP_KEY" E2E_MAIL_TOKEN_KEY="$(cat "$DANE/mail-token.key")" \
  node "$HERE/services.mjs"
wait_http "http://127.0.0.1:$E2E_PORT_CONTROL_PLANE/mail-tokens/.well-known/openid-configuration" uslugi
wait_http "http://127.0.0.1:$E2E_PORT_ADMIN_API/health" uslugi

log 'aplikacje'
start web env NODE_ENV=production PUBLIC_URL="$WEB_URL" HOME_ISSUER="$HOME_URL" \
  CONTROL_PLANE_URL="http://127.0.0.1:$E2E_PORT_CONTROL_PLANE" ACCOUNT_CENTER_URL="$CENTER_URL" \
  JMAP_URL="http://127.0.0.1:$E2E_PORT_JMAP" VALKEY_URL="$VALKEY/$VALKEY_DB" SESSION_KEY="$(secret)" \
  bash -c "cd '$APP/apps/nexus-mail-web' && exec npx next start -H 127.0.0.1 -p $E2E_PORT_WEB"
start center env NODE_ENV=production PUBLIC_URL="$CENTER_URL" HOME_ISSUER="$HOME_URL" HOME_ACCOUNT_URL="$HOME_URL/account" \
  CONTROL_PLANE_URL="http://127.0.0.1:$E2E_PORT_CONTROL_PLANE" WEBMAIL_URL="$WEB_URL" MAIL_DOMAINS=example.com \
  VALKEY_URL="$VALKEY/$((VALKEY_DB + 1))" SESSION_KEY="$(secret)" \
  bash -c "cd '$APP/apps/nexus-mail-account-center' && exec npx next start -H 127.0.0.1 -p $E2E_PORT_CENTER"
start admin env NODE_ENV=production PUBLIC_URL="$ADMIN_URL" HOME_ISSUER="$HOME_URL" \
  ADMIN_API_URL="http://127.0.0.1:$E2E_PORT_ADMIN_API" VALKEY_URL="$VALKEY/$((VALKEY_DB + 2))" SESSION_KEY="$(secret)" \
  bash -c "cd '$APP/apps/nexus-mail-admin' && exec npx next start -H 127.0.0.1 -p $E2E_PORT_ADMIN"
wait_http "http://127.0.0.1:$E2E_PORT_WEB/signed-out" web
wait_http "http://127.0.0.1:$E2E_PORT_CENTER/ustawienia/signed-out" center
wait_http "http://127.0.0.1:$E2E_PORT_ADMIN/admin/signed-out" admin
wait_http "$WEB_URL/ustawienia/signed-out" caddy

log 'testy'
export E2E_HOME_URL=$HOME_URL E2E_WEB_URL=$WEB_URL E2E_CENTER_URL=$CENTER_URL E2E_ADMIN_URL=$ADMIN_URL
export E2E_JMAP_URL=http://127.0.0.1:$E2E_PORT_JMAP E2E_DANE=$DANE
export PLAYWRIGHT_BROWSERS_PATH=${DANACO_NEXUS_1_PROGRAMS_DIR:?ustaw DANACO_NEXUS_1_PROGRAMS_DIR}/web/playwright
status=0
(cd "$APP" && node_modules/.bin/playwright test -c tests/nexus-mail-client/e2e/login-home/playwright.config.ts "$@") || status=$?
[[ $status -eq 0 ]] || for name in home uslugi web center admin; do
  printf '\n== %s.log\n' "$name" >&2
  tail -n 20 "$DANE/$name.log" >&2 || true
done
exit "$status"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
