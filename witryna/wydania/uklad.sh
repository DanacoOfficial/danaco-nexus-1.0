# shellcheck shell=bash
# Układ wersji witryny dla narzędzi podglądu i kontroli (podglad.sh, kontrola.sh). Budowę, etapy,
# cofnięcie i sprzątanie prowadzą wspólne skrypty repozytorium głównego (repozytorium/wydania,
# aplikacja nexus-witryna, haki wydania/aplikacja.sh).
#
# NEXUS_WITRYNA_DIR (domyślnie /danaco-projects/danaco-nexus-1.0/nexus/witryna):
#   $NEXUS_WITRYNA_DIR/wersje/<znacznik>          niezmienne wersje: strona/, caddy/, kontrola/, WYDANIE-*
#   $NEXUS_WITRYNA_DIR/przedsionek/wersja         → wersje/<znacznik>  (test-nexus.danaco-nexus.pl)
#   $NEXUS_WITRYNA_DIR/produkcja/biezaca          → wersje/<znacznik>  (nexus.danaco-nexus.pl)
# Raporty kontroli.sh: WITRYNA_KONTROLA_DIR (domyślnie $TMPDIR/witryna-kontrola), bo wersje są tylko
# do odczytu.

# shellcheck disable=SC2034
KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WITRYNA="${NEXUS_WITRYNA_DIR:-/danaco-projects/danaco-nexus-1.0/nexus/witryna}"
WITRYNA="${WITRYNA%/}"

case "$WITRYNA" in
  /*) ;;
  *)
    echo "NEXUS_WITRYNA_DIR musi być ścieżką bezwzględną: $WITRYNA" >&2
    exit 2
    ;;
esac
[ -d "$WITRYNA" ] || {
  echo "Nie ma katalogu witryny $WITRYNA (NEXUS_WITRYNA_DIR)." >&2
  exit 1
}

# Zmienne układu czytają skrypty, które wczytują ten plik.
# shellcheck disable=SC2034
WERSJE="$WITRYNA/wersje"
# shellcheck disable=SC2034
PRZEDSIONEK="$WITRYNA/przedsionek/wersja"
# shellcheck disable=SC2034
BIEZACA="$WITRYNA/produkcja/biezaca"
# shellcheck disable=SC2034
KONTROLA="${WITRYNA_KONTROLA_DIR:-${TMPDIR:-/tmp}/witryna-kontrola}"

# Wersje od najstarszej, bez ukrytych i niedokończonych. Kolejność jak we wspólnych skryptach:
# data i godzina z nazwy (dawne 20260928-231354-<commit> i obecne 2026-10-08_1200_nr-3), w tej
# samej minucie numer wydania.
lista_wersji() {
  find "$WERSJE" -mindepth 1 -maxdepth 1 -type d ! -name '.*' ! -name '*.tmp' -printf '%f\n' 2>/dev/null |
    awk '{ k = $0; gsub(/[^0-9]/, "", k); nr = 0
             if (match($0, /_nr-[0-9]+/)) nr = substr($0, RSTART + 4, RLENGTH - 4)
             printf "%s\t%09d\t%s\n", substr(k, 1, 12), nr, $0 }' | LC_ALL=C sort | cut -f3-
}

# Znacznik wersji wskazanej przez dowiązanie; pusto, gdy dowiązania nie ma.
znacznik_z() { if [ -L "$1" ]; then basename "$(readlink -f "$1")"; fi; }

# Czy katalog jest kompletną wersją witryny (strona główna i plik Caddy).
czy_wersja() { [ -f "$WERSJE/$1/strona/index.html" ] && [ -f "$WERSJE/$1/caddy/witryna.caddy" ]; }
