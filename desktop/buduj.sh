#!/usr/bin/env bash
# Instalator Nexus Desktop dla Windows z podpisem Authenticode, budowany na Linuksie (Z48).
#
#   desktop/buduj.sh [--bez-podpisu]
#
# 1. npm ci z desktop/package-lock.json.
# 2. electron-builder --win --dir: aplikacja w dist/win-unpacked.
# 3. Podpis aplikacji (Nexus Desktop.exe) — zanim trafi do instalatora (desktop/podpisz.sh).
# 4. electron-builder --win nsis --prepackaged: instalator z już podpisaną aplikacją.
# 5. Podpis instalatora i suma SHA-256 obok (<instalator>.sha256).
#
# Certyfikat i hasło: NEXUS_PODPIS_PFX, NEXUS_PODPIS_HASLO_PLIK (desktop/podpisz.sh). Bez nich budowa
# odmawia — instalator bez podpisu tylko jawnie, `--bez-podpisu` (stan do decyzji D23: Windows
# SmartScreen ostrzega przed nieznanym wydawcą). Orkiestrację w bramce wydań robi Z53.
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
NODE_BIN=/danaco-nexus/danaco-programs/kod/node/bin
if [ -d "$NODE_BIN" ]; then export PATH="$NODE_BIN:$PATH"; fi

if [ "$PODPIS" -eq 1 ] && [ -z "${NEXUS_PODPIS_PFX:-}" ]; then
  echo "Brak certyfikatu podpisu (NEXUS_PODPIS_PFX, decyzja D23). Instalator bez podpisu: $0 --bez-podpisu" >&2
  exit 1
fi

npm ci --no-audit --no-fund >&2
rm -rf dist
# Wersja z wydania (deploy/wydania/klienci.sh) tylko w metadanych budowy — package.json zostaje.
WERSJA=()
if [ -n "${NEXUS_WERSJA:-}" ]; then WERSJA=("-c.extraMetadata.version=$NEXUS_WERSJA"); fi
# Nazwa wydawcy z certyfikatu (CN) trafia do app-update.yml: tylko z nią electron-updater sprawdza podpis
# pobranego instalatora, a aplikacja bez niej nie włącza automatycznych aktualizacji (src/aktualizacje.js).
if [ -n "${NEXUS_PODPIS_WYDAWCA:-}" ]; then WERSJA+=("-c.win.signtoolOptions.publisherName=$NEXUS_PODPIS_WYDAWCA"); fi
npx electron-builder --win --dir --x64 "${WERSJA[@]}" >&2
APLIKACJA_EXE="dist/win-unpacked/Nexus Desktop.exe"
[ -f "$APLIKACJA_EXE" ] || { echo "electron-builder nie zbudował $APLIKACJA_EXE." >&2; exit 1; }
if [ "$PODPIS" -eq 1 ]; then
  bash "$KATALOG/podpisz.sh" "$APLIKACJA_EXE" >&2
fi

npx electron-builder --win nsis --x64 --prepackaged dist/win-unpacked "${WERSJA[@]}" >&2
INSTALATOR="$(find dist -maxdepth 1 -type f -name 'Nexus-Desktop-Setup-*.exe' | sort | tail -n 1)"
[ -n "$INSTALATOR" ] || { echo "electron-builder nie zbudował instalatora (dist/Nexus-Desktop-Setup-*.exe)." >&2; exit 1; }
if [ "$PODPIS" -eq 1 ]; then
  bash "$KATALOG/podpisz.sh" "$INSTALATOR" >&2
else
  echo "UWAGA: instalator bez podpisu Authenticode (--bez-podpisu) — SmartScreen ostrzeże użytkownika." >&2
fi
( cd "$(dirname "$INSTALATOR")" && sha256sum "$(basename "$INSTALATOR")" > "$(basename "$INSTALATOR").sha256" )
# Kanał aktualizacji: latest.yml z sumą podpisanego instalatora (electron-builder liczy ją przed podpisem).
# Publikacja to położenie latest.yml i instalatora w katalogu kanału serwera (NEXUS_AKTUALIZACJE_DESKTOP_DIR);
# .blockmap z tej budowy nie jest publikowany, bo opisuje instalator sprzed podpisu.
node "$KATALOG/latest-yml.js" "$INSTALATOR" >&2
printf '%s\n' "$KATALOG/$INSTALATOR"
