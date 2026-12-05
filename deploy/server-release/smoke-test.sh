#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Test dymny etapu po przeładowaniu: czy wersja naprawdę działa, zanim promocja się skończy.
#
#   deploy/server-release/smoke-test.sh <aplikacja> staging|production   (dawne nazwy przedsionek|produkcja też działają)
#
# Do DYM_LIMIT_S sekund (domyślnie 60) czeka, aż wszystkie jednostki etapu (STAGING_UNITS,
# PRODUCTION_UNITS z konfiguracji) będą aktywne, potem uruchamia hak dym_aplikacji wersji,
# na której stoi etap (np. punkt zdrowia, strona główna, logowanie konta testowego).
# Wynik: wiersze „dym: …” na standardowe wyjście; kod 0 — działa, 1 — nie działa, 2 — zły argument.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=layout.sh
. "$(dirname "${BASH_SOURCE[0]}")/layout.sh"
wczytaj_aplikacje "${1:-}"
normalize_stage "${2:-}" || {
  echo "Podaj etap: staging albo production (dawne nazwy: przedsionek albo produkcja)." >&2
  exit 2
}
case "$ETAP" in
  produkcja)
    JEDNOSTKI=("${PRODUCTION_UNITS[@]}")
    WSKAZANIE="$BIEZACA"
    ;;
  przedsionek)
    JEDNOSTKI=("${STAGING_UNITS[@]}")
    WSKAZANIE="$PRZEDSIONEK"
    ;;
esac
LIMIT="${DYM_LIMIT_S:-60}"
export DYM_LIMIT_S="$LIMIT"

ZNACZNIK="$(znacznik_z "$WSKAZANIE")"
[ -n "$ZNACZNIK" ] || {
  echo "dym: $ETAP nie wskazuje żadnej wersji"
  echo "dym: $ETAP NIE DZIAŁA (1)"
  exit 1
}
wczytaj_haki_wersji "$ZNACZNIK"

BLEDY=0
KONIEC=$((SECONDS + LIMIT))
while :; do
  NIEAKTYWNE=()
  for jednostka in "${JEDNOSTKI[@]}"; do
    systemctl is-active --quiet "$jednostka" || NIEAKTYWNE+=("$jednostka")
  done
  if [ ${#NIEAKTYWNE[@]} -eq 0 ] || [ "$SECONDS" -ge "$KONIEC" ]; then break; fi
  sleep 2
done
if [ ${#NIEAKTYWNE[@]} -gt 0 ]; then
  echo "dym: jednostki nieaktywne po ${LIMIT} s: ${NIEAKTYWNE[*]}"
  BLEDY=$((BLEDY + 1))
elif [ ${#JEDNOSTKI[@]} -gt 0 ]; then
  echo "dym: jednostki aktywne: ${JEDNOSTKI[*]}"
fi

if ! dym_aplikacji "$ETAP"; then BLEDY=$((BLEDY + 1)); fi

if [ "$BLEDY" -gt 0 ]; then
  echo "dym: $APLIKACJA $ETAP NIE DZIAŁA"
  exit 1
fi
echo "dym: $APLIKACJA $ETAP działa ($ZNACZNIK)"
