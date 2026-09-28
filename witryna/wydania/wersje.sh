#!/usr/bin/env bash
# Pokazuje, co gdzie stoi: wersje witryny na dysku oraz wskazania przedsionka i produkcji.
# shellcheck source-path=SCRIPTDIR
set -euo pipefail
# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
pokaz() { local znacznik; znacznik="$(znacznik_z "$1")"; echo "${znacznik:-—}"; }
echo "przedsionek: $(pokaz "$PRZEDSIONEK")"
echo "produkcja:   $(pokaz "$BIEZACA")"
for ((nr = 1; nr <= ILE_POPRZEDNICH; nr++)); do
  echo "poprzednie/$nr: $(pokaz "$KATALOG_POPRZEDNICH/$nr")"
done
echo
echo "wersje w $WERSJE (najnowsze na dole):"
lista_wersji | while read -r znacznik; do
  printf '  %s  %s  %s\n' "$znacznik" "$(du -sh "$WERSJE/$znacznik/strona" 2>/dev/null | cut -f1)" "$(head -1 "$WERSJE/$znacznik/WYDANIE-TRESCI" 2>/dev/null | sed 's/^zrodlo: //')"
done
