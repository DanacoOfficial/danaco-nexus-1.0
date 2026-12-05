#!/bin/sh
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-mail-stack/scripts/smoke.sh
# Responsibility:   Implements smoke.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Infrastructure phase gate "compose healthy" on an isolated project (no published ports):
#   1. fresh secrets and development keys,
#   2. `up --wait` until every service is healthy,
#   3. the installation removed (volumes included).
# There is no backup or restore step: production has no backups (ADR-0034, decision of the owner of 11.10.2026).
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

if [ "${1:-}" != keep ]; then
  step 'cleanup'
  $compose down --volumes
fi
rm -f "$env"
echo 'smoke: OK'

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
