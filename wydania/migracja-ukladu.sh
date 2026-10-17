#!/usr/bin/env bash
# Przenosi aplikację z dawnego układu wydań na układ wspólnych skryptów (jednorazowo).
#
#   wydania/migracja-ukladu.sh <aplikacja>             — plan: co zostanie przeniesione (nic nie zmienia)
#   wydania/migracja-ukladu.sh <aplikacja> --wykonaj   — przeniesienie
#
# Zmiany:
#   produkcja/poprzednie/N  → przywracanie/N         (te same wersje, ta sama kolejność)
#   produkcja/bazowa        → przywracanie/bazowa
#   kontrola/<znacznik>     → wersje/<znacznik>/kontrola  (raporty kontroli wersji leżą w wersji, jak
#                             w nowych wersjach; raport bez wersji albo wersja z raportem zostaje na miejscu)
# produkcja/biezaca i przedsionek/wersja zostają bez zmian (czyta je serwer Caddy albo jednostki systemd).
# Dawne dowiązania idą do kosza (WYDANIA_KOSZ_RM, domyślnie /danaco-nexus/danaco-programs/bin/rm), katalog
# kontrola/ tylko wtedy, gdy jest pusty. Przebieg trzyma blokadę etapów dawnego układu
# (produkcja/poprzednie/.blokada) i wspólnych skryptów, więc nie przeplata się z promocją ani
# cofnięciem. Bez prawa zapisu w katalogu aplikacji uruchom przez sudo.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
case "${1:-}" in -h | --help)
  sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
  ;;
esac
wczytaj_aplikacje "${1:-}"
shift
WYKONAJ=0
for argument in "$@"; do
  case "$argument" in
    --wykonaj) WYKONAJ=1 ;;
    *)
      echo "Nieznany argument: $argument (znany: --wykonaj)" >&2
      exit 2
      ;;
  esac
done

DAWNE="$KATALOG_APLIKACJI/produkcja/poprzednie"
DAWNA_BAZOWA="$KATALOG_APLIKACJI/produkcja/bazowa"
KONTROLA="$KATALOG_APLIKACJI/kontrola"
KOSZ_RM="${WYDANIA_KOSZ_RM:-/danaco-nexus/danaco-programs/bin/rm}"

if [ "$WYKONAJ" -eq 1 ] && { [ ! -w "$KATALOG_APLIKACJI" ] || [ ! -w "$KATALOG_APLIKACJI/produkcja" ]; }; then
  echo "Brak prawa zapisu w $KATALOG_APLIKACJI albo $KATALOG_APLIKACJI/produkcja — uruchom przez sudo." >&2
  exit 1
fi

wykonaj() {
  printf '  %s\n' "$*"
  if [ "$WYKONAJ" -eq 1 ]; then "$@"; fi
}

if [ "$WYKONAJ" -eq 1 ]; then
  if [ -d "$DAWNE" ]; then
    exec 7>>"$DAWNE/.blokada"
    flock -w 60 7 || {
      echo "Blokada etapów dawnego układu zajęta — trwa promocja albo cofnięcie (nic nie zmieniono)." >&2
      exit 1
    }
  fi
  zablokuj_etapy
fi

echo "== punkty przywracania: $DAWNE → $PRZYWRACANIE"
PUNKTY=()
for wpis in "$DAWNE"/*; do
  [ -L "$wpis" ] || continue
  nr="${wpis##*/}"
  case "$nr" in '' | *[!0-9]*) continue ;; esac
  PUNKTY+=("$nr")
done
mapfile -t PUNKTY < <(if [ ${#PUNKTY[@]} -gt 0 ]; then printf '%s\n' "${PUNKTY[@]}" | sort -n; fi)
for nr in "${PUNKTY[@]}"; do
  if [ "$nr" -lt 1 ] || [ "$nr" -gt "$ILE_PUNKTOW" ]; then
    echo "  POMINIĘTE: $DAWNE/$nr (punkty przywracania to 1–$ILE_PUNKTOW)" >&2
    continue
  fi
  docelowy="$(readlink -f "$DAWNE/$nr")"
  if [ ! -d "$docelowy" ]; then
    echo "  POMINIĘTE: $DAWNE/$nr → $(readlink "$DAWNE/$nr") (nie ma wersji)" >&2
    continue
  fi
  if [ -L "$PRZYWRACANIE/$nr" ] && [ "$(readlink -f "$PRZYWRACANIE/$nr")" != "$docelowy" ]; then
    echo "KONFLIKT: $PRZYWRACANIE/$nr wskazuje już $(readlink "$PRZYWRACANIE/$nr") — nic więcej nie zmieniam" >&2
    exit 1
  fi
  echo "  przywracanie/$nr → $(basename "$docelowy")"
  if [ "$WYKONAJ" -eq 1 ]; then
    mkdir -p "$PRZYWRACANIE"
    przestaw "$PRZYWRACANIE/$nr" "$docelowy"
  fi
done
if [ -L "$DAWNA_BAZOWA" ]; then
  docelowy="$(readlink -f "$DAWNA_BAZOWA")"
  echo "  przywracanie/bazowa → $(basename "$docelowy")"
  if [ "$WYKONAJ" -eq 1 ]; then
    mkdir -p "$PRZYWRACANIE"
    przestaw "$BAZOWA" "$docelowy"
  fi
fi
[ ${#PUNKTY[@]} -gt 0 ] || [ -L "$DAWNA_BAZOWA" ] || echo "  brak dawnych punktów przywracania"

# Dawne dowiązania znikają dopiero wtedy, gdy każde ma odpowiednik wskazujący tę samą wersję.
if [ "$WYKONAJ" -eq 1 ]; then
  for wpis in "$DAWNE"/* "$DAWNA_BAZOWA"; do
    [ -L "$wpis" ] || continue
    nazwa="${wpis##*/}"
    case "$wpis" in "$DAWNA_BAZOWA") nazwa=bazowa ;; esac
    [ -d "$(readlink -f "$wpis")" ] || continue
    if [ "$(readlink -f "$PRZYWRACANIE/$nazwa" 2>/dev/null)" != "$(readlink -f "$wpis")" ]; then
      echo "Rozbieżność $PRZYWRACANIE/$nazwa wobec $wpis — dawne dowiązania zostają." >&2
      exit 1
    fi
  done
fi
echo "== dawne punkty przywracania do kosza"
if [ -L "$DAWNA_BAZOWA" ]; then wykonaj "$KOSZ_RM" "$DAWNA_BAZOWA"; fi
if [ -d "$DAWNE" ]; then wykonaj "$KOSZ_RM" -r "$DAWNE"; fi

echo "== raporty kontroli: $KONTROLA → wersje/<znacznik>/kontrola"
ZOSTAJA=0
for raport in "$KONTROLA"/*; do
  [ -d "$raport" ] || continue
  znacznik="${raport##*/}"
  if [ ! -d "$WERSJE/$znacznik" ]; then
    echo "  ZOSTAJE: $raport (nie ma wersji $znacznik)"
    ZOSTAJA=$((ZOSTAJA + 1))
  elif [ -e "$WERSJE/$znacznik/kontrola" ]; then
    echo "  ZOSTAJE: $raport (wersja $znacznik ma już kontrola/)"
    ZOSTAJA=$((ZOSTAJA + 1))
  elif [ ! -w "$WERSJE/$znacznik" ]; then
    echo "  ZOSTAJE: $raport (wersja $znacznik bez prawa zapisu — utwardzona)"
    ZOSTAJA=$((ZOSTAJA + 1))
  else
    wykonaj mv -T "$raport" "$WERSJE/$znacznik/kontrola"
  fi
done
if [ -d "$KONTROLA" ]; then
  if [ "$ZOSTAJA" -eq 0 ]; then
    wykonaj rmdir "$KONTROLA"
  else
    echo "  $KONTROLA zostaje: $ZOSTAJA raportów bez miejsca w wersji"
  fi
else
  echo "  brak katalogu kontrola/"
fi

echo
if [ "$WYKONAJ" -eq 0 ]; then
  echo "To był plan (nic nie zmieniono). Wykonanie: $0 $APLIKACJA --wykonaj"
else
  echo "gotowe; stan: $SKRYPTY/wersje.sh $APLIKACJA"
fi
