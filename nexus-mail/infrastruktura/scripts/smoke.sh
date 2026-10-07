#!/bin/sh
# F15 gate "compose healthy" and restore test on an isolated project (no published ports):
#   1. fresh secrets and development keys, `up --wait` until every service is healthy,
#   2. a marker row in each database and a backup,
#   3. the installation destroyed (volumes included), restored from the backup, healthy again,
#   4. the marker rows compared.
# Usage: scripts/smoke.sh [keep]   — `keep` leaves the test installation running.
set -eu

export COMPOSE_PROJECT_NAME=nexus-mail-smoke
env=compose/.env.smoke
cat >"$env" <<'ENV'
DOMAIN=example.com
PRIMARY_DOMAIN=example.com
MAIL_DOMAINS=example.com
OIDC_DOMAINS=
SELF_SERVICE_DOMAINS=example.com
HOME_URL=https://home.example.com
ENV
compose="docker compose --env-file $env -f compose/compose.yaml -f compose/compose.test.yaml"
export COMPOSE="$compose"
backup=$(mktemp -d "${TMPDIR:-/tmp}/nexus-smoke.XXXXXX")

step() { printf '\n== %s (%s)\n' "$1" "$(date -u +%H:%M:%S)"; }

step 'clean state'
$compose down --volumes --remove-orphans

step 'secrets and keys'
make secrets
# Format only: the smoke installation never asks Nexus Home anything.
[ -f compose/secrets/home_app_key ] || (umask 022; printf 'nxa_%s' "$(openssl rand -hex 22)" >compose/secrets/home_app_key)
scripts/dev-keys.sh mail.example.com example.com

step 'up --wait'
started=$(date +%s)
$compose up -d --wait --wait-timeout 600
echo "healthy after $(($(date +%s) - started)) s"
$compose ps --format '{{.Service}} {{.Status}}'

step 'marker and backup'
marker="smoke-$(date +%s)"
for db in control admin; do
  $compose exec -T postgres psql -q -U nexus -d "$db" -c \
    "CREATE TABLE IF NOT EXISTS smoke_marker (value text); INSERT INTO smoke_marker VALUES ('$marker');"
done
backup/backup.sh "$backup/copy"

step 'destroy and restore'
$compose down --volumes
started=$(date +%s)
backup/restore.sh "$backup/copy"
echo "restored and healthy after $(($(date +%s) - started)) s"

step 'compare'
for db in control admin; do
  found=$($compose exec -T postgres psql -tA -U nexus -d "$db" -c 'SELECT value FROM smoke_marker')
  [ "$found" = "$marker" ] || { echo "restore check failed for $db: '$found'" >&2; exit 1; }
  echo "$db: marker restored"
done

if [ "${1:-}" != keep ]; then
  step 'cleanup'
  $compose down --volumes
fi
rm -rf "$backup" "$env"
echo 'smoke: OK'
