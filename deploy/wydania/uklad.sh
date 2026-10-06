# shellcheck shell=bash
# Układ wydań: gdzie leżą wersje i dowiązania etapów. Wczytują go skrypty deploy/wydania/*.sh.
#
# NEXUS_APLIKACJA_DIR=/danaco/nexus/aplikacja — układ serwera ns341156 (parametr instalacji):
#   $NEXUS_APLIKACJA_DIR/wersje/<znacznik>          niezmienne wersje: kod, interfejs, .venv
#   $NEXUS_APLIKACJA_DIR/przedsionek/wersja         → wersje/<znacznik>
#   $NEXUS_APLIKACJA_DIR/produkcja/biezaca          → wersje/<znacznik>
#   $NEXUS_APLIKACJA_DIR/produkcja/poprzednie/1…5   → pięć poprzednich wersji produkcji
# Bez NEXUS_APLIKACJA_DIR — układ w repozytorium, do prób poza serwerem (testy skryptów wydań):
#   <repozytorium>/wydania/wersje/<znacznik>      niezmienne wydania (kod i interfejs; .venv wspólne)
#   <repozytorium>/wydania/przedsionek            → wersje/<znacznik>
#   <repozytorium>/wydania/produkcja              → wersje/<znacznik>
#   <repozytorium>/wydania/POPRZEDNIA-PRODUKCJA   jeden znacznik do cofnięcia
# Dowiązania przestawia się atomowo (nowe obok, potem mv -T), więc usługa nie trafi
# na chwilę, w której dowiązania nie ma.

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
APLIKACJA="${NEXUS_APLIKACJA_DIR:-}"
APLIKACJA="${APLIKACJA%/}"

# Drzewo główne repozytorium. Kopia do budowy (git worktree, deploy/wydania/kopia-budowy.sh)
# dzieli z nim katalog .git, a musi dzielić też blokadę bramki i dzienniki: dwa przebiegi
# testów naraz się zakleszczają, a dziennik budowy ma przeżyć usunięcie kopii. Poza gitem
# (atrapy w testach) albo gdy $KORZEN nie jest korzeniem repozytorium — sam $KORZEN.
korzen_wspolny() {
  local gora wspolny
  gora="$(git -C "$KORZEN" rev-parse --show-toplevel 2>/dev/null)" || { printf '%s\n' "$KORZEN"; return; }
  if [ "$gora" != "$(cd "$KORZEN" && pwd -P)" ]; then printf '%s\n' "$KORZEN"; return; fi
  wspolny="$(git -C "$KORZEN" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" \
    || { printf '%s\n' "$KORZEN"; return; }
  case "$wspolny" in
    */.git) dirname "$wspolny" ;;
    *) printf '%s\n' "$KORZEN" ;;
  esac
}
KORZEN_WSPOLNY="$(korzen_wspolny)"
# Dzienniki budowy (`wydanie-<znacznik>.log`); DZIENNIKI_WYDAN pozwala wskazać inne miejsce.
# shellcheck disable=SC2034
DZIENNIKI="${DZIENNIKI_WYDAN:-$KORZEN_WSPOLNY/.logs}"

# Zmienne układu czytają skrypty, które wczytują ten plik.
# shellcheck disable=SC2034
if [ -z "$APLIKACJA" ]; then
  UKLAD=repozytorium
  WYDANIA="$KORZEN/wydania"
  WERSJE="$WYDANIA/wersje"
else
  case "$APLIKACJA" in
    /*) ;;
    *) echo "NEXUS_APLIKACJA_DIR musi być ścieżką bezwzględną: $APLIKACJA" >&2; exit 2 ;;
  esac
  [ -d "$APLIKACJA" ] || { echo "Nie ma katalogu aplikacji $APLIKACJA (NEXUS_APLIKACJA_DIR)." >&2; exit 1; }
  UKLAD=aplikacja
  WERSJE="$APLIKACJA/wersje"
  PRZEDSIONEK="$APLIKACJA/przedsionek/wersja"
  BIEZACA="$APLIKACJA/produkcja/biezaca"
  KATALOG_POPRZEDNICH="$APLIKACJA/produkcja/poprzednie"
  # Wersje współdzielą identyczne pliki (twarde dowiązania, zbuduj.sh), więc kolejna wersja na liście
  # zajmuje na dysku tylko pliki zmienione — stąd 20 wydań do szybkiego cofnięcia.
  ILE_POPRZEDNICH=20
  # Wersja bazowa: starsze wydanie trzymane poza listą poprzednich (wybiera właściciel); sprzątanie
  # jej nie usuwa, a wystawia ją `wypchnij.sh produkcja <znacznik>`.
  BAZOWA="$APLIKACJA/produkcja/bazowa"
fi

# Wydania w magazynie od najstarszego, bez plików ukrytych. Kolejność po dacie i godzinie z nazwy,
# wspólna dla nazw starego układu (20261006-185828-<commit>) i nowego (2026-10-06_1858_nr-12):
# klucz to pierwsze 12 cyfr nazwy, a w tej samej minucie numer wydania.
lista_wersji() {
  find "$WERSJE" -mindepth 1 -maxdepth 1 ! -name '.*' -printf '%f\n' 2>/dev/null \
    | awk '{ k = $0; gsub(/[^0-9]/, "", k); nr = 0
             if (match($0, /_nr-[0-9]+/)) nr = substr($0, RSTART + 4, RLENGTH - 4)
             printf "%s\t%09d\t%s\n", substr(k, 1, 12), nr, $0 }' | LC_ALL=C sort | cut -f3-
}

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

# Zapisuje produkcja/poprzednie/1, 2, … w kolejności argumentów (najwyżej pięć); wyższe
# numery usuwa. Pustych wpisów i powtórzeń nie ma prawa dostać — odsiewa je wywołujący.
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

# Jedna blokada zmian etapów (układ ns341156): wypchnięcie do przedsionka, promocja na produkcję
# i cofnięcie. Trzymana na deskryptorze 8 do końca skryptu — także przez restart usług, test dymny
# i automatyczne cofnięcie — więc dwie zmiany etapów nie przeplatają się. cofnij.sh wołany z wnętrza
# promocji dziedziczy deskryptor (NEXUS_PROMOCJA_BLOKADA_FD=8): ponowne otwarcie pliku dałoby nowy
# opis otwartego pliku i zakleszczenie z własnym rodzicem. Oczekiwanie: NEXUS_PROMOCJA_CZEKAJ_S
# (domyślnie 900 s), potem odmowa bez żadnej zmiany.
zablokuj_etapy() {
  local czekaj="${NEXUS_PROMOCJA_CZEKAJ_S:-900}"
  case "$czekaj" in
    ''|*[!0-9]*) echo "NEXUS_PROMOCJA_CZEKAJ_S to liczba sekund (jest: $czekaj)." >&2; exit 2 ;;
  esac
  if [ "${NEXUS_PROMOCJA_BLOKADA_FD:-}" = 8 ]; then
    flock -n 8 || { echo "Blokada promocji nie jest dziedziczona z wywołującej promocji — nic nie zmieniono." >&2; exit 1; }
    return 0
  fi
  mkdir -p "$KATALOG_POPRZEDNICH"
  exec 8>"$KATALOG_POPRZEDNICH/.blokada"
  if ! flock -w "$czekaj" 8; then
    echo "Inna promocja albo cofnięcie trwa dłużej niż $czekaj s (blokada $KATALOG_POPRZEDNICH/.blokada) — nic nie zmieniono." >&2
    exit 1
  fi
  export NEXUS_PROMOCJA_BLOKADA_FD=8
}
