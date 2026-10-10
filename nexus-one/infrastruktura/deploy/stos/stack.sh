#!/usr/bin/env bash
# Runs the Nexus One stack of a stage from the release this file belongs to (unit nexus-one@<etap>).
#
#   stack.sh przedsionek|produkcja up|stop|down|threats|ps|config
#
# Compose project nexus-one-<etap>. Public settings: <etap>.env next to this file; secrets:
# /danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/<etap>.env (NEXUS_ONE_SECRETS_DIR changes the directory); image tags of the
# release: obrazy.env, written by the release build (repozytorium/wydania/zbuduj.sh nexus-one). A
# working tree has no obrazy.env, so the stack never runs from uncommitted or unreleased files.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
usage() { echo "usage: $0 przedsionek|produkcja up|stop|down|threats|ps|config" >&2; }

stage="${1:-}"
case "$stage" in
  przedsionek | produkcja) ;;
  *)
    usage
    exit 2
    ;;
esac
action="${2:-}"
secrets="${NEXUS_ONE_SECRETS_DIR:-/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one}/$stage.env"
if [ ! -f "$here/obrazy.env" ]; then
  echo "$here/obrazy.env is missing: the stack runs only from a release (repozytorium/wydania/zbuduj.sh nexus-one)" >&2
  exit 1
fi
# The image tags come last, so a stray line in the other files cannot point the stage at other images.
compose=(docker compose -p "nexus-one-$stage" -f "$here/compose.yaml"
  --env-file "$here/$stage.env" --env-file "$secrets" --env-file "$here/obrazy.env")

case "$action" in
  up) exec "${compose[@]}" up -d --wait --remove-orphans ;;
  stop) exec "${compose[@]}" stop ;;
  # Removes the containers and the network; data lives in bind mounts of the stage directory.
  down) exec "${compose[@]}" down ;;
  threats) exec "${compose[@]}" exec -T update-server node dist/update-threats.js ;;
  ps) exec "${compose[@]}" ps ;;
  config) exec "${compose[@]}" config --quiet ;;
  *)
    usage
    exit 2
    ;;
esac
