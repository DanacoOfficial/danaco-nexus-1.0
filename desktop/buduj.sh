#!/usr/bin/env bash
# Instalator Nexus Desktop dla Windows z podpisem Authenticode, budowany na Linuksie.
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
# Certyfikat i hasło: NEXUS_PODPIS_PFX, NEXUS_PODPIS_HASLO_PLIK (pliki sekretów, desktop/podpisz.sh).
# Bez nich budowa odmawia — instalator bez podpisu tylko jawnie, `--bez-podpisu` (stan do decyzji właściciela o certyfikacie:
# Windows SmartScreen ostrzega przed nieznanym wydawcą). Orkiestrację w bramce wydań robi krok klientów natywnych.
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
  echo "Brak certyfikatu podpisu (NEXUS_PODPIS_PFX). Instalator bez podpisu: $0 --bez-podpisu" >&2
  exit 1
fi
# Hak podpisu jest wpisany w package.json na stałe; pliki pomija tylko na to jawne polecenie.
if [ "$PODPIS" -eq 1 ]; then unset NEXUS_PODPIS_POMIN; else export NEXUS_PODPIS_POMIN=1; fi

npm ci --no-audit --no-fund >&2
rm -rf dist
# Wersja z wydania (deploy/wydania/klienci.sh) tylko w metadanych budowy — package.json zostaje.
WERSJA=()
if [ -n "${NEXUS_WERSJA:-}" ]; then WERSJA=("-c.extraMetadata.version=$NEXUS_WERSJA"); fi
# Nazwa wydawcy z certyfikatu (CN) trafia do app-update.yml: tylko z nią electron-updater sprawdza podpis
# pobranego instalatora, a aplikacja bez niej nie włącza automatycznych aktualizacji (src/aktualizacje.js).
if [ -n "${NEXUS_PODPIS_WYDAWCA:-}" ]; then WERSJA+=("-c.win.signtoolOptions.publisherName=$NEXUS_PODPIS_WYDAWCA"); fi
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
  echo "UWAGA: instalator bez podpisu Authenticode (--bez-podpisu) — SmartScreen ostrzeże użytkownika." >&2
fi
( cd "$(dirname "$INSTALATOR")" && sha256sum "$(basename "$INSTALATOR")" > "$(basename "$INSTALATOR").sha256" )
# Kanał aktualizacji: latest.yml z sumą podpisanego instalatora. Publikacja to położenie latest.yml
# i instalatora w katalogu kanału serwera (NEXUS_AKTUALIZACJE_DESKTOP_DIR).
node "$KATALOG/latest-yml.js" "$INSTALATOR" >&2
printf '%s\n' "$KATALOG/$INSTALATOR"
