#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-one-browser/scripts/publish-play.sh
# Responsibility:   Implements publish-play.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Uploads the signed AAB of Nexus One to Google Play (docs/android-plan.md, stage C).
# Usage: publish-play.sh <file.aab> [track] [release status]
#   track: internal (default), alpha, beta or production
#   release status: draft (default) or completed; only the internal track takes "completed"
# The upload makes a draft release: the owner decides in Play Console when it reaches users
# (/wydanie). Metadata, screenshots and the store entry are kept in Play Console.
#
# The service account of the Google Play Developer API is a JSON key file; its path is
# DANACO_NEXUS_1_ONE_PLAY_KEY, default $DANACO_NEXUS_1_SECRETS_DIR/nexus-one/google-play-konto.json.
# The account needs the permission to release apps in the Play Console of pl.danaco.nexusone.
# Needs fastlane (supply) and the AAB of package-android.sh.
set -euo pipefail

aab="$(realpath "${1:?usage: publish-play.sh <file.aab> [track] [release status]}")"
track="${2:-internal}"
status="${3:-draft}"
export DANACO_NEXUS_1_ONE_PLAY_KEY="${DANACO_NEXUS_1_ONE_PLAY_KEY:-${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}/nexus-one/google-play-konto.json}"
[[ -r "${DANACO_NEXUS_1_ONE_PLAY_KEY}" ]] || {
  echo "the service account key is not readable: ${DANACO_NEXUS_1_ONE_PLAY_KEY}" >&2
  exit 3
}

cd "$(dirname "$0")/../build/android"
fastlane upload "aab:${aab}" "track:${track}" "release_status:${status}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
