#!/bin/sh
# Periodic maintenance calls of the control plane (nexus-mail-server README, "Zadania okresowe").
#   maintenance.sh run <job>   one call
#   maintenance.sh loop        scheduler for Compose: end-probations, sync-accounts and collect-reports hourly,
#                              apply-retention, apply-limits, purge-trace, purge-reports and advance-dkim daily
# Jobs: end-probations, sync-accounts, collect-reports, apply-retention, apply-limits, purge-trace,
# purge-reports, advance-dkim. Environment: CONTROL_PLANE_URL, CONTROL_PLANE_TOKEN_FILE, RETENTION_HOUR (UTC hour of the
# daily runs, default 3).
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
    apply-limits) path=/v1/limits/apply ;;
    purge-trace) path=/v1/trace/maintenance/purge ;;
    collect-reports) path=/v1/reports/maintenance/collect ;;
    purge-reports) path=/v1/reports/maintenance/purge ;;
    advance-dkim) path=/v1/domains/maintenance/advance-dkim ;;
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
    run collect-reports || true
    today=$(date -u +%Y-%m-%d)
    if [ "$(date -u +%H)" -ge "$RETENTION_HOUR" ] && [ "$last_retention" != "$today" ]; then
      run purge-trace || true
      run purge-reports || true
      run advance-dkim || true
      run apply-limits || true
      run apply-retention && last_retention=$today
    fi
    sleep 3600
  done
}

case "${1:-}" in
  run) run "${2:?job name required}" ;;
  loop) loop ;;
  *) echo "usage: $0 run <end-probations|sync-accounts|collect-reports|apply-retention|apply-limits|purge-trace|purge-reports|advance-dkim> | loop" >&2; exit 2 ;;
esac
