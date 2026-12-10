#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-mail-server/dev-stack.sh
# Responsibility:   Implements dev-stack.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Local Nexus Mail server stack for development and integration tests: Stalwart, an authoritative DNS
# server for the test zones, an SMTP sink for outbound mail and the ClamAV milter. Everything listens on
# 127.0.0.1 only, on substitute ports (stalwart/environments/dev-ports.json), with data in .run/nexus-mail-server/
# of the repository root (DANACO_NEXUS_1_STACK_RUN overrides it).
#
#   tools/nexus-mail-server/dev-stack.sh up       start (first run bootstraps Stalwart through its recovery mode)
#   tools/nexus-mail-server/dev-stack.sh down     stop all processes
#   tools/nexus-mail-server/dev-stack.sh status   show process state
#   tools/nexus-mail-server/dev-stack.sh reset    stop and delete the run directory (all local mail data)
set -euo pipefail

# Monorepo layout: this directory holds the scripts and the Stalwart plan, the packages live under packages/ of the root.
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
RUN=${DANACO_NEXUS_1_STACK_RUN:-$ROOT/.run/nexus-mail-server}
STALWART_VERSION=0.16.24
STALWART_DIR=${STALWART_DIR:-${DANACO_NEXUS_1_MAIL_SERVER_DIR:?ustaw DANACO_NEXUS_1_MAIL_SERVER_DIR}/app/$STALWART_VERSION}
STALWART=$STALWART_DIR/stalwart
STALWART_CLI=$STALWART_DIR/stalwart-cli
CLAMD_SOCKET=${CLAMD_SOCKET:-/var/run/clamav/clamd.ctl}
PORTS=$HERE/stalwart/environments/dev-ports.json

port() { node -e "const p=require('$PORTS');console.log(eval('p.'+process.argv[1]))" "$1"; }

log() { printf '%s %s\n' "$(date +%H:%M:%S)" "$*"; }
fail() { printf 'dev-stack: %s\n' "$*" >&2; exit 1; }

pidfile() { echo "$RUN/pids/$1.pid"; }

running() {
  local file
  file=$(pidfile "$1")
  [[ -f $file ]] && kill -0 "$(cat "$file")" 2>/dev/null
}

start() {
  local name=$1
  shift
  if running "$name"; then
    log "$name already running"
    return
  fi
  setsid "$@" >"$RUN/logs/$name.log" 2>&1 </dev/null &
  echo $! >"$(pidfile "$name")"
  log "$name started (pid $!)"
}

stop() {
  local name=$1 file
  file=$(pidfile "$name")
  if running "$name"; then
    # Stalwart flushes its stores on SIGINT; the other processes accept SIGTERM.
    if [[ $name == stalwart* ]]; then kill -INT "$(cat "$file")"; else kill "$(cat "$file")"; fi
    for _ in $(seq 1 50); do running "$name" || break; sleep 0.2; done
    running "$name" && kill -KILL "$(cat "$file")"
    log "$name stopped"
  fi
  rm -f "$file"
}

wait_tcp() {
  local host=$1 port=$2 name=$3 attempts=${4:-100}
  for _ in $(seq 1 "$attempts"); do
    if (exec 3<>"/dev/tcp/$host/$port") 2>/dev/null; then return 0; fi
    sleep 0.2
  done
  fail "$name did not open $host:$port (see $RUN/logs/$name.log)"
}

ensure_dirs() {
  mkdir -p "$RUN"/{pids,logs,tls,dkim,dns,secrets,stalwart/data,stalwart/logs,mailpit}
  chmod 700 "$RUN/secrets" "$RUN/dkim"
}

ensure_tls() {
  [[ -s $RUN/tls/mail.crt ]] && return
  log "creating local CA and mail certificate"
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 3650 \
    -subj "/CN=Nexus Mail Development CA" -keyout "$RUN/tls/ca.key" -out "$RUN/tls/ca.crt" 2>/dev/null
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj "/CN=mail.example.com" \
    -keyout "$RUN/tls/mail.key" -out "$RUN/tls/mail.csr" 2>/dev/null
  printf 'subjectAltName=DNS:mail.example.com,DNS:mail.example.net,DNS:localhost,IP:127.0.0.1\nextendedKeyUsage=serverAuth\n' >"$RUN/tls/mail.ext"
  openssl x509 -req -in "$RUN/tls/mail.csr" -CA "$RUN/tls/ca.crt" -CAkey "$RUN/tls/ca.key" -CAcreateserial \
    -days 825 -extfile "$RUN/tls/mail.ext" -out "$RUN/tls/mail.crt" 2>/dev/null
  rm -f "$RUN/tls/mail.csr" "$RUN/tls/mail.ext"
  chmod 600 "$RUN/tls/"*.key
}

ensure_secret() {
  local file=$RUN/secrets/$1
  [[ -s $file ]] || (umask 077 && openssl rand -hex 24 >"$file")
}

ensure_dkim() {
  local domain
  for domain in example.com example.net example.edu example.org; do
    mkdir -p "$RUN/dkim/$domain"
    [[ -s $RUN/dkim/$domain/rsa.key ]] || openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$RUN/dkim/$domain/rsa.key" 2>/dev/null
    [[ -s $RUN/dkim/$domain/ed25519.key ]] || openssl genpkey -algorithm ED25519 -out "$RUN/dkim/$domain/ed25519.key" 2>/dev/null
    chmod 600 "$RUN/dkim/$domain/"*.key
  done
}

ensure_build() {
  [[ -f $ROOT/packages/nexus-mail-dns-zone/dist/index.js && -f $ROOT/packages/nexus-mail-stalwart-plan/dist/cli.js ]] && return
  log "building server packages"
  (cd "$ROOT" && pnpm -r --filter './packages/nexus-mail-*' run build >/dev/null)
}

stalwart_env() {
  env DANACO_NEXUS_1_ADMIN_PASSWORD="$(cat "$RUN/secrets/admin")" \
    DANACO_NEXUS_1_SYSTEM_PASSWORD="$(cat "$RUN/secrets/system")" \
    DANACO_NEXUS_1_WEBHOOK_KEY="$(cat "$RUN/secrets/webhook")" \
    "$@"
}

# Integration tests create OIDC directories with a throwaway issuer and webhooks to throwaway receivers;
# when a run is interrupted before its cleanup they stay in the registry. The reload then waits on the
# dead issuer's discovery past the 60 s timeout of stalwart-cli, and the webhook floods the log with
# delivery errors. Only the mail-token directory and the control-plane webhook belong to the stack.
remove_test_leftovers() {
  local user=$1 password=$2 id webhooks
  local -a ids=()
  local -a cli=(env STALWART_URL="http://127.0.0.1:$(port stalwart.http)" STALWART_USER="$user"
    STALWART_PASSWORD="$password" "$STALWART_CLI" --no-color)
  ids=()
  for id in $("${cli[@]}" query Directory 2>/dev/null | awk 'NR > 1 { print $1 }'); do
    "${cli[@]}" get Directory "$id" 2>/dev/null | grep -q 'Description: Mail token contract test' && ids+=("$id")
  done
  if ((${#ids[@]})); then
    log "removing ${#ids[@]} OIDC directories left by integration tests"
    "${cli[@]}" delete Directory --ids "$(IFS=,; echo "${ids[*]}")" >>"$RUN/logs/stalwart-apply.log" 2>&1
  fi
  webhooks=$("${cli[@]}" query WebHook 2>/dev/null | awk 'NR > 1 && $2 !~ /\/internal\/webhooks\/stalwart$/ { print $1 }' | paste -sd,)
  if [[ -n $webhooks ]]; then
    log "removing webhooks left by integration tests: $webhooks"
    "${cli[@]}" delete WebHook --ids "$webhooks" >>"$RUN/logs/stalwart-apply.log" 2>&1
  fi
}

apply_plan() {
  local user=$1 password=$2
  stalwart_env node "$ROOT/packages/nexus-mail-stalwart-plan/dist/cli.js" "$RUN/environment.json" |
    STALWART_URL="http://127.0.0.1:$(port stalwart.http)" STALWART_USER=$user STALWART_PASSWORD=$password \
      "$STALWART_CLI" --no-color apply --stdin >"$RUN/logs/stalwart-apply.log" 2>&1 ||
    fail "stalwart-cli apply failed (see $RUN/logs/stalwart-apply.log)"
  remove_test_leftovers "$user" "$password"
  # Session parameters (sender authentication, limits) are read at reload, not when the registry changes.
  STALWART_URL="http://127.0.0.1:$(port stalwart.http)" STALWART_USER=$user STALWART_PASSWORD=$password \
    "$STALWART_CLI" --no-color create Action/ReloadSettings >>"$RUN/logs/stalwart-apply.log" 2>&1 ||
    fail "settings reload failed (see $RUN/logs/stalwart-apply.log)"
}

bootstrap_stalwart() {
  local recovery
  recovery=$(openssl rand -hex 24)
  log "bootstrapping Stalwart through recovery mode"
  echo "{\"@type\": \"RocksDb\", \"path\": \"$RUN/stalwart/data/\"}" >"$RUN/stalwart/config.json"
  # Recovery mode listens on all interfaces; UFW keeps the port closed to the network and the account
  # exists only for the duration of this function.
  start stalwart-recovery env STALWART_RECOVERY_MODE=1 STALWART_RECOVERY_ADMIN="admin:$recovery" \
    STALWART_RECOVERY_MODE_PORT="$(port stalwart.http)" "$STALWART" --config="$RUN/stalwart/config.json"
  wait_tcp 127.0.0.1 "$(port stalwart.http)" stalwart-recovery
  apply_plan admin "$recovery"
  stop stalwart-recovery
  touch "$RUN/stalwart/.bootstrapped"
}

write_stack_env() {
  cat >"$RUN/stack.env" <<ENV
DANACO_NEXUS_1_STACK_RUN=$RUN
STALWART_HTTP_URL=http://127.0.0.1:$(port stalwart.http)
STALWART_HTTPS_URL=https://127.0.0.1:$(port stalwart.https)
STALWART_SMTP_PORT=$(port stalwart.smtp)
STALWART_SUBMISSION_PORT=$(port stalwart.submission)
STALWART_SUBMISSIONS_PORT=$(port stalwart.submissions)
STALWART_IMAP_PORT=$(port stalwart.imap)
STALWART_IMAPS_PORT=$(port stalwart.imaps)
STALWART_POP3S_PORT=$(port stalwart.pop3s)
STALWART_MANAGESIEVE_PORT=$(port stalwart.managesieve)
STALWART_ADMIN_USER=administrator@example.com
DEV_DNS=127.0.0.1:$(port dns)
SINK_SMTP_PORT=$(port sinkSmtp)
SINK_HTTP_URL=http://127.0.0.1:$(port sinkHttp)
TLS_CA=$RUN/tls/ca.crt
ENV
  chmod 600 "$RUN/stack.env"
}

up() {
  command -v node >/dev/null || fail "node is required"
  [[ -x $STALWART ]] || fail "Stalwart $STALWART_VERSION not found in $STALWART_DIR"
  [[ -S $CLAMD_SOCKET ]] || fail "clamd socket $CLAMD_SOCKET not found (apt install clamav-daemon)"
  ensure_dirs
  ensure_tls
  ensure_secret admin
  ensure_secret system
  ensure_secret webhook
  ensure_dkim
  ensure_build
  node "$HERE/dev-environment.mjs" "$RUN" >/dev/null

  start dns node "$ROOT/packages/nexus-mail-dns-zone/dist/dev-server-cli.js" "127.0.0.1:$(port dns)" "$RUN/dns/records.json"
  # The sink offers STARTTLS with the stack certificate: services refuse to send mail without TLS.
  start sink mailpit --smtp "127.0.0.1:$(port sinkSmtp)" --listen "127.0.0.1:$(port sinkHttp)" \
    --database "$RUN/mailpit/mailpit.db" --smtp-auth-accept-any --smtp-auth-allow-insecure --disable-version-check \
    --smtp-tls-cert "$RUN/tls/mail.crt" --smtp-tls-key "$RUN/tls/mail.key"
  cat >"$RUN/clamav-milter.conf" <<CONF
MilterSocket inet:$(port milter)@127.0.0.1
ClamdSocket unix:$CLAMD_SOCKET
Foreground yes
OnInfected Reject
OnFail Accept
RejectMsg Message rejected: infected by %v
AddHeader Replace
ReadTimeout 120
MaxFileSize 50M
LogSyslog no
LogFile $RUN/logs/clamav-milter-events.log
LogInfected Basic
PidFile $RUN/clamav-milter.pid
CONF
  start milter /usr/sbin/clamav-milter --config-file="$RUN/clamav-milter.conf"
  wait_tcp 127.0.0.1 "$(port milter)" milter
  wait_tcp 127.0.0.1 "$(port sinkSmtp)" sink
  # The settings reload validates the mail-token directory against the control plane's issuer; without a
  # control plane on its development port a stand-in answers there (scripts/dev-issuer.mjs).
  if ! running issuer && ! (exec 3<>"/dev/tcp/127.0.0.1/$(port controlPlane)") 2>/dev/null; then
    start issuer node "$HERE/dev-issuer.mjs" "$(port controlPlane)"
    wait_tcp 127.0.0.1 "$(port controlPlane)" issuer
  fi

  [[ -f $RUN/stalwart/.bootstrapped ]] || bootstrap_stalwart
  # The webhook signature key is read by Stalwart from its environment (plan: EnvironmentVariable).
  start stalwart env DANACO_NEXUS_1_WEBHOOK_KEY="$(cat "$RUN/secrets/webhook")" "$STALWART" --config="$RUN/stalwart/config.json"
  # Stalwart opens its listeners only after building the registry, which takes over 30 s on a data
  # store that integration tests have filled: wait up to 3 minutes.
  wait_tcp 127.0.0.1 "$(port stalwart.http)" stalwart 900
  wait_tcp 127.0.0.1 "$(port stalwart.smtp)" stalwart 900
  # Every start re-applies the plan, so a changed environment converges without a reset.
  apply_plan administrator@example.com "$(cat "$RUN/secrets/admin")"
  write_stack_env
  log "stack ready — settings in $RUN/stack.env"
}

down() {
  for name in stalwart stalwart-recovery milter sink dns issuer; do stop "$name"; done
}

status() {
  for name in dns sink milter issuer stalwart; do
    if running "$name"; then echo "$name running (pid $(cat "$(pidfile "$name")"))"; else echo "$name stopped"; fi
  done
}

case ${1:-} in
  up) up ;;
  down) down ;;
  status) status ;;
  reset) down; rm -rf "$RUN"; log "removed $RUN" ;;
  *) sed -n '2,10p' "$0"; exit 2 ;;
esac

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
