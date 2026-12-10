#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-mail-server/render-host-plan.sh
# Responsibility:   Implements render-host-plan.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Renders the Stalwart plan of the production server host from the host environment file with the same generator the
# container stacks use (packages/nexus-mail-stalwart-plan), so there is one source of plan objects. The environment
# file belongs to the server configuration, not to the repository: DANACO_NEXUS_1_MAIL_HOST_ENVIRONMENT names it.
#
#   tools/nexus-mail-server/render-host-plan.sh <katalog>            writes konfiguracja-start.ndjson and konfiguracja.ndjson
#   tools/nexus-mail-server/render-host-plan.sh --check <katalog>    fails when the files in <katalog> differ from the rendering
#
# konfiguracja-start.ndjson: first stage (internal directory, passwords from files); konfiguracja.ndjson: final
# stage (mail-token directory as default, no account credentials). <katalog> is deploy/poczta of the
# repository `nexus`, which applies the files with zastosuj.sh. The plan holds no secret values.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
root="$(cd "$here/../.." && pwd -P)"
environment="${DANACO_NEXUS_1_MAIL_HOST_ENVIRONMENT:?set DANACO_NEXUS_1_MAIL_HOST_ENVIRONMENT to the host environment file of the plan}"
if [ ! -f "$environment" ]; then
  echo "render-host-plan: no environment file $environment" >&2
  exit 1
fi

check=0
if [ "${1:-}" = --check ]; then
  check=1
  shift
fi
target="${1:?usage: render-host-plan.sh [--check] <katalog>}"

if [ ! -f "$root/packages/nexus-mail-stalwart-plan/dist/cli.js" ]; then
  pnpm --dir "$root" --filter @nexus-mail/stalwart-plan run build >&2
fi
cli="$root/packages/nexus-mail-stalwart-plan/dist/cli.js"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
node "$cli" "$environment" --without-oidc >"$work/konfiguracja-start.ndjson"
node "$cli" "$environment" >"$work/konfiguracja.ndjson"

status=0
for name in konfiguracja-start.ndjson konfiguracja.ndjson; do
  if [ "$check" -eq 1 ]; then
    if ! cmp -s "$work/$name" "$target/$name"; then
      echo "render-host-plan: $target/$name differs from the rendering of $environment" >&2
      status=1
    fi
  else
    install -m 0644 "$work/$name" "$target/$name"
  fi
done
exit "$status"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
