#!/bin/sh
# Periodic maintenance calls of the control plane (nexus-mail-server README, "Zadania okresowe").
#   maintenance.sh run <job>   one call (Helm CronJob)
#   maintenance.sh loop        scheduler for Compose: end-probations and sync-accounts hourly,
#                              apply-retention daily
# Jobs: end-probations, sync-accounts, apply-retention. Environment: CONTROL_PLANE_URL, CONTROL_PLANE_TOKEN_FILE,
# RETENTION_HOUR (UTC hour of the daily retention run, default 3).
set -eu

: "${CONTROL_PLANE_URL:?CONTROL_PLANE_URL is required}"
: "${CONTROL_PLANE_TOKEN_FILE:?CONTROL_PLANE_TOKEN_FILE is required}"
RETENTION_HOUR="${RETENTION_HOUR:-3}"

log() {
  printf '{"time":"%s","job":"%s","result":"%s"}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$1" "$2"
}

run() {
  case "$1" in
    end-probations) path=/v1/mailboxes/maintenance/end-probations ;;
    sync-accounts) path=/v1/mailboxes/maintenance/sync-accounts ;;
    apply-retention) path=/v1/organizations/maintenance/apply-retention ;;
    *) echo "unknown job: $1" >&2; return 2 ;;
  esac
  token=$(cat "$CONTROL_PLANE_TOKEN_FILE")
  if body=$(curl -fsS --max-time 3600 -X POST -H "Authorization: Bearer $token" "$CONTROL_PLANE_URL$path"); then
    log "$1" "$(printf %s "$body" | tr -d '\n"')"
  else
    log "$1" failed
    return 1
  fi
}

loop() {
  last_retention=''
  while :; do
    run end-probations || true
    run sync-accounts || true
    today=$(date -u +%Y-%m-%d)
    if [ "$(date -u +%H)" -ge "$RETENTION_HOUR" ] && [ "$last_retention" != "$today" ]; then
      run apply-retention && last_retention=$today
    fi
    sleep 3600
  done
}

case "${1:-}" in
  run) run "${2:?job name required}" ;;
  loop) loop ;;
  *) echo "usage: $0 run <end-probations|sync-accounts|apply-retention> | loop" >&2; exit 2 ;;
esac
