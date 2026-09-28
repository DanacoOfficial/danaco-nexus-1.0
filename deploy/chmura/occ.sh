#!/usr/bin/env bash
# Polecenie administracyjne Nextcloud (occ) z uprawnieniami usługi, np.:
#   deploy/chmura/occ.sh status
#   deploy/chmura/occ.sh user:resetpassword admin      # nowe hasło logowania do chmury
#   deploy/chmura/occ.sh files:scan --all              # po ręcznym dodaniu plików na dysku
#
# Konto i ścieżki to parametry instalacji; bez nich obowiązuje układ serwera ns3066572:
#   NEXUS_CHMURA_KONTO    konto usługi,
#   NEXUS_CHMURA_KATALOG  katalog Nextcloud z kodem w nextcloud/ (dane/nextcloud projektu),
#   NEXUS_CHMURA_PHP_INI  katalog ustawień PHP (deploy/chmura/php),
#   NEXUS_CHMURA_TMP      pliki tymczasowe (dane/tmp).
# Nexus woła skrypt ze swoim środowiskiem (chmura_konta.occ_uslugi), więc na innym serwerze
# parametry muszą być w środowisku usług API i procesu roboczego.
set -euo pipefail

PROJEKT=/danaco/projekty/danaco-nexus
KONTO="${NEXUS_CHMURA_KONTO:-danaco-serwis}"
KATALOG="${NEXUS_CHMURA_KATALOG:-$PROJEKT/dane/nextcloud}"
PHP_INI="${NEXUS_CHMURA_PHP_INI:-$PROJEKT/deploy/chmura/php}"
TYMCZASOWE="${NEXUS_CHMURA_TMP:-$PROJEKT/dane/tmp}"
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
# FrankenPHP w układzie /danaco/programy według dziedzin (ns341156) albo w starym.
FRANKENPHP=/danaco/programy/uslugi/frankenphp/frankenphp
[ -x "$FRANKENPHP" ] || FRANKENPHP=/danaco/programy/frankenphp/frankenphp
export PHP_INI_SCAN_DIR="$PHP_INI" TMPDIR="$TYMCZASOWE" HOME="$KATALOG"
cd "$KATALOG/nextcloud"
exec "$FRANKENPHP" php-cli occ "$@"
