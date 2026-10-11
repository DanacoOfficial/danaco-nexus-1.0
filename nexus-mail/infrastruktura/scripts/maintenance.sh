#!/bin/sh
# Periodic maintenance calls of the control plane (nexus-mail-server README, "Zadania okresowe").
#   maintenance.sh run <job>   one call
#   maintenance.sh loop        scheduler for Compose: flush-push and wake-snoozed every minute,
#                              end-probations, sync-accounts and collect-reports hourly,
#                              apply-retention, apply-limits, purge-trace, purge-reports, advance-dkim and
#                              reseal-credentials daily
# Jobs: flush-push, wake-snoozed, end-probations, sync-accounts, collect-reports, apply-retention, apply-limits,
# purge-trace, purge-reports, advance-dkim, reseal-credentials. Environment: CONTROL_PLANE_URL,
# CONTROL_PLANE_TOKEN_FILE, RETENTION_HOUR (UTC hour of the daily runs, default 3).
set -eu

: "${CONTROL_PLANE_URL:?CONTROL_PLANE_URL is required}"
: "${CONTROL_PLANE_TOKEN_FILE:?CONTROL_PLANE_TOKEN_FILE is required}"
RETENTION_HOUR="${RETENTION_HOUR:-3}"

log() {
  printf '{"time":"%s","job":"%s","result":"%s"}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$1" "$2"
}

run() {
  case "$1" in
    flush-push) path=/v1/push/maintenance/flush ;;
    wake-snoozed) path=/v1/mailboxes/maintenance/wake-snoozed ;;
    end-probations) path=/v1/mailboxes/maintenance/end-probations ;;
    sync-accounts) path=/v1/mailboxes/maintenance/sync-accounts ;;
    apply-retention) path=/v1/organizations/maintenance/apply-retention ;;
    apply-limits) path=/v1/limits/apply ;;
    purge-trace) path=/v1/trace/maintenance/purge ;;
    collect-reports) path=/v1/reports/maintenance/collect ;;
    purge-reports) path=/v1/reports/maintenance/purge ;;
    advance-dkim) path=/v1/domains/maintenance/advance-dkim ;;
    reseal-credentials) path=/v1/external-accounts/maintenance/reseal ;;
    *) echo "unknown job: $1" >&2; return 2 ;;
  esac
  token=$(cat "$CONTROL_PLANE_TOKEN_FILE")
  if body=$(curl -fsS --max-time 3600 -X POST -H "Authorization: Bearer $token" "$CONTROL_PLANE_URL$path"); then
    # The per-minute jobs write a line only when they did something.
    case "$1:$body" in
      flush-push:*'"due":0'*) return 0 ;;
      wake-snoozed:*'"woken":0,"failed":0'*) return 0 ;;
    esac
    log "$1" "$(printf %s "$body" | tr -d '\n"')"
  else
    log "$1" failed
    return 1
  fi
}

loop() {
  last_retention=''
  last_hourly=0
  while :; do
    run flush-push || true
    run wake-snoozed || true
    now=$(date +%s)
    if [ $((now - last_hourly)) -ge 3600 ]; then
      last_hourly=$now
      run end-probations || true
      run sync-accounts || true
      run collect-reports || true
    fi
    today=$(date -u +%Y-%m-%d)
    if [ "$(date -u +%H)" -ge "$RETENTION_HOUR" ] && [ "$last_retention" != "$today" ]; then
      run purge-trace || true
      run purge-reports || true
      run advance-dkim || true
      run apply-limits || true
      run reseal-credentials || true
      run apply-retention && last_retention=$today
    fi
    sleep 60
  done
}

case "${1:-}" in
  run) run "${2:?job name required}" ;;
  loop) loop ;;
  *) echo "usage: $0 run <flush-push|wake-snoozed|end-probations|sync-accounts|collect-reports|apply-retention|apply-limits|purge-trace|purge-reports|advance-dkim|reseal-credentials> | loop" >&2; exit 2 ;;
esac
