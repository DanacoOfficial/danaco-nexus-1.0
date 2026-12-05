#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# shellcheck disable=SC2329  # random, signing_key, url and valkey_url are run by `create` through "$@"
# Creates the secrets and data directories of a Nexus Mail stage on the danaco-nexus host (run as root).
#
#   zaloz-etap.sh production|staging [--sprawdz] [--wlasciciele <sub>[,<sub>…]]   (the former produkcja|przedsionek work too)
#
# Existing files are never changed. New secrets are random (or, for the signing key, an EC P-256 key) and are
# written with umask 077 first; their values appear nowhere on the screen. The script reports names only.
# `home_app_key` comes from Nexus Home (`nexus-home-cli klucz-aplikacji nexus-mail`) and is only checked for.
# The password of PostgreSQL and the two database URLs are made together, so they always agree.
#
# --sprawdz        lists what would be created and what is missing; changes nothing
# --wlasciciele    Nexus Home accounts (`sub`) that become platform owners of the portal (platform-owners.env)
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
stage="${1:-}"
case "$stage" in
  production | produkcja) variant=production ;;
  staging | przedsionek) variant=staging ;;
  *)
    echo "usage: $0 production|staging [--sprawdz] [--wlasciciele <sub>,…] (the former produkcja|przedsionek work too)" >&2
    exit 2
    ;;
esac
shift
check=0
owners=''
while [ $# -gt 0 ]; do
  case "$1" in
    --sprawdz) check=1 ;;
    --wlasciciele)
      owners="${2:?--wlasciciele needs a value}"
      shift
      ;;
    *)
      echo "unknown option: $1" >&2
      exit 2
      ;;
  esac
  shift
done

settings="$here/$variant.env"
setting() { sed -n "s/^$1=//p" "$settings" | tail -n 1; }
secrets_dir="$(setting SECRETS_DIR)"
data_dir="$(setting DATA_DIR)"
port_postgres="$(setting PORT_POSTGRES)"
[ -n "$secrets_dir" ] && [ -n "$data_dir" ] && [ -n "$port_postgres" ] || {
  echo "$settings lacks SECRETS_DIR, DATA_DIR or PORT_POSTGRES" >&2
  exit 1
}
if [ "$check" -eq 0 ] && [ "$(id -u)" -ne 0 ]; then
  echo "run as root (sudo), or use --sprawdz" >&2
  exit 1
fi

missing=0
say() { printf '%s\n' "$*"; }

# Creates the file from the command output unless it exists; the command's stdout never reaches the screen.
create() { # name command…
  local name="$1" file
  shift
  file="$secrets_dir/$name"
  if [ -s "$file" ]; then
    say "present: $name"
  elif [ "$check" -eq 1 ]; then
    say "would create: $name"
    missing=$((missing + 1))
  else
    (umask 027 && "$@" >"$file")
    say "created: $name"
  fi
}

random() { openssl rand -base64 32 | tr -d '\n'; }
signing_key() { openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256; }

if [ "$check" -eq 0 ]; then
  install -d -m 0700 -o root -g root "$secrets_dir"
  install -d -m 0755 "$data_dir/postgres" "$data_dir/valkey" "$data_dir/desktop-releases"
fi

# The database password exists before the URLs that contain it; an existing password is reused.
create postgres_password random
password=''
[ -s "$secrets_dir/postgres_password" ] && password="$(cat "$secrets_dir/postgres_password")"
encoded() { printf %s "$1" | jq -sRr @uri; }
# Production runs the services on the host network (compose.host-mail.yaml) and reaches the published loopback
# ports; the staging services stay on the Compose network and reach the containers by name.
if [ "$variant" = production ]; then
  postgres_at="127.0.0.1:$port_postgres"
  valkey_at="127.0.0.1:$(setting PORT_VALKEY)"
else
  postgres_at="postgres:5432"
  valkey_at="valkey:6379"
fi
url() { printf 'postgres://nexus:%s@%s/%s' "$(encoded "$password")" "$postgres_at" "$1"; }
if [ -n "$password" ]; then
  create control_plane_database_url url control
  create admin_database_url url admin
else
  say "would create: control_plane_database_url, admin_database_url (after postgres_password)"
fi

# Valkey asks for a password (ADR-0092); each application gets the address of its own database with it.
create valkey_password random
valkey_secret=''
[ -s "$secrets_dir/valkey_password" ] && valkey_secret="$(cat "$secrets_dir/valkey_password")"
valkey_url() { printf 'redis://:%s@%s/%s' "$(encoded "$valkey_secret")" "$valkey_at" "$1"; }
if [ -n "$valkey_secret" ]; then
  create web_valkey_url valkey_url 2
  create center_valkey_url valkey_url 3
  create admin_valkey_url valkey_url 4
else
  say "would create: web_valkey_url, center_valkey_url, admin_valkey_url (after valkey_password)"
fi

for name in control_plane_service_token booking_service_token home_service_token home_event_secret webhook_secret web_session_key center_session_key admin_session_key; do
  create "$name" random
done
create mail_token_signing_key signing_key

if [ ! -s "$secrets_dir/home_app_key" ]; then
  say "MISSING: home_app_key — nexus-home-cli klucz-aplikacji nexus-mail, then its hash in NEXUS_HOME_KLUCZE_APLIKACJI"
  missing=$((missing + 1))
fi

owners_file="$secrets_dir/platform-owners.env"
if [ -s "$owners_file" ]; then
  say "present: platform-owners.env"
elif [ -n "$owners" ]; then
  if [ "$check" -eq 1 ]; then
    say "would create: platform-owners.env"
  else
    (umask 027 && printf 'PLATFORM_OWNERS=%s\n' "$owners" >"$owners_file")
    say "created: platform-owners.env"
  fi
else
  say "MISSING: platform-owners.env — repeat with --wlasciciele <sub>,… (accounts that open the admin portal first)"
  missing=$((missing + 1))
fi

if [ "$variant" = production ]; then
  # The key of the host mail server's administrator is made by deploy/poczta/zastosuj.sh in recovery mode.
  say "later: $secrets_dir/stalwart/stalwart_api_key (nexus/deploy/poczta/zastosuj.sh --recovery)"
  # The signing key of webhooks is shared between the control plane and the mail server's environment file.
  mail_env=${NEXUS_MAIL_SECRETS_DIR:?ustaw NEXUS_MAIL_SECRETS_DIR}/stalwart.env
  if grep -qs '^NEXUS_WEBHOOK_KEY=' "$mail_env"; then
    say "present: NEXUS_WEBHOOK_KEY in danaco-mail/stalwart.env"
  elif [ "$check" -eq 1 ] || [ ! -s "$secrets_dir/webhook_secret" ]; then
    say "would write: NEXUS_WEBHOOK_KEY in danaco-mail/stalwart.env (same value as webhook_secret)"
  else
    (umask 077 && printf 'NEXUS_WEBHOOK_KEY=%s\n' "$(cat "$secrets_dir/webhook_secret")" >>"$mail_env")
    chown danaco-nexus-mail-gateway:danaco-nexus-mail-gateway "$mail_env"
    say "written: NEXUS_WEBHOOK_KEY in danaco-mail/stalwart.env"
  fi
fi

# Owner, mode and ACL of the files (0640 root:root, ACL for the container users that read them) and the
# credentials directory of the mail server.
if [ "$check" -eq 0 ]; then
  bash "$here/uprawnienia-sekretow.sh" "$stage"
else
  bash "$here/uprawnienia-sekretow.sh" "$stage" --sprawdz || missing=$((missing + 1))
fi

[ "$check" -eq 1 ] && [ "$missing" -gt 0 ] && exit 1
exit 0
