#!/bin/bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           design/mockups/shared/examples/build.sh
# Responsibility:   Implements build.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl

# Renderuje przyklady wszystkich scen (albo wskazanych) do katalogu wyjsciowego i zapisuje czasy.
#   examples/build.sh [KATALOG_WYJSCIA] [scena ...]
# Polecenia: przyklady/polecenia.txt (wiersz: <scena> <opcje>; $W = przyklady/wejscia).
K=${MOCKUP_KATALOG:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}
export W=$K/examples/inputs
OUT=${1:-${TMPDIR:-/tmp}/mockupy-przyklady}; shift
mkdir -p "$OUT"
WYBOR="$*"
MOCKUP=${MOCKUP_POLECENIE:-mockup}
while read -r scena reszta; do
  case "$scena" in ''|'#'*) continue ;; esac
  if [ -n "$WYBOR" ] && ! printf '%s\n' $WYBOR | grep -qx "$scena"; then continue; fi
  eval "$MOCKUP $scena $reszta --ujecie oba -o \"$OUT/$scena.png\" </dev/null" | tee -a "$OUT/czasy.log"
done < "$K/przyklady/polecenia.txt"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
