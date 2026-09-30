#!/usr/bin/env bash
# Wgranie pakietu katalogu programów (kopie plików z /danaco/programy w programy/ obok skryptu).
#
#   wgraj.sh --sucho                 przebieg na sucho: tabela plik, suma pakietu, suma z bazy, suma na dysku, status
#   sudo bash wgraj.sh               podmienia pliki, które na dysku nie zmieniły się od zebrania pakietu
#   sudo bash wgraj.sh --przywroc    dodatkowo zakłada pliki, których na dysku brakuje (odtworzenie po usunięciu)
#   --dziennik PLIK                  dziennik zapisanych plików (domyślnie <korzeń>/cache/wgraj-katalog-<data>.tsv)
#
# Kierunek prawdy jest po stronie serwera: plik zmieniony na dysku po zebraniu pakietu (suma inna niż w bazy.sha256)
# zostaje bez zmian i trafia na listę „serwer-nowszy” do porównania. Pakiet odświeża zbierz.sh ze stanu serwera.
# Przed podmianą stara wersja pliku jest kopiowana do <korzeń>/cache/wgraj-kopie/<data>; zapis idzie w miejscu,
# więc plik zachowuje właściciela, prawa i ACL. Nowy plik: root:programy-zapis 0664, jak sąsiedzi.
# Zmienna DANACO_KORZEN (domyślnie /danaco) wskazuje korzeń, w którym leży programy/ (próby na kopii).
set -euo pipefail

Z=$(cd "$(dirname "$0")" && pwd)
KORZEN=${DANACO_KORZEN:-/danaco}
BAZY="$Z/bazy.sha256"
SUCHO=0
PRZYWROC=0
DATA=$(date -u +%Y%m%d-%H%M%S)
DZIENNIK="$KORZEN/cache/wgraj-katalog-${DATA%%-*}.tsv"

while [ $# -gt 0 ]; do
  case "$1" in
    --sucho) SUCHO=1 ;;
    --przywroc) PRZYWROC=1 ;;
    --dziennik) shift; DZIENNIK=${1:?brak nazwy pliku po --dziennik} ;;
    -h | --help) sed -n '2,13p' "$0"; exit 0 ;;
    *) echo "nieznana opcja: $1 (wgraj.sh --help)" >&2; exit 2 ;;
  esac
  shift
done

[ -f "$BAZY" ] || { echo "brak w pakiecie: bazy.sha256" >&2; exit 1; }
if [ "$SUCHO" -eq 0 ] && [ "$(id -u)" -ne 0 ] && [ ! -w "$KORZEN/programy" ]; then
  echo "Uruchom jako root (sudo bash $0) albo dodaj --sucho" >&2
  exit 1
fi

suma() { sha256sum < "$1" | cut -d' ' -f1; }

DO_PODMIANY=0
PRZYWRACANE=0
POMINIETE=0
ZGODNE=0
BRAKI=0
if [ "$SUCHO" -eq 1 ]; then
  printf 'plik\tsuma_pakietu\tsuma_bazy\tsuma_dysku\tstatus\n'
else
  mkdir -p "$(dirname "$DZIENNIK")"
  [ -s "$DZIENNIK" ] || printf 'czas\tplik\tstatus\tkopia\n' >> "$DZIENNIK"
fi

while IFS= read -r -d '' zrodlo; do
  wzgledna=${zrodlo#"$Z"/}
  cel="$KORZEN/${wzgledna}"
  s_pakiet=$(suma "$zrodlo")
  s_baza=$(awk -v p="$wzgledna" '$2 == p { print $1 }' "$BAZY")
  s_dysk=-
  [ -f "$cel" ] && s_dysk=$(suma "$cel")
  if [ "$s_dysk" = "-" ]; then
    if [ "$PRZYWROC" -eq 1 ]; then status=do-przywrocenia; PRZYWRACANE=$((PRZYWRACANE + 1)); else status=brak-na-serwerze; BRAKI=$((BRAKI + 1)); fi
  elif [ "$s_dysk" = "$s_pakiet" ]; then
    status=zgodny; ZGODNE=$((ZGODNE + 1))
  elif [ -n "$s_baza" ] && [ "$s_dysk" = "$s_baza" ]; then
    status=do-podmiany; DO_PODMIANY=$((DO_PODMIANY + 1))
  else
    status=serwer-nowszy; POMINIETE=$((POMINIETE + 1))
  fi
  if [ "$SUCHO" -eq 1 ]; then
    printf '%s\t%s\t%s\t%s\t%s\n' "$cel" "${s_pakiet:0:12}" "${s_baza:0:12}" "${s_dysk:0:12}" "$status"
    continue
  fi
  czas=$(date -u +%FT%T+00:00)
  case "$status" in
    do-podmiany)
      kopia="$KORZEN/cache/wgraj-kopie/$DATA/$wzgledna"
      mkdir -p "$(dirname "$kopia")"
      cp -a "$cel" "$kopia"
      cat "$zrodlo" > "$cel"
      printf '%s\t%s\tpodmieniony\t%s\n' "$czas" "$cel" "$kopia" >> "$DZIENNIK"
      echo "podmieniony: $cel (stara wersja: $kopia)"
      ;;
    do-przywrocenia)
      install -D -m 0664 "$zrodlo" "$cel"
      if [ "$(id -u)" -eq 0 ]; then chown root:programy-zapis "$cel"; fi
      printf '%s\t%s\tprzywrocony\t-\n' "$czas" "$cel" >> "$DZIENNIK"
      echo "przywrócony: $cel"
      ;;
    serwer-nowszy)
      echo "POMINIĘTY (serwer nowszy od pakietu – porównaj z $zrodlo): $cel"
      ;;
    brak-na-serwerze)
      echo "BRAK na serwerze (pominięty; --przywroc założy): $cel"
      ;;
  esac
done < <(find "$Z/programy" -type f -print0 | sort -z)

echo >&2 "== pakiet: zgodnych $ZGODNE, do podmiany $DO_PODMIANY, do przywrócenia $PRZYWRACANE, braków $BRAKI, serwer-nowszy $POMINIETE"
if [ "$SUCHO" -eq 0 ] && [ $((DO_PODMIANY + PRZYWRACANE)) -gt 0 ]; then
  echo "== dziennik zapisanych plików: $DZIENNIK"
  echo "Indeks skilli przebuduj pod blokadą: sudo flock /run/lock/danaco-katalog.lock python3 deploy/serwer/indeks-skilli.py --rejestr $KORZEN/programy/katalog/rejestr"
fi
