# shellcheck shell=bash
# Układ wydań witryny: gdzie leżą wersje i dowiązania etapów. Wczytują go skrypty wydania/*.sh.
#
# NEXUS_WITRYNA_DIR (domyślnie /danaco-projects/danaco-nexus-1.0/nexus/witryna):
#   $NEXUS_WITRYNA_DIR/wersje/<znacznik>             niezmienne wersje: strona/ (pliki WWW), caddy/, WYDANIE-*
#   $NEXUS_WITRYNA_DIR/przedsionek/wersja            → wersje/<znacznik>  (test.danaco-nexus.pl)
#   $NEXUS_WITRYNA_DIR/produkcja/biezaca             → wersje/<znacznik>  (danaco-nexus.pl, www)
#   $NEXUS_WITRYNA_DIR/produkcja/poprzednie/1…5      → pięć poprzednich wersji produkcji (cofnięcie)
#   $NEXUS_WITRYNA_DIR/kontrola/<znacznik>           raporty kontroli wersji (podglądy, axe, pa11y, Lighthouse)
#
# Witryna to same pliki statyczne: przestawienie dowiązania jest wydaniem, bez restartu usług.
# Dowiązania przestawia się atomowo (nowe obok, potem mv -T), więc serwer WWW nie trafi na chwilę,
# w której dowiązania nie ma. Caddy i DNS nie są częścią tych skryptów (etapy 2 i 4 planu).

# shellcheck disable=SC2034
KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WITRYNA="${NEXUS_WITRYNA_DIR:-/danaco-projects/danaco-nexus-1.0/nexus/witryna}"
WITRYNA="${WITRYNA%/}"

case "$WITRYNA" in
  /*) ;;
  *) echo "NEXUS_WITRYNA_DIR musi być ścieżką bezwzględną: $WITRYNA" >&2; exit 2 ;;
esac
[ -d "$WITRYNA" ] || { echo "Nie ma katalogu witryny $WITRYNA (NEXUS_WITRYNA_DIR)." >&2; exit 1; }

# Zmienne układu czytają skrypty, które wczytują ten plik.
# shellcheck disable=SC2034
WERSJE="$WITRYNA/wersje"
# shellcheck disable=SC2034
PRZEDSIONEK="$WITRYNA/przedsionek/wersja"
# shellcheck disable=SC2034
BIEZACA="$WITRYNA/produkcja/biezaca"
# shellcheck disable=SC2034
KATALOG_POPRZEDNICH="$WITRYNA/produkcja/poprzednie"
# shellcheck disable=SC2034
KONTROLA="$WITRYNA/kontrola"
ILE_POPRZEDNICH=5

# Wersje w magazynie od najstarszej (znacznik zaczyna się datą budowy); bez ukrytych i niedokończonych.
lista_wersji() { find "$WERSJE" -mindepth 1 -maxdepth 1 -type d ! -name '.*' ! -name '*.tmp' -printf '%f\n' 2>/dev/null | sort; }

# Znacznik wersji wskazanej przez dowiązanie; pusto, gdy dowiązania nie ma.
znacznik_z() { if [ -L "$1" ]; then basename "$(readlink -f "$1")"; fi; }

# Przestawia dowiązanie $1 na $2 jednym rename(2): dowiązanie tymczasowe obok i mv -T.
przestaw() {
  local tymczasowe
  tymczasowe="$(dirname "$1")/.$(basename "$1").nowe"
  ln -sfn "$2" "$tymczasowe"
  mv -T "$tymczasowe" "$1"
}

# Znaczniki z produkcja/poprzednie/<od>…5 w kolejności numerów, po jednym w wierszu.
poprzednie() {
  local nr
  for ((nr = ${1:-1}; nr <= ILE_POPRZEDNICH; nr++)); do
    znacznik_z "$KATALOG_POPRZEDNICH/$nr"
  done
}

# Zapisuje produkcja/poprzednie/1, 2, … w kolejności argumentów (najwyżej pięć); wyższe numery usuwa.
zapisz_poprzednie() {
  local nr=0 znacznik wpis
  mkdir -p "$KATALOG_POPRZEDNICH"
  for znacznik in "$@"; do
    [ "$nr" -lt "$ILE_POPRZEDNICH" ] || break
    nr=$((nr + 1))
    przestaw "$KATALOG_POPRZEDNICH/$nr" "$WERSJE/$znacznik"
  done
  for wpis in "$KATALOG_POPRZEDNICH"/*; do
    [ -L "$wpis" ] || continue
    case "${wpis##*/}" in ''|*[!0-9]*) continue ;; esac
    [ "${wpis##*/}" -le "$nr" ] || rm -f "$wpis"
  done
}

# Odsiewa puste wiersze i powtórzenia, zachowując kolejność pierwszych wystąpień.
bez_powtorzen() { awk 'NF && !widziane[$0]++'; }

# Czy katalog jest kompletną wersją witryny (strona główna i plik Caddy).
czy_wersja() { [ -f "$WERSJE/$1/strona/index.html" ] && [ -f "$WERSJE/$1/caddy/witryna.caddy" ]; }
