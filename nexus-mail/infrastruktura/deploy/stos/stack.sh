#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Runs the Nexus Mail stack of a stage from the release this file belongs to (unit danaco-nexus-mail@<etap>).
#
#   stack.sh staging|production|przedsionek|produkcja up|stop|down|ps|config
#
# Compose project nexus-mail-<staging|production>: compose.yaml with compose.host.yaml and the stage overlay
# (production: compose.host-mail.yaml — the host mail server; staging: compose.host-staging.yaml — its own).
# Public settings: <stage>.env next to this file; secrets and data: SECRETS_DIR and DATA_DIR of that file;
# image tags of the release: obrazy.env, written by the release build (repozytorium/wydania/zbuduj.sh
# nexus-mail). A working tree has no obrazy.env, so the stack never runs from unreleased files.
# PLATFORM_OWNERS (sub of Nexus Home accounts) comes from SECRETS_DIR/platform-owners.env.
# `up` as root first runs uprawnienia-sekretow.sh (owner, mode and ACL of the secret files and of the credentials
# directory of the mail server).
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
compose_dir="$(cd "$here/../../compose" && pwd -P)"
usage() { echo "usage: $0 staging|production|przedsionek|produkcja up|stop|down|ps|config (legacy: przedsionek|staging|produkcja|production)" >&2; }

# The stage is accepted in both languages: stage is the Polish name (the former project, env file and secrets
# script argument), stage_en the canonical English one.
stage="${1:-}"
case "$stage" in
  produkcja | production)
    stage=produkcja
    stage_en=production
    overlay=compose.host-mail.yaml
    ;;
  przedsionek | staging)
    stage=przedsionek
    stage_en=staging
    overlay=compose.host-staging.yaml
    ;;
  *)
    usage
    exit 2
    ;;
esac
action="${2:-}"
if [ ! -f "$here/obrazy.env" ]; then
  echo "$here/obrazy.env is missing: the stack runs only from a release (repozytorium/wydania/zbuduj.sh nexus-mail)" >&2
  exit 1
fi
# Public settings: staging.env or production.env; releases built before the rename carry <przedsionek|produkcja>.env.
stage_env="$here/$stage_en.env"
[ -f "$stage_env" ] || stage_env="$here/$stage.env"
secrets_dir="$(sed -n 's/^SECRETS_DIR=//p' "$stage_env")"
owners="$secrets_dir/platform-owners.env"
env_files=(--env-file "$stage_env")
if [ -f "$owners" ]; then env_files+=(--env-file "$owners"); fi
# The image tags come last, so a stray line in the other files cannot point the stage at other images.
env_files+=(--env-file "$here/obrazy.env")
# The former project nexus-mail-<przedsionek|produkcja> is removed once by `up`; stop and down handle it too.
project="nexus-mail-$stage_en"
legacy_project="nexus-mail-$stage"
compose=(docker compose -p "$project" -f "$compose_dir/compose.yaml" -f "$compose_dir/compose.host.yaml"
  -f "$compose_dir/$overlay")
# Optional parts, on when the stage has what they need: accounts at other providers (sealing key in the stage
# secrets) and the assistant (NEXUS_API_URL in the stage settings; the image comes from obrazy.env).
if [ -s "$secrets_dir/connector_kek" ]; then compose+=(-f "$compose_dir/compose.external-accounts.yaml"); fi
# Push notifications (ADR-0074) need both secret files, either of them may be empty (platform off).
if [ -f "$secrets_dir/fcm_service_account" ] && [ -f "$secrets_dir/apns_key" ]; then
  compose+=(-f "$compose_dir/compose.push.yaml")
fi
if grep -q '^NEXUS_API_URL=.' "$stage_env"; then
  compose+=(-f "$compose_dir/compose.host-assistant.yaml")
  # Production: the webmail runs on the host network, so the assistant joins it (compose.host-mail-assistant.yaml).
  if [ "$stage_en" = production ]; then compose+=(-f "$compose_dir/compose.host-mail-assistant.yaml"); fi
fi
compose+=("${env_files[@]}")

# Container IDs (all states) of a project.
containers_all() { docker ps -aq --filter "label=com.docker.compose.project=$1"; }
# Removes the former project; without volumes, data lives in bind mounts. Its containers hold the host ports.
retire_legacy() { docker compose -p "$legacy_project" down --remove-orphans; }

case "$action" in
  up)
    # Secret files are 0640 root:root with an ACL for the container users that read them, and the credentials
    # directory of the mail server exists with its owner before Docker would create it as root.
    if [ "$(id -u)" -eq 0 ]; then
      bash "$here/uprawnienia-sekretow.sh" "$stage"
    else
      echo "warning: not root, permissions of the secrets not checked (uprawnienia-sekretow.sh $stage)" >&2
    fi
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
  ps) exec "${compose[@]}" ps ;;
  config) exec "${compose[@]}" config --quiet ;;
  *)
    usage
    exit 2
    ;;
esac
