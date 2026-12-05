#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Cofa produkcję aplikacji do punktu przywracania (jedno polecenie, bez budowania).
#
#   deploy/server-release/rollback.sh <aplikacja> [N]   — production/current na rollback/N (domyślnie 1)
#
# Wycofana wersja nie wraca na listę, a wersje nowsze od celu (przywracanie/1…N-1) wypadają
# z listy — kolejne `rollback.sh <aplikacja> 1` cofa więc dalej, a nie do zepsutej. Wersję bazową
# (przywracanie/bazowa) albo dowolną inną z magazynu wystawia `promote.sh <aplikacja> produkcja
# <znacznik>`. Po przełączeniu restart jednostek produkcji (PRODUCTION_UNITS) i hak
# po_przelaczeniu_aplikacji wersji, na którą cofnięto. Porażka restartu jednostki nie przerywa
# restartu pozostałych ani haka, a cofnięcie kończy kodem 1 (tak samo porażka haka); wpis w dzienniku
# $DZIENNIKI/production/promocje.log.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=layout.sh
. "$(dirname "${BASH_SOURCE[0]}")/layout.sh"
case "${1:-}" in -h | --help)
  sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
  ;;
esac
wczytaj_aplikacje "${1:-}"
NR="${2:-1}"
case "$NR" in
  '' | *[!0-9]*)
    echo "Podaj numer punktu przywracania 1–$ILE_PUNKTOW (przywracanie/N)." >&2
    echo "Dowolną wersję z magazynu wystawia: $SKRYPTY/promote.sh $APLIKACJA produkcja <znacznik>" >&2
    exit 2
    ;;
esac
if [ "$NR" -lt 1 ] || [ "$NR" -gt "$ILE_PUNKTOW" ]; then
  echo "Numer punktu przywracania to 1–$ILE_PUNKTOW, nie $NR." >&2
  exit 2
fi
[ -d "$PRZYWRACANIE" ] || {
  echo "Nie ma punktów przywracania ($PRZYWRACANIE)." >&2
  exit 1
}
# Dwa cofnięcia albo cofnięcie i promocja naraz pomieszałyby listę; z wnętrza promocji
# (automatyczne cofnięcie) blokada jest dziedziczona.
zablokuj_etapy
ZNACZNIK="$(znacznik_z "$PRZYWRACANIE/$NR")"
[ -n "$ZNACZNIK" ] || {
  echo "Nie ma punktu przywracania nr $NR." >&2
  exit 1
}
[ -d "$WERSJE/$ZNACZNIK" ] || {
  echo "Nie ma wersji $ZNACZNIK." >&2
  exit 1
}
WYCOFANA="$(znacznik_z "$BIEZACA")"
# Najpierw bieżąca, potem lista: przerwanie w połowie zostawia najwyżej wersję wpisaną dwa razy,
# a nie cel cofnięcia, na który nic nie wskazuje.
przestaw "$BIEZACA" "$WERSJE/$ZNACZNIK"
mapfile -t LISTA < <(punkty_przywracania $((NR + 1)) | grep -vxF -e "$ZNACZNIK" -e "$WYCOFANA" | bez_powtorzen)
zapisz_punkty_przywracania "${LISTA[@]}"
# Wpis przed restartem: nieudany restart nie może ukryć, że dowiązanie już przestawiono.
DZIENNIK_PROMOCJI="$(dziennik_etapu produkcja)/promocje.log"
KOMUNIKAT="produkcja cofnięta: ${WYCOFANA:-brak} → $ZNACZNIK (przywracanie/$NR)"
printf '%s [produkcja] %s\n' "$(date -Is)" "$KOMUNIKAT" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
echo "$KOMUNIKAT"
# Jak przeladuj() w promote.sh: porażka jednej jednostki nie przerywa restartu pozostałych ani haka
# (dowiązanie jest już przestawione, więc reszta produkcji nie może zostać na starym kodzie);
# wynik zbiorczy to kod 1 na końcu.
bledy=0
for jednostka in "${PRODUCTION_UNITS[@]}"; do
  if ! { systemctl restart "$jednostka" 2>/dev/null || sudo systemctl restart "$jednostka"; }; then
    bledy=1
    KOMUNIKAT="BŁĄD: restart $jednostka po cofnięciu do $ZNACZNIK nie powiódł się"
    printf '%s [produkcja] %s\n' "$(date -Is)" "$KOMUNIKAT" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
    echo "$KOMUNIKAT" >&2
  fi
done
# Hak wersji, na którą cofnięto (np. serwer Caddy z jej fragmentem konfiguracji); ETAP czytają haki.
# Uruchamiany zawsze, także po nieudanym restarcie.
# shellcheck disable=SC2034
normalize_stage production
wczytaj_haki_wersji "$ZNACZNIK"
if ! WYNIK_HAKA="$(po_przelaczeniu_aplikacji "$ZNACZNIK" 2>&1)"; then
  printf '%s\n' "$WYNIK_HAKA" >&2
  bledy=1
  KOMUNIKAT="BŁĄD: krok po przełączeniu (hak po_przelaczeniu_aplikacji) po cofnięciu do $ZNACZNIK nie przeszedł"
  printf '%s [produkcja] %s\n' "$(date -Is)" "$KOMUNIKAT" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
  echo "$KOMUNIKAT" >&2
elif [ -n "$WYNIK_HAKA" ]; then
  printf '%s\n' "$WYNIK_HAKA" >&2
fi
exit "$bledy"
