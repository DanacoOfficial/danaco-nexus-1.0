#!/usr/bin/env bash
# Pokazuje, co gdzie stoi: wydania na dysku oraz wskazania przedsionka i produkcji.
# shellcheck source-path=SCRIPTDIR
set -euo pipefail
# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
if [ "$UKLAD" = aplikacja ]; then
  pokaz() { local znacznik; znacznik="$(znacznik_z "$1")"; echo "${znacznik:-—}"; }
  echo "przedsionek: $(pokaz "$PRZEDSIONEK")"
  echo "produkcja:   $(pokaz "$BIEZACA")"
  for ((nr = 1; nr <= ILE_POPRZEDNICH; nr++)); do
    echo "poprzednie/$nr: $(pokaz "$KATALOG_POPRZEDNICH/$nr")"
  done
  echo "bazowa:      $(pokaz "$BAZOWA")"
  echo
  echo "wersje w $WERSJE (najnowsze na dole):"
  lista_wersji | sed 's/^/  /'
  exit 0
fi
wskazanie() { [ -L "$WYDANIA/$1" ] && basename "$(readlink -f "$WYDANIA/$1")" || echo "—"; }
echo "przedsionek: $(wskazanie przedsionek)"
echo "produkcja:   $(wskazanie produkcja)"
echo "cofnięcie:   $( [ -f "$WYDANIA/POPRZEDNIA-PRODUKCJA" ] && cat "$WYDANIA/POPRZEDNIA-PRODUKCJA" || echo '—')"
echo
echo "wydania na dysku (najnowsze na dole):"
lista_wersji | sed 's/^/  /'
