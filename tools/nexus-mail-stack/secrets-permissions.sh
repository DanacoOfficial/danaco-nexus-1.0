#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-mail-stack/secrets-permissions.sh
# Responsibility:   Implements secrets-permissions.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Sets owner, mode and ACL of the secret files of a Nexus Mail stage on the server (run as root).
#
#   secrets-permissions.sh production|staging [--check]
#
# Docker Compose bind-mounts every secret file as it is on the host, so the container user reads it by the
# file's own owner, mode and ACL; the directory above it does not matter. Nothing is world-readable: files are
# root:root 0640 and each gets an ACL entry (u:<uid>:r) only for the users of the containers that read it.
#   uid 1000  node          control-plane, admin-api, web, account-center, admin  (node:24 image; staging)
#   uid 2000  stalwart      stalwart-init, stalwart                               (serwer/docker/stalwart-init)
#   uid 999   postgres      postgres reads POSTGRES_PASSWORD_FILE after the entrypoint drops root (postgres:18)
#   uid 100   curl_user     maintenance (curlimages/curl:8.16.0; staging)
#   uid 1076  danaco-nexus-mail  production: the services on the host network (the node services and maintenance)
#                           run as this host account (`user:` in compose.host-mail.yaml, decision D32)
#   uid 0     root          valkey reads valkey_password: its command is `sh -c`, so the image entrypoint does not
#                           switch to the valkey user, and root needs no ACL entry
# Directories that containers mount:
#   stalwart-credentials/   (staging, SECRETS_DIR) written by stalwart-init (uid 2000), read by the
#                           control plane (uid 1000): 2000:2000 0750, ACL u:1000:r-x, default ACL u:1000:r so that
#                           the key file created later is readable (stalwart-init creates it with mode 0640,
#                           API_KEY_FILE_MODE in compose.host-staging.yaml)
#   $STALWART_CREDENTIALS_DIR (production) written by the host mail server setup as root, read by the control plane:
#                           root:root 0750, ACL u:1076:r-x, key file 0640 with u:1076:r
#   tls/, dkim/             (staging) read by stalwart (uid 2000): root:root 0750 / 0640, ACL u:2000:r(-x)
# Idempotent: it can run again after any change (stack.sh runs it before `up`). Values are never printed.
#
# --check   changes nothing; lists the files whose owner, mode or ACL differ (exit 1)
set -euo pipefail

stage="${1:-}"
case "$stage" in
  production | staging) ;;
  *)
    echo "usage: $0 production|staging [--check]" >&2
    exit 2
    ;;
esac
check=0
case "${2:-}" in
  '') ;;
  --check) check=1 ;;
  *)
    echo "unknown option: $2" >&2
    exit 2
    ;;
esac
if [ "$check" -eq 0 ] && [ "$(id -u)" -ne 0 ]; then
  echo "run as root (sudo), or use --check" >&2
  exit 1
fi
command -v setfacl >/dev/null || {
  echo "setfacl is missing (package acl)" >&2
  exit 1
}

settings="${DANACO_NEXUS_1_STACK_SETTINGS_DIR:?set DANACO_NEXUS_1_STACK_SETTINGS_DIR}/$stage.env"
setting() { sed -n "s/^$1=//p" "$settings" | tail -n 1; }
secrets_dir="$(setting SECRETS_DIR)"
[ -n "$secrets_dir" ] || {
  echo "$settings lacks SECRETS_DIR" >&2
  exit 1
}
credentials_dir="$(setting STALWART_CREDENTIALS_DIR)"
if [ "$stage" = staging ]; then credentials_dir="$secrets_dir/stalwart-credentials"; fi

node_uid=1000
stalwart_uid=2000
postgres_uid=999
curl_uid=100
if [ "$stage" = production ]; then
  node_uid=1076
  curl_uid=1076
fi

# name → uids of the containers that read it (compose.yaml, compose.host.yaml, compose.external-accounts.yaml,
# compose.push.yaml)
declare -A readers=(
  [postgres_password]="$postgres_uid"
  [control_plane_database_url]="$node_uid"
  [admin_database_url]="$node_uid"
  [control_plane_service_token]="$node_uid $curl_uid"
  [booking_service_token]="$node_uid"
  [home_service_token]="$node_uid"
  [home_event_secret]="$node_uid"
  [valkey_password]=""
  [web_valkey_url]="$node_uid"
  [center_valkey_url]="$node_uid"
  [admin_valkey_url]="$node_uid"
  [webhook_secret]="$node_uid $stalwart_uid"
  [home_app_key]="$node_uid"
  [mail_token_signing_key]="$node_uid"
  [stalwart_admin_password]="$stalwart_uid"
  [stalwart_system_password]="$stalwart_uid"
  [web_session_key]="$node_uid"
  [center_session_key]="$node_uid"
  [admin_session_key]="$node_uid"
  [connector_kek]="$node_uid"
  [google_oauth_client_secret]="$node_uid"
  [microsoft_oauth_client_secret]="$node_uid"
  [fcm_service_account]="$node_uid"
  [apns_key]="$node_uid"
)

differences=0
say() { printf '%s\n' "$*"; }
# ACL entries by number: without --numeric getfacl prints names, and the uids of the containers have none.
getfacl() { command getfacl --numeric "$@"; }

# True when the file has owner $2:$3, mode $4 and a named-user ACL entry r for every uid in $5….
state_ok() { # file owner group mode uid…
  local file="$1" owner="$2" group="$3" mode="$4" uid acl
  shift 4
  [ "$(stat -c '%u:%g' "$file")" = "$owner:$group" ] || return 1
  [ "$(stat -c '%a' "$file")" = "$mode" ] || return 1
  acl="$(getfacl --omit-header --absolute-names "$file")"
  for uid in "$@"; do
    printf '%s\n' "$acl" | grep -qx "user:$uid:r.*" || return 1
  done
  [ "$(printf '%s\n' "$acl" | grep -c '^user:[0-9]')" -eq "$#" ]
}

# Sets a file: owner $2:$3, mode 0640, ACL r for the uids that follow (and no other named entry).
set_file() { # file owner group uid…
  local file="$1" owner="$2" group="$3" uid
  shift 3
  if state_ok "$file" "$owner" "$group" 640 "$@"; then
    say "ok: ${file#"$secrets_dir"/}"
    return 0
  fi
  differences=$((differences + 1))
  if [ "$check" -eq 1 ]; then
    say "differs: ${file#"$secrets_dir"/}"
    return 0
  fi
  chown "$owner:$group" "$file"
  chmod 0640 "$file"
  setfacl -b "$file"
  for uid in "$@"; do setfacl -m "u:$uid:r" "$file"; done
  say "set: ${file#"$secrets_dir"/} (0640, ACL for uid $*)"
}

# Sets a directory: owner $2:$3, mode 0750, ACL r-x and default ACL r for uid $4, files inside via set_file.
set_directory() { # dir owner group uid
  local dir="$1" owner="$2" group="$3" uid="$4" file acl
  if [ ! -d "$dir" ]; then
    differences=$((differences + 1))
    if [ "$check" -eq 1 ]; then
      say "missing: $dir"
      return 0
    fi
    install -d -m 0750 -o "$owner" -g "$group" "$dir"
    say "created: $dir"
  fi
  acl="$(getfacl --omit-header --absolute-names "$dir")"
  if [ "$(stat -c '%u:%g %a' "$dir")" != "$owner:$group 750" ] ||
    ! printf '%s\n' "$acl" | grep -qx "user:$uid:r-x" ||
    ! printf '%s\n' "$acl" | grep -qx "default:user:$uid:r--"; then
    differences=$((differences + 1))
    if [ "$check" -eq 1 ]; then
      say "differs: $dir"
    else
      chown "$owner:$group" "$dir"
      chmod 0750 "$dir"
      setfacl -b "$dir"
      setfacl -m "u:$uid:r-x" "$dir"
      setfacl -d -m "u:$uid:r" "$dir"
      say "set: $dir (0750, ACL for uid $uid)"
    fi
  else
    say "ok: $dir"
  fi
  while IFS= read -r -d '' file; do
    set_file "$file" "$owner" "$group" "$uid"
  done < <(find "$dir" -mindepth 1 -maxdepth 1 -type f -print0)
}

# A tree mounted read-only by the mail server (tls, dkim): root:root, directories 0750 / files 0640, ACL for uid.
set_tree() { # dir uid
  local dir="$1" uid="$2" entry
  [ -d "$dir" ] || return 0
  while IFS= read -r -d '' entry; do
    if [ -d "$entry" ]; then
      if [ "$(stat -c '%u:%g %a' "$entry")" = "0:0 750" ] &&
        getfacl --omit-header --absolute-names "$entry" | grep -qx "user:$uid:r-x"; then
        continue
      fi
      differences=$((differences + 1))
      if [ "$check" -eq 1 ]; then
        say "differs: ${entry#"$secrets_dir"/}"
      else
        chown 0:0 "$entry"
        chmod 0750 "$entry"
        setfacl -b "$entry"
        setfacl -m "u:$uid:r-x" "$entry"
        say "set: ${entry#"$secrets_dir"/} (0750, ACL for uid $uid)"
      fi
    else
      set_file "$entry" 0 0 "$uid"
    fi
  done < <(find "$dir" -print0)
}

for name in "${!readers[@]}"; do
  file="$secrets_dir/$name"
  [ -f "$file" ] || continue
  # One entry per uid: on production the node services and maintenance share uid 1076.
  # shellcheck disable=SC2086  # the uid list is space-separated on purpose
  read -r -a uids <<<"$(printf '%s\n' ${readers[$name]} | sort -nu | tr '\n' ' ')"
  set_file "$file" 0 0 "${uids[@]}"
done
if [ -f "$secrets_dir/platform-owners.env" ]; then
  # Read as root by stack.sh (--env-file); no container reads it.
  if [ "$(stat -c '%u:%g %a' "$secrets_dir/platform-owners.env")" != "0:0 640" ]; then
    differences=$((differences + 1))
    if [ "$check" -eq 1 ]; then
      say "differs: platform-owners.env"
    else
      chown 0:0 "$secrets_dir/platform-owners.env"
      chmod 0640 "$secrets_dir/platform-owners.env"
      say "set: platform-owners.env (0640)"
    fi
  fi
fi

if [ "$stage" = staging ]; then
  set_directory "$credentials_dir" "$stalwart_uid" "$stalwart_uid" "$node_uid"
  set_tree "$secrets_dir/tls" "$stalwart_uid"
  set_tree "$secrets_dir/dkim" "$stalwart_uid"
elif [ -n "$credentials_dir" ]; then
  set_directory "$credentials_dir" 0 0 "$node_uid"
fi

if [ "$check" -eq 1 ] && [ "$differences" -gt 0 ]; then
  say "$differences difference(s)"
  exit 1
fi
exit 0

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
