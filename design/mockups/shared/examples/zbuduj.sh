#!/bin/bash
# Renderuje przyklady wszystkich scen (albo wskazanych) do katalogu wyjsciowego i zapisuje czasy.
#   przyklady/zbuduj.sh [KATALOG_WYJSCIA] [scena ...]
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
