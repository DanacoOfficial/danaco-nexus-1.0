#!/usr/bin/env bash
# Pokazuje, co gdzie stoi: wersje aplikacji w magazynie, przedsionek, produkcja i punkty przywracania.
#
#   wydania/wersje.sh <aplikacja>

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
wczytaj_aplikacje "${1:-}"
pokaz() {
  local znacznik
  znacznik="$(znacznik_z "$1")"
  echo "${znacznik:-—}"
}
echo "przedsionek:      $(pokaz "$PRZEDSIONEK")"
echo "produkcja:        $(pokaz "$BIEZACA")"
for ((nr = 1; nr <= ILE_PUNKTOW; nr++)); do
  if [ -L "$PRZYWRACANIE/$nr" ]; then printf 'przywracanie/%-3s %s\n' "$nr:" "$(pokaz "$PRZYWRACANIE/$nr")"; fi
done
echo "przywracanie/bazowa: $(pokaz "$BAZOWA")"
echo
echo "wersje w $WERSJE (najnowsze na dole):"
lista_wersji | sed 's/^/  /'
