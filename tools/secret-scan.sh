#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/secret-scan.sh
# Responsibility:   Implements secret-scan.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Kontrola sekretów w dodawanych wierszach (staged). Wypisuje tylko ścieżkę — nigdy wartość.
#   tools/secret-scan.sh            sprawdza zmiany w indeksie (jedna różnica z wykrywaniem przeniesień)
#   tools/secret-scan.sh --tree     sprawdza całe śledzone drzewo (git grep)
# Przeniesienie pliku bez zmiany treści nie dodaje wierszy i nie jest skanowane; każdy nowy lub zmieniony wiersz tak.
set -u

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$KORZEN" || exit 2
WZORCE="$(grep -vE '^[[:space:]]*(#|$)' tools/secret-patterns.txt | paste -sd'|')"

if [ "${1:-}" = "--tree" ]; then
  if git grep -qIE -e "$WZORCE" -- . ':!tools/secret-patterns.txt'; then
    echo "KONTROLA SEKRETÓW: trafienia w pliki (wartości ukryte):" >&2
    git grep -lIE -e "$WZORCE" -- . ':!tools/secret-patterns.txt' >&2
    exit 1
  fi
  echo "kontrola sekretów (drzewo): 0 trafień"
  exit 0
fi

# Jedna różnica dla całego indeksu z wykrywaniem przeniesień (-M), bez ograniczania do pojedynczej ścieżki.
# Ścieżki bez cytowania (core.quotepath=off). Analizowane są tylko wiersze dodane: nagłówek „+++ ” wyznacza plik,
# a wiersze zaczynające się od „++” nie są odrzucane.
TRAFIENIA="$(git -c core.quotepath=off diff --cached -M -U0 --diff-filter=ACMR -- . ':!tools/secret-patterns.txt' \
  | awk '/^\+\+\+ /{plik=substr($0,7); next} /^\+/{print plik "\t" substr($0,2)}' \
  | grep -aE -e "$(printf '\t')"'.*('"$WZORCE"')' \
  | cut -f1 | sort -u)"

if [ -n "$TRAFIENIA" ]; then
  while IFS= read -r plik; do
    echo "KONTROLA SEKRETÓW: wzorzec klucza/tokenu w dodawanych wierszach pliku: $plik" >&2
  done <<< "$TRAFIENIA"
  exit 1
fi
echo "kontrola sekretów (indeks): 0 trafień"
exit 0

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
