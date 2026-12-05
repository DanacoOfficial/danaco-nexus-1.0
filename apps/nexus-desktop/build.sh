#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-desktop/build.sh
# Responsibility:   Implements build.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Instalator Nexus Desktop dla Windows, budowany na Linuksie; podpisany Authenticode, gdy jest certyfikat.
#
#   desktop/buduj.sh [--bez-podpisu]
#
# 1. npm ci z desktop/package-lock.json.
# 2. electron-builder --win nsis: aplikacja, instalator i suma. Podpis wykonuje hak
#    win.signtoolOptions.sign (desktop/podpis-hak.js → desktop/podpisz.sh) dla każdego pliku PE:
#    aplikacji, resources/elevate.exe, deinstalatora i instalatora.
# 3. Kontrola w dzienniku budowy, że hak podpisał wszystkie cztery pliki.
# 4. Suma SHA-256 obok instalatora (<instalator>.sha256).
# 5. latest.yml z sumą podpisanego instalatora (desktop/latest-yml.js), kanał aktualizacji Desktop.
#
# Certyfikat i hasło: DANACO_NEXUS_1_SIGNATURE_PFX, DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE (pliki sekretów, desktop/podpisz.sh).
# Bez certyfikatu budowa daje instalator bez podpisu (dozwolone; Windows SmartScreen ostrzega wtedy przed nieznanym
# wydawcą, a aplikacja nie włącza automatycznych aktualizacji); z certyfikatem podpisuje. `--bez-podpisu` wymusza
# budowę bez podpisu mimo certyfikatu. Orkiestrację w kontroli wydań robi krok klientów natywnych.
# Ostatni wiersz wyjścia to ścieżka instalatora.
set -euo pipefail

KATALOG="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$KATALOG"
PODPIS=1
for argument in "$@"; do
  case "$argument" in
    --bez-podpisu) PODPIS=0 ;;
    *) echo "Nieznany argument: $argument (znany: --bez-podpisu)" >&2; exit 2 ;;
  esac
done
NODE_BIN=${DANACO_NEXUS_1_PROGRAMS_DIR:?ustaw DANACO_NEXUS_1_PROGRAMS_DIR}/code/node/bin
if [ -d "$NODE_BIN" ]; then export PATH="$NODE_BIN:$PATH"; fi

if [ "$PODPIS" -eq 1 ] && [ -z "${DANACO_NEXUS_1_SIGNATURE_PFX:-}" ]; then
  echo "Brak certyfikatu podpisu (DANACO_NEXUS_1_SIGNATURE_PFX) — budowa instalatora bez podpisu." >&2
  PODPIS=0
fi
# Hak podpisu jest wpisany w package.json na stałe; pliki pomija, gdy nie ma certyfikatu albo podano --bez-podpisu.
if [ "$PODPIS" -eq 1 ]; then unset DANACO_NEXUS_1_SIGNATURE_SKIP; else export DANACO_NEXUS_1_SIGNATURE_SKIP=1; fi

npm ci --no-audit --no-fund >&2
rm -rf dist
# Wersja z wydania (tools/nexus/release-checks/clients.sh) tylko w metadanych budowy — package.json zostaje.
WERSJA=()
if [ -n "${DANACO_NEXUS_1_VERSION:-}" ]; then WERSJA=("-c.extraMetadata.version=$DANACO_NEXUS_1_VERSION"); fi
# Nazwa wydawcy z certyfikatu (CN) trafia do app-update.yml: tylko z nią electron-updater sprawdza podpis
# pobranego instalatora, a aplikacja bez niej nie włącza automatycznych aktualizacji (src/updates.js).
if [ -n "${DANACO_NEXUS_1_SIGNATURE_PUBLISHER:-}" ]; then WERSJA+=("-c.win.signtoolOptions.publisherName=$DANACO_NEXUS_1_SIGNATURE_PUBLISHER"); fi
DZIENNIK="$(mktemp)"
trap 'rm -f "$DZIENNIK"' EXIT
npx electron-builder --win nsis --x64 "${WERSJA[@]}" 2>&1 | tee "$DZIENNIK" >&2
INSTALATOR="$(find dist -maxdepth 1 -type f -name 'Nexus-Desktop-Setup-*.exe' | sort | tail -n 1)"
[ -n "$INSTALATOR" ] || { echo "electron-builder nie zbudował instalatora (dist/Nexus-Desktop-Setup-*.exe)." >&2; exit 1; }
if [ "$PODPIS" -eq 1 ]; then
  for plik in "Nexus Desktop.exe" "elevate.exe" "__uninstaller.exe" "Nexus-Desktop-Setup-"; do
    grep -q "^podpisany: .*${plik}" "$DZIENNIK" || { echo "Hak podpisu nie podpisał pliku: $plik." >&2; exit 1; }
  done
else
  echo "UWAGA: instalator bez podpisu Authenticode — SmartScreen ostrzeże użytkownika." >&2
fi
( cd "$(dirname "$INSTALATOR")" && sha256sum "$(basename "$INSTALATOR")" > "$(basename "$INSTALATOR").sha256" )
# Kanał aktualizacji: latest.yml z sumą podpisanego instalatora. Publikacja to położenie latest.yml
# i instalatora w katalogu kanału serwera (DANACO_NEXUS_1_UPDATES_DESKTOP_DIR).
node "$KATALOG/latest-yml.js" "$INSTALATOR" >&2
printf '%s\n' "$KATALOG/$INSTALATOR"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
