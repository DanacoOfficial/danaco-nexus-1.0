#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Sprząta stare wersje aplikacji z releases/<aplikacja>.
#
#   deploy/server-release/prune.sh <aplikacja>              — pokazuje, co poszłoby do usunięcia (nic nie kasuje)
#   deploy/server-release/prune.sh <aplikacja> --ile 10     — zostawia dziesięć najnowszych zamiast pięciu
#   deploy/server-release/prune.sh <aplikacja> --wykonaj    — dopiero to usuwa
#
# Z --wykonaj bierze wspólną blokadę etapów (jak promocja i cofnięcie; WYDANIA_CZEKAJ_S), a gdy jej
# nie dostanie — kończy kodem 1 i niczego nie usuwa. Podgląd działa bez blokady.
# Nigdy nie rusza wersji wskazanej przez przedsionek, produkcję ani punkt przywracania
# (przywracanie/1…N i przywracanie/bazowa), nawet jeśli wypadła poza N najnowszych.
# Po usunięciu wersji woła hak aplikacji po_usunieciu_wersji_aplikacji (np. obrazy Docker wersji).
# Z --wykonaj przycina też dzienniki promocji ($DZIENNIKI/{staging,production}/promocje.log)
# do wpisów z ostatnich WYDANIA_PROMOCJE_DNI dni (domyślnie 90) i usuwa dzienniki budowy
# usuniętych wersji.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=layout.sh
. "$(dirname "${BASH_SOURCE[0]}")/layout.sh"
case "${1:-}" in -h | --help)
  sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
  ;;
esac
wczytaj_aplikacje "${1:-}"
shift
ILE=5
WYKONAJ=0
while [ $# -gt 0 ]; do
  case "$1" in
    --wykonaj)
      WYKONAJ=1
      shift
      ;;
    --ile)
      ILE="${2:-}"
      shift 2
      ;;
    -h | --help)
      sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Nieznany argument: $1" >&2
      exit 2
      ;;
  esac
done
case "$ILE" in
  '' | *[!0-9]*)
    echo "--ile wymaga liczby." >&2
    exit 2
    ;;
esac
[ "$ILE" -ge 1 ] || {
  echo "--ile musi być co najmniej 1." >&2
  exit 2
}
[ -d "$WERSJE" ] || {
  echo "Brak katalogu $WERSJE." >&2
  exit 1
}

# Wiersze dziennika promocji zaczynają się znacznikiem czasu ISO; wiersze bez znacznika (wyjście
# sha256sum, haków) należą do ostatniego wiersza ze znacznikiem. Zapis przez plik tymczasowy i mv.
przytnij_dziennik_promocji() {
  local dziennik="$1" dni="${WYDANIA_PROMOCJE_DNI:-90}" granica tmp
  case "$dni" in
    '' | *[!0-9]* | 0)
      echo "WYDANIA_PROMOCJE_DNI to liczba dni większa od zera (jest: $dni)." >&2
      exit 2
      ;;
  esac
  [ -f "$dziennik" ] || return 0
  granica="$(date -u -d "-$dni days" +%F)"
  tmp="$(mktemp "$dziennik.XXXXXX")"
  awk -v granica="$granica" '
    /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T/ { stary = (substr($0, 1, 10) < granica) }
    !stary
  ' "$dziennik" >"$tmp"
  chmod 644 "$tmp"
  echo "dziennik $dziennik: $(wc -l <"$dziennik") → $(wc -l <"$tmp") wierszy (wpisy od $granica)"
  mv -f "$tmp" "$dziennik"
}
# Z --wykonaj blokada etapów (jak w promote.sh i rollback.sh) jest brana przed przycinaniem
# dzienników i obliczeniem listy chronionych: równoległa promocja albo cofnięcie nie może zrobić
# bieżącą wersji, którą właśnie wybrano do usunięcia. Blokada (FD 8) trzyma do końca pętli
# usuwania; podgląd jej nie bierze.
if [ "$WYKONAJ" -eq 1 ]; then
  zablokuj_etapy
  przytnij_dziennik_promocji "$(katalog_dziennika przedsionek)/promocje.log"
  przytnij_dziennik_promocji "$(katalog_dziennika produkcja)/promocje.log"
fi

CHRONIONE=$(
  {
    znacznik_z "$PRZEDSIONEK"
    znacznik_z "$BIEZACA"
    for wpis in "$PRZYWRACANIE"/*; do
      znacznik_z "$wpis"
    done
    lista_wersji | tail -n "$ILE"
  } | sed '/^$/d' | sort -u
)

DO_USUNIECIA=$(lista_wersji | grep -vxF "$CHRONIONE" || true)
if [ -z "$DO_USUNIECIA" ]; then
  echo "Nie ma czego sprzątać: $(lista_wersji | wc -l) wersji, wszystkie chronione."
  exit 0
fi

echo "zostają (najnowsze $ILE oraz przedsionek, produkcja i punkty przywracania):"
while IFS= read -r znacznik; do
  printf '  %s\n' "$znacznik"
done <<<"$CHRONIONE"
echo
echo "do usunięcia:"
while IFS= read -r znacznik; do
  printf '  %s  %s\n' "$(du -sh "$WERSJE/$znacznik" | cut -f1)" "$znacznik"
done <<<"$DO_USUNIECIA"

if [ "$WYKONAJ" -eq 0 ]; then
  echo
  echo "To był podgląd. Usuwa dopiero: $0 $APLIKACJA --wykonaj"
  exit 0
fi

# Wersja utwardzona należy do root i nie ma prawa zapisu — takiej konto budujące samo nie usunie.
# Idzie więc przez sudo do kosza serwera (WYDANIA_KOSZ_RM, wymagane, polecenie przenoszące do kosza hosta).
usun_wersje() {
  if [ -O "$1" ] && [ -w "$1" ]; then
    rm -rf "$1"
  else
    sudo -n "${WYDANIA_KOSZ_RM:?ustaw WYDANIA_KOSZ_RM (polecenie usuwające do kosza hosta)}" -rf "$1"
  fi
}

# Haki aplikacji pochodzą z usuwanej wersji, więc czyta się je przed usunięciem jej katalogu, a hak
# po_usunieciu_wersji_aplikacji woła po nim. Podpowłoka: haki kolejnych wersji się nie mieszają.
usun_wersje_z_hakami() {
  (
    wczytaj_haki_wersji "$1"
    usun_wersje "${WERSJE:?}/${1:?}"
    po_usunieciu_wersji_aplikacji "$1" || echo "UWAGA: hak po_usunieciu_wersji_aplikacji wersji $1 nie powiódł się" >&2
  )
}

while IFS= read -r znacznik; do
  usun_wersje_z_hakami "$znacznik"
  rm -f "$(katalog_dziennika budowa)/wydanie-${znacznik:?}.log"
  echo "usunięte: $znacznik"
done <<<"$DO_USUNIECIA"
