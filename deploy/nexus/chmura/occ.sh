#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Polecenie administracyjne Nextcloud (occ) z uprawnieniami usługi, np.:
#   deploy/chmura/occ.sh status
#   deploy/chmura/occ.sh user:resetpassword admin      # nowe hasło logowania do chmury
#   deploy/chmura/occ.sh files:scan --all              # po ręcznym dodaniu plików na dysku
#
# Konto i ścieżki to parametry instalacji; bez nich obowiązuje układ produkcji ns341156
# (/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus):
#   NEXUS_CHMURA_KONTO    konto usługi [danaco-nexus],
#   NEXUS_CHMURA_KATALOG  katalog Nextcloud z kodem w nextcloud/ [dane/nextcloud],
#   NEXUS_CHMURA_PHP_INI  katalog ustawień PHP [konfiguracja/chmura/php],
#   NEXUS_CHMURA_TMP      pliki tymczasowe [dane/tmp].
# Nexus woła skrypt ze swoim środowiskiem (chmura_konta.occ_uslugi), więc inne wartości muszą
# być w środowisku usług API i procesu roboczego (produkcja.env).
set -euo pipefail

PRODUKCJA=/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus
KONTO="${NEXUS_CHMURA_KONTO:-danaco-nexus}"
KATALOG="${NEXUS_CHMURA_KATALOG:-$PRODUKCJA/data/nextcloud}"
PHP_INI="${NEXUS_CHMURA_PHP_INI:-$PRODUKCJA/config/chmura/php}"
TYMCZASOWE="${NEXUS_CHMURA_TMP:-$PRODUKCJA/data/tmp}"
if [ "$(id -un)" != "$KONTO" ]; then
    # sudo czyści środowisko, więc ustawione parametry przekazujemy wprost.
    polecenie=(sudo -u "$KONTO")
    parametry=()
    for nazwa in NEXUS_CHMURA_KONTO NEXUS_CHMURA_KATALOG NEXUS_CHMURA_PHP_INI NEXUS_CHMURA_TMP; do
        if [ -n "${!nazwa:-}" ]; then
            parametry+=("$nazwa=${!nazwa}")
        fi
    done
    if [ "${#parametry[@]}" -gt 0 ]; then
        polecenie+=(env "${parametry[@]}")
    fi
    exec "${polecenie[@]}" "$(readlink -f "${BASH_SOURCE[0]}")" "$@"
fi
# FrankenPHP usług Nexusa (ten sam, na którym działa chmura).
FRANKENPHP=/danaco-nexus/danaco-services/frankenphp/frankenphp
export PHP_INI_SCAN_DIR="$PHP_INI" TMPDIR="$TYMCZASOWE" HOME="$KATALOG"
cd "$KATALOG/nextcloud"
exec "$FRANKENPHP" php-cli occ "$@"
