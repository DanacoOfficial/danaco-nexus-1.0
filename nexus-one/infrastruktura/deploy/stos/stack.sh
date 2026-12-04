#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Runs the Nexus One stack of a stage from the release this file belongs to (unit danaco-nexus-one@<etap>).
#
#   stack.sh staging|production|przedsionek|produkcja up|stop|down|threats|ps|config
#
# Compose project nexus-one-<staging|production>. Public settings: <stage>.env next to this file; secrets:
# /etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<stage>.env (NEXUS_ONE_SECRETS_DIR changes the directory); image tags of the
# release: obrazy.env, written by the release build (repozytorium/wydania/zbuduj.sh nexus-one). A
# working tree has no obrazy.env, so the stack never runs from uncommitted or unreleased files.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
usage() { echo "usage: $0 staging|production|przedsionek|produkcja up|stop|down|threats|ps|config (legacy: przedsionek|staging|produkcja|production)" >&2; }

# The stage is accepted in both languages: stage is the Polish name (the former project and secrets names),
# stage_en the canonical English one.
stage="${1:-}"
case "$stage" in
  przedsionek | staging)
    stage=przedsionek
    stage_en=staging
    secrets_name=staging
    ;;
  produkcja | production)
    stage=produkcja
    stage_en=production
    secrets_name=production
    ;;
  *)
    usage
    exit 2
    ;;
esac
action="${2:-}"
# The secrets file carries the stage name staging or production; the former name <etap>.env is read only
# when the current one is missing (the threats unit passes a directory with the former name).
secrets_dir="${NEXUS_ONE_SECRETS_DIR:-/etc/danaco/secrets/danaco-nexus-1.0/nexus-one}"
secrets="$secrets_dir/$secrets_name.env"
[ -f "$secrets" ] || secrets="$secrets_dir/$stage.env"
if [ ! -f "$here/obrazy.env" ]; then
  echo "$here/obrazy.env is missing: the stack runs only from a release (repozytorium/wydania/zbuduj.sh nexus-one)" >&2
  exit 1
fi
# The image tags come last, so a stray line in the other files cannot point the stage at other images.
# The former project nexus-one-<przedsionek|produkcja> is removed once by `up`; stop, down and threats handle it too.
project="nexus-one-$stage_en"
legacy_project="nexus-one-$stage"
# Public settings: staging.env or production.env; releases built before the rename carry <przedsionek|produkcja>.env.
stage_env="$here/$stage_en.env"
[ -f "$stage_env" ] || stage_env="$here/$stage.env"
compose=(docker compose -p "$project" -f "$here/compose.yaml"
  --env-file "$stage_env" --env-file "$secrets" --env-file "$here/obrazy.env")

# Container IDs of a project: all states (containers_all) or running only (containers_running).
containers_all() { docker ps -aq --filter "label=com.docker.compose.project=$1"; }
containers_running() { docker ps -q --filter "label=com.docker.compose.project=$1"; }
# Removes the former project; without volumes, data lives in bind mounts. Its containers hold the host ports.
retire_legacy() { docker compose -p "$legacy_project" down --remove-orphans; }

case "$action" in
  up)
    legacy="$(containers_all "$legacy_project")"
    if [ -n "$legacy" ]; then
      echo "migrating compose project $legacy_project -> $project" >&2
      retire_legacy
    fi
    exec "${compose[@]}" up -d --wait --remove-orphans
    ;;
  stop)
    legacy="$(containers_all "$legacy_project")"
    if [ -n "$legacy" ]; then docker compose -p "$legacy_project" stop; fi
    exec "${compose[@]}" stop
    ;;
  # Removes the containers and the network; data lives in bind mounts of the stage directory.
  down)
    legacy="$(containers_all "$legacy_project")"
    if [ -n "$legacy" ]; then retire_legacy; fi
    exec "${compose[@]}" down
    ;;
  threats)
    # Transition fallback: the former project serves while the new one has no running container.
    current="$(containers_running "$project")"
    legacy="$(containers_running "$legacy_project")"
    if [ -z "$current" ] && [ -n "$legacy" ]; then compose[3]="$legacy_project"; fi
    exec "${compose[@]}" exec -T update-server node dist/update-threats.js
    ;;
  ps) exec "${compose[@]}" ps ;;
  config) exec "${compose[@]}" config --quiet ;;
  *)
    usage
    exit 2
    ;;
esac
