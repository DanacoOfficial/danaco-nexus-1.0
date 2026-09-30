#!/usr/bin/env bash
# Sprząta stare wydania z wydania/wersje (w układzie ns341156: z aplikacja/wersje).
#
#   deploy/wydania/sprzataj.sh              — pokazuje, co poszłoby do usunięcia (nic nie kasuje)
#   deploy/wydania/sprzataj.sh --ile 10     — zostawia dziesięć najnowszych zamiast pięciu
#   deploy/wydania/sprzataj.sh --wykonaj    — dopiero to usuwa
#
# Każde wydanie to pełna kopia artefaktu (z nagraniami kampanii ma ponad pół gigabajta),
# a buduje się je kilka razy dziennie — bez sprzątania katalog rośnie bez końca. Skrypt
# nigdy nie rusza wydania wskazanego przez przedsionek, produkcję ani zapamiętanego do
# cofnięcia (wydania/POPRZEDNIA-PRODUKCJA; w układzie ns341156 produkcja/poprzednie/*),
# nawet jeśli wypadły poza N najnowszych.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
ILE=5
WYKONAJ=0

while [ $# -gt 0 ]; do
  case "$1" in
    --wykonaj) WYKONAJ=1; shift ;;
    --ile) ILE="${2:-}"; shift 2 ;;
    -h|--help) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Nieznany argument: $1" >&2; exit 2 ;;
  esac
done

case "$ILE" in
  ''|*[!0-9]*) echo "--ile wymaga liczby." >&2; exit 2 ;;
esac
[ "$ILE" -ge 1 ] || { echo "--ile musi być co najmniej 1." >&2; exit 2; }
[ -d "$WERSJE" ] || { echo "Brak katalogu $WERSJE." >&2; exit 1; }

wskazanie() { if [ -L "$WYDANIA/$1" ]; then basename "$(readlink -f "$WYDANIA/$1")" || true; fi; }

CHRONIONE=$(
  {
    if [ "$UKLAD" = aplikacja ]; then
      # Każde dowiązanie do wersji: przedsionek, bieżąca i cała lista poprzednich.
      znacznik_z "$PRZEDSIONEK"
      znacznik_z "$BIEZACA"
      for wpis in "$KATALOG_POPRZEDNICH"/*; do
        znacznik_z "$wpis"
      done
    else
      wskazanie przedsionek
      wskazanie produkcja
      [ -f "$WYDANIA/POPRZEDNIA-PRODUKCJA" ] && cat "$WYDANIA/POPRZEDNIA-PRODUKCJA"
    fi
    lista_wersji | tail -n "$ILE"
  } | sed '/^$/d' | sort -u
)

DO_USUNIECIA=$(lista_wersji | grep -vxF "$CHRONIONE" || true)

if [ -z "$DO_USUNIECIA" ]; then
  echo "Nie ma czego sprzątać: $(lista_wersji | wc -l) wydań, wszystkie chronione."
  exit 0
fi

echo "zostają (najnowsze $ILE oraz wskazania przedsionka, produkcji i cofnięcia):"
while IFS= read -r znacznik; do
  printf '  %s\n' "$znacznik"
done <<< "$CHRONIONE"
echo
echo "do usunięcia:"
while IFS= read -r znacznik; do
  printf '  %s  %s\n' "$(du -sh "$WERSJE/$znacznik" | cut -f1)" "$znacznik"
done <<< "$DO_USUNIECIA"

if [ "$WYKONAJ" -eq 0 ]; then
  echo
  echo "To był podgląd. Usuwa dopiero: $0 --wykonaj"
  exit 0
fi

# Wersja utwardzona (Z52) należy do root i nie ma prawa zapisu — takiej konto budujące samo
# nie usunie, a zwykłe polecenia usuwania są dla niego w sudoers wykluczone. Idzie więc przez
# sudo do kosza serwera (NEXUS_KOSZ_RM, domyślnie /danaco/programy/bin/rm).
usun_wersje() {
  if [ -O "$1" ] && [ -w "$1" ]; then
    rm -rf "$1"
  else
    sudo -n "${NEXUS_KOSZ_RM:-/danaco/programy/bin/rm}" -rf "$1"
  fi
}

while IFS= read -r znacznik; do
  usun_wersje "${WERSJE:?}/${znacznik:?}"
  # Dziennik budowy jest już tylko śladem po katalogu, którego nie ma — idzie razem z nim.
  rm -f "$DZIENNIKI/wydanie-${znacznik:?}.log"
  echo "usunięte: $znacznik"
done <<< "$DO_USUNIECIA"
