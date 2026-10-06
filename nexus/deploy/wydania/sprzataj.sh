#!/usr/bin/env bash
# Sprząta stare wydania z wydania/wersje (w układzie ns341156: z aplikacja/wersje).
#
#   deploy/wydania/sprzataj.sh              — pokazuje, co poszłoby do usunięcia (nic nie kasuje)
#   deploy/wydania/sprzataj.sh --ile 10     — zostawia dziesięć najnowszych zamiast pięciu
#   deploy/wydania/sprzataj.sh --wykonaj    — dopiero to usuwa
#
# Z --wykonaj przycina też dziennik promocji ($DZIENNIKI/promocje.log) do wpisów z ostatnich
# NEXUS_PROMOCJE_DNI dni (domyślnie 90) — wypchnij.sh dopisuje do niego przy każdej promocji.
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

# Dziennik promocji: wiersze zaczynają się znacznikiem czasu ISO (mow, test_dymny w wypchnij.sh);
# wiersze bez znacznika (wyjście sha256sum, nexus-cli) należą do ostatniego wiersza ze znacznikiem.
# Zapis przez plik tymczasowy i mv — przerwanie nie zostawia okrojonego dziennika.
przytnij_dziennik_promocji() {
  local dziennik="$DZIENNIKI/promocje.log" dni="${NEXUS_PROMOCJE_DNI:-90}" granica tmp
  case "$dni" in
    ''|*[!0-9]*|0) echo "NEXUS_PROMOCJE_DNI to liczba dni większa od zera (jest: $dni)." >&2; exit 2 ;;
  esac
  [ -f "$dziennik" ] || return 0
  granica="$(date -u -d "-$dni days" +%F)"
  tmp="$(mktemp "$dziennik.XXXXXX")"
  awk -v granica="$granica" '
    /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T/ { stary = (substr($0, 1, 10) < granica) }
    !stary
  ' "$dziennik" > "$tmp"
  chmod 644 "$tmp"
  echo "dziennik promocji: $(wc -l < "$dziennik") → $(wc -l < "$tmp") wierszy (wpisy od $granica)"
  mv -f "$tmp" "$dziennik"
}
if [ "$WYKONAJ" -eq 1 ]; then
  przytnij_dziennik_promocji
fi

wskazanie() { if [ -L "$WYDANIA/$1" ]; then basename "$(readlink -f "$WYDANIA/$1")" || true; fi; }

CHRONIONE=$(
  {
    if [ "$UKLAD" = aplikacja ]; then
      # Każde dowiązanie do wersji: przedsionek, bieżąca i cała lista poprzednich.
      znacznik_z "$PRZEDSIONEK"
      znacznik_z "$BIEZACA"
      znacznik_z "$BAZOWA"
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
