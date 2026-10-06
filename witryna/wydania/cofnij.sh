#!/usr/bin/env bash
# Cofa produkcję witryny do poprzedniej wersji (jedno polecenie, bez budowania).
#
#   wydania/cofnij.sh        — produkcja/biezaca → produkcja/poprzednie/1
#   wydania/cofnij.sh <N>    — produkcja/biezaca → produkcja/poprzednie/N (1–5)
#
# Wycofana wersja nie wraca do listy poprzednich, a wersje nowsze od celu (poprzednie/1…N-1)
# z niej wypadają — kolejne `cofnij.sh` cofa więc dalej, a nie do wersji wycofanej.
# Dowolną wersję z magazynu wystawia: wydania/wypchnij.sh produkcja <znacznik>

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
NR="${1:-1}"
case "$NR" in
  ''|*[!0-9]*) echo "Podaj numer poprzedniej wersji 1–$ILE_POPRZEDNICH (produkcja/poprzednie/N)." >&2; exit 2 ;;
esac
if [ "$NR" -lt 1 ] || [ "$NR" -gt "$ILE_POPRZEDNICH" ]; then
  echo "Numer poprzedniej wersji to 1–$ILE_POPRZEDNICH, nie $NR." >&2
  exit 2
fi
[ -d "$KATALOG_POPRZEDNICH" ] || { echo "Nie ma zapisanych poprzednich wersji." >&2; exit 1; }
exec 8>"$KATALOG_POPRZEDNICH/.blokada"
flock 8
ZNACZNIK="$(znacznik_z "$KATALOG_POPRZEDNICH/$NR")"
[ -n "$ZNACZNIK" ] || { echo "Nie ma poprzedniej wersji nr $NR." >&2; exit 1; }
czy_wersja "$ZNACZNIK" || { echo "Nie ma kompletnej wersji $ZNACZNIK." >&2; exit 1; }
WYCOFANA="$(znacznik_z "$BIEZACA")"
# Najpierw bieżąca, potem lista: przerwanie w połowie zostawia najwyżej wersję wpisaną dwa razy.
przestaw "$BIEZACA" "$WERSJE/$ZNACZNIK"
mapfile -t LISTA < <(poprzednie $((NR + 1)) | grep -vxF -e "$ZNACZNIK" -e "$WYCOFANA" | bez_powtorzen)
zapisz_poprzednie "${LISTA[@]}"
exec 8>&-
echo "produkcja cofnięta: ${WYCOFANA:-brak} → $ZNACZNIK (poprzednie/$NR)"
