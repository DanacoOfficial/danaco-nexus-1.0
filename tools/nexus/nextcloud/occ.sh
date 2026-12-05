#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Module:           tools/nexus/nextcloud/occ.sh
# Responsibility:   Runs the Nextcloud occ command with the service account.
# Dependencies:     bash, sudo (only when the caller is not the service account), FrankenPHP
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Polecenie administracyjne Nextcloud (occ) z uprawnieniami usługi. Wydanie nexus zawiera skrypt jako
# deploy/chmura/occ.sh, a polecenia uruchamia się z katalogu wydania, na przykład:
#   deploy/chmura/occ.sh status
#   deploy/chmura/occ.sh user:resetpassword admin      # nowe hasło logowania do chmury
#   deploy/chmura/occ.sh files:scan --all              # po ręcznym dodaniu plików na dysku
#
# Parametry (wartości z konfiguracji serwera; wszystkie wymagane, skrypt nie zawiera stałych hosta):
#   DANACO_NEXUS_1_CLOUD_ACCOUNT    konto usługi chmury
#   DANACO_NEXUS_1_CLOUD_DIRECTORY  katalog Nextcloud z kodem w podkatalogu nextcloud
#   DANACO_NEXUS_1_CLOUD_PHP_INI    katalog ustawień PHP
#   DANACO_NEXUS_1_CLOUD_TMP        pliki tymczasowe
#   DANACO_NEXUS_1_FRANKENPHP       plik wykonywalny FrankenPHP (inaczej DANACO_NEXUS_1_SERVICES_DIR/frankenphp/frankenphp)
# Nexus woła skrypt ze swoim środowiskiem, więc te wartości muszą być w środowisku usług API i procesu roboczego
# oraz w jednostce brokera occ etapu.
set -euo pipefail

for name in DANACO_NEXUS_1_CLOUD_ACCOUNT DANACO_NEXUS_1_CLOUD_DIRECTORY DANACO_NEXUS_1_CLOUD_PHP_INI DANACO_NEXUS_1_CLOUD_TMP; do
  if [ -z "${!name:-}" ]; then
    echo "occ.sh: brak ${name}" >&2
    exit 1
  fi
done
if [ "$(id -un)" != "$DANACO_NEXUS_1_CLOUD_ACCOUNT" ]; then
  # sudo czyści środowisko, więc parametry przekazujemy wprost.
  forwarded=()
  for name in DANACO_NEXUS_1_CLOUD_ACCOUNT DANACO_NEXUS_1_CLOUD_DIRECTORY DANACO_NEXUS_1_CLOUD_PHP_INI DANACO_NEXUS_1_CLOUD_TMP DANACO_NEXUS_1_FRANKENPHP DANACO_NEXUS_1_SERVICES_DIR; do
    if [ -n "${!name:-}" ]; then
      forwarded+=("$name=${!name}")
    fi
  done
  exec sudo -u "$DANACO_NEXUS_1_CLOUD_ACCOUNT" env "${forwarded[@]}" "$(readlink -f "${BASH_SOURCE[0]}")" "$@"
fi
frankenphp="${DANACO_NEXUS_1_FRANKENPHP:-}"
if [ -z "$frankenphp" ] && [ -n "${DANACO_NEXUS_1_SERVICES_DIR:-}" ]; then
  frankenphp="${DANACO_NEXUS_1_SERVICES_DIR}/frankenphp/frankenphp"
fi
if [ -z "$frankenphp" ] || [ ! -x "$frankenphp" ]; then
  echo "occ.sh: ustaw DANACO_NEXUS_1_FRANKENPHP albo DANACO_NEXUS_1_SERVICES_DIR (plik FrankenPHP musi być wykonywalny)" >&2
  exit 1
fi
export PHP_INI_SCAN_DIR="$DANACO_NEXUS_1_CLOUD_PHP_INI" TMPDIR="$DANACO_NEXUS_1_CLOUD_TMP" HOME="$DANACO_NEXUS_1_CLOUD_DIRECTORY"
cd "$DANACO_NEXUS_1_CLOUD_DIRECTORY/nextcloud"
exec "$frankenphp" php-cli occ "$@"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
