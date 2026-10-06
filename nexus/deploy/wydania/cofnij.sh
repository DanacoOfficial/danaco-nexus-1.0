#!/usr/bin/env bash
# Cofa produkcję do poprzedniego sprawnego wydania (jedno polecenie, bez budowania).
#
#   deploy/wydania/cofnij.sh            — wraca do wydania sprzed ostatniej promocji
#   deploy/wydania/cofnij.sh <znacznik> — wraca do wskazanego wydania z wydania/wersje
#
# W układzie ns341156 (NEXUS_APLIKACJA_DIR, zob. uklad.sh):
#
#   deploy/wydania/cofnij.sh [N]        — ustawia produkcja/biezaca na produkcja/poprzednie/N
#                                         (domyślnie 1)
#
# Wycofana wersja nie wraca do poprzednie/, a wersje nowsze od celu (poprzednie/1…N-1)
# wypadają z listy — kolejne `cofnij.sh 1` cofa więc dalej, a nie do zepsutej.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
ZNACZNIK="${1:-}"

if [ "$UKLAD" = aplikacja ]; then
  NR="${1:-1}"
  case "$NR" in
    ''|*[!0-9]*)
      echo "Podaj numer poprzedniej wersji 1–$ILE_POPRZEDNICH (produkcja/poprzednie/N)." >&2
      echo "Dowolną wersję z magazynu wystawia: deploy/wydania/wypchnij.sh produkcja <znacznik>" >&2
      exit 2
      ;;
  esac
  if [ "$NR" -lt 1 ] || [ "$NR" -gt "$ILE_POPRZEDNICH" ]; then
    echo "Numer poprzedniej wersji to 1–$ILE_POPRZEDNICH, nie $NR." >&2
    exit 2
  fi
  [ -d "$KATALOG_POPRZEDNICH" ] || { echo "Nie ma zapisanych poprzednich wersji." >&2; exit 1; }
  # Dwa cofnięcia albo cofnięcie i promocja naraz pomieszałyby listę poprzednich; z wnętrza
  # promocji (automatyczne cofnięcie) blokada jest dziedziczona.
  zablokuj_etapy
  ZNACZNIK="$(znacznik_z "$KATALOG_POPRZEDNICH/$NR")"
  [ -n "$ZNACZNIK" ] || { echo "Nie ma poprzedniej wersji nr $NR." >&2; exit 1; }
  [ -d "$WERSJE/$ZNACZNIK" ] || { echo "Nie ma wydania $ZNACZNIK." >&2; exit 1; }
  WYCOFANA="$(znacznik_z "$BIEZACA")"
  # Najpierw bieżąca, potem lista: przerwanie w połowie zostawia najwyżej wersję wpisaną
  # dwa razy, a nie cel cofnięcia, na który nic nie wskazuje.
  przestaw "$BIEZACA" "$WERSJE/$ZNACZNIK"
  mapfile -t LISTA < <(poprzednie $((NR + 1)) | grep -vxF -e "$ZNACZNIK" -e "$WYCOFANA" | bez_powtorzen)
  zapisz_poprzednie "${LISTA[@]}"
  # Cofnięcie dotyczy obu jednostek produkcji: API i procesu roboczego (agenta).
  for jednostka in danaco-nexus-api.service danaco-nexus-worker.service; do
    systemctl restart "$jednostka" 2>/dev/null || sudo systemctl restart "$jednostka"
  done
  echo "produkcja cofnięta: ${WYCOFANA:-brak} → $ZNACZNIK (poprzednie/$NR)"
  exit 0
fi

if [ -z "$ZNACZNIK" ]; then
  [ -f "$WYDANIA/POPRZEDNIA-PRODUKCJA" ] || { echo "Nie ma zapisanej poprzedniej wersji." >&2; exit 1; }
  ZNACZNIK="$(cat "$WYDANIA/POPRZEDNIA-PRODUKCJA")"
fi
[ -d "$WYDANIA/wersje/$ZNACZNIK" ] || { echo "Nie ma wydania $ZNACZNIK." >&2; exit 1; }

BIEZACE="$(basename "$(readlink -f "$WYDANIA/produkcja")" 2>/dev/null || true)"
printf '%s\n' "$BIEZACE" > "$WYDANIA/POPRZEDNIA-PRODUKCJA"
ln -sfn "$WYDANIA/wersje/$ZNACZNIK" "$WYDANIA/produkcja"
# Cofnięcie dotyczy obu jednostek produkcji: API i procesu roboczego (agenta).
for jednostka in danaco-nexus-api.service danaco-nexus-worker.service; do
  systemctl restart "$jednostka" 2>/dev/null || sudo systemctl restart "$jednostka"
done
echo "produkcja cofnięta: $BIEZACE → $ZNACZNIK"
