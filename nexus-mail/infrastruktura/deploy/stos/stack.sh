#!/usr/bin/env bash
# Runs the Nexus Mail stack of a stage from the release this file belongs to (unit danaco-nexus-mail@<etap>).
#
#   stack.sh przedsionek|produkcja up|stop|down|ps|config
#
# Compose project nexus-mail-<etap>: compose.yaml with compose.host.yaml and the stage overlay
# (produkcja: compose.host-mail.yaml — the host mail server; przedsionek: compose.host-staging.yaml — its own).
# Public settings: <etap>.env next to this file; secrets and data: SECRETS_DIR and DATA_DIR of that file;
# image tags of the release: obrazy.env, written by the release build (repozytorium/wydania/zbuduj.sh
# nexus-mail). A working tree has no obrazy.env, so the stack never runs from unreleased files.
# PLATFORM_OWNERS (sub of Nexus Home accounts) comes from SECRETS_DIR/platform-owners.env.
# `up` as root first runs uprawnienia-sekretow.sh (owner, mode and ACL of the secret files and of the credentials
# directory of the mail server).
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
compose_dir="$(cd "$here/../../compose" && pwd -P)"
usage() { echo "usage: $0 przedsionek|produkcja up|stop|down|ps|config" >&2; }

stage="${1:-}"
case "$stage" in
  produkcja) overlay=compose.host-mail.yaml ;;
  przedsionek) overlay=compose.host-staging.yaml ;;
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
secrets_dir="$(sed -n 's/^SECRETS_DIR=//p' "$here/$stage.env")"
owners="$secrets_dir/platform-owners.env"
env_files=(--env-file "$here/$stage.env")
if [ -f "$owners" ]; then env_files+=(--env-file "$owners"); fi
# The image tags come last, so a stray line in the other files cannot point the stage at other images.
env_files+=(--env-file "$here/obrazy.env")
compose=(docker compose -p "nexus-mail-$stage" -f "$compose_dir/compose.yaml" -f "$compose_dir/compose.host.yaml"
  -f "$compose_dir/$overlay")
# Optional parts, on when the stage has what they need: accounts at other providers (sealing key in the stage
# secrets) and the assistant (NEXUS_API_URL in the stage settings; the image comes from obrazy.env).
if [ -s "$secrets_dir/connector_kek" ]; then compose+=(-f "$compose_dir/compose.external-accounts.yaml"); fi
# Push notifications (ADR-0074) need both secret files, either of them may be empty (platform off).
if [ -f "$secrets_dir/fcm_service_account" ] && [ -f "$secrets_dir/apns_key" ]; then
  compose+=(-f "$compose_dir/compose.push.yaml")
fi
if [ -s "$secrets_dir/turnstile_secret_key" ]; then compose+=(-f "$compose_dir/compose.captcha.yaml"); fi
if grep -q '^NEXUS_API_URL=.' "$here/$stage.env"; then compose+=(-f "$compose_dir/compose.host-assistant.yaml"); fi
compose+=("${env_files[@]}")

case "$action" in
  up)
    # Secret files are 0640 root:root with an ACL for the container users that read them, and the credentials
    # directory of the mail server exists with its owner before Docker would create it as root.
    if [ "$(id -u)" -eq 0 ]; then
      bash "$here/uprawnienia-sekretow.sh" "$stage"
    else
      echo "warning: not root, permissions of the secrets not checked (uprawnienia-sekretow.sh $stage)" >&2
    fi
    exec "${compose[@]}" up -d --wait --remove-orphans
    ;;
  stop) exec "${compose[@]}" stop ;;
  # Removes the containers and the network; data lives in bind mounts of the stage directory.
  down) exec "${compose[@]}" down ;;
  ps) exec "${compose[@]}" ps ;;
  config) exec "${compose[@]}" config --quiet ;;
  *)
    usage
    exit 2
    ;;
esac
