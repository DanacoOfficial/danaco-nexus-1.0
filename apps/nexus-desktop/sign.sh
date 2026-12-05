#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-desktop/sign.sh
# Responsibility:   Implements sign.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Podpis Authenticode plików Windows (PE) z Linuksa, osslsigncode.
#
#   desktop/podpisz.sh <plik.exe>...
#
# Certyfikat: DANACO_NEXUS_1_SIGNATURE_PFX — plik PKCS#12 z kluczem i łańcuchem; hasło w pliku
# DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE (prawa 600, poza repozytorium — runbook sekretów). Hasło nie trafia
# do argumentów procesów (osslsigncode -readpass). Którego certyfikatu (OV czy EV) i skąd — decyzja właściciela.
# Znacznik czasu RFC 3161: DANACO_NEXUS_1_SIGNATURE_TSA (domyślnie http://timestamp.digicert.com; wystawca
# certyfikatu podaje własny) — bez niego podpis wygasa razem z certyfikatem. Pusty = bez znacznika
# (tylko próby na certyfikacie testowym).
#
# Po podpisie każdy plik przechodzi `osslsigncode verify` (łańcuch z DANACO_NEXUS_1_SIGNATURE_CA, domyślnie
# systemowy magazyn CA) i kontrolę, że katalog zabezpieczeń nagłówka PE nie jest pusty.
# Kod ≠ 0 przy braku certyfikatu, złych prawach pliku hasła albo nieudanym podpisie czy weryfikacji.
set -euo pipefail

PFX="${DANACO_NEXUS_1_SIGNATURE_PFX:-}"
HASLO="${DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE:-}"
TSA="${DANACO_NEXUS_1_SIGNATURE_TSA-http://timestamp.digicert.com}"
CA="${DANACO_NEXUS_1_SIGNATURE_CA:-/etc/ssl/certs/ca-certificates.crt}"
NAZWA="${DANACO_NEXUS_1_SIGNATURE_NAME:-Nexus Desktop}"
ADRES="${DANACO_NEXUS_1_SIGNATURE_ADDRESS:-https://danaco-nexus.pl}"

[ $# -gt 0 ] || { echo "Podaj pliki do podpisu." >&2; exit 2; }
if [ -z "$PFX" ] || [ ! -f "$PFX" ]; then
  echo "Brak certyfikatu podpisu (DANACO_NEXUS_1_SIGNATURE_PFX) — podpis wymaga certyfikatu." >&2
  exit 1
fi
if [ -z "$HASLO" ] || [ ! -f "$HASLO" ]; then
  echo "Brak pliku z hasłem certyfikatu (DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE)." >&2
  exit 1
fi
if [ "$(stat -c '%a' "$HASLO")" != 600 ]; then
  echo "Plik hasła $HASLO ma prawa $(stat -c '%a' "$HASLO"), a musi mieć 600 — nie używam go." >&2
  exit 1
fi

# Rozmiar katalogu zabezpieczeń (IMAGE_DIRECTORY_ENTRY_SECURITY) z nagłówka PE: 0 = bez podpisu.
katalog_zabezpieczen() {
  python3 - "$1" <<'PY'
import struct
import sys

with open(sys.argv[1], "rb") as plik:
    dane = plik.read(4096)
pe = struct.unpack_from("<I", dane, 0x3C)[0]
if dane[pe : pe + 4] != b"PE\0\0":
    sys.exit("to nie jest plik PE")
opcjonalny = pe + 24
magia = struct.unpack_from("<H", dane, opcjonalny)[0]
katalogi = opcjonalny + (96 if magia == 0x10B else 112)
print(struct.unpack_from("<II", dane, katalogi + 4 * 8)[1])
PY
}

for plik in "$@"; do
  [ -f "$plik" ] || { echo "Nie ma pliku $plik." >&2; exit 1; }
  ZNACZNIK=()
  if [ -n "$TSA" ]; then ZNACZNIK=(-ts "$TSA"); fi
  osslsigncode sign -pkcs12 "$PFX" -readpass "$HASLO" -h sha256 -n "$NAZWA" -i "$ADRES" \
    "${ZNACZNIK[@]}" -in "$plik" -out "$plik.podpisany" >/dev/null
  # Oryginał zostaje nietknięty, dopóki podpisana kopia nie przejdzie weryfikacji.
  WERYFIKACJA=(-CAfile "$CA")
  if [ -n "$TSA" ]; then WERYFIKACJA+=(-TSA-CAfile "$CA"); fi
  if ! osslsigncode verify "${WERYFIKACJA[@]}" -in "$plik.podpisany" >"$plik.weryfikacja" 2>&1; then
    tail -n 5 "$plik.weryfikacja" >&2
    rm -f "$plik.weryfikacja" "$plik.podpisany"
    echo "Weryfikacja podpisu $plik nie przeszła." >&2
    exit 1
  fi
  rm -f "$plik.weryfikacja"
  ROZMIAR="$(katalog_zabezpieczen "$plik.podpisany")"
  if [ "${ROZMIAR:-0}" -le 0 ]; then
    rm -f "$plik.podpisany"
    echo "Po podpisie $plik nadal ma pusty katalog zabezpieczeń PE." >&2
    exit 1
  fi
  mv -f "$plik.podpisany" "$plik"
  echo "podpisany: $plik (katalog zabezpieczeń PE: $ROZMIAR B${TSA:+, znacznik czasu $TSA})"
done

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
