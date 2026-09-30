#!/usr/bin/env bash
# Odświeża pakiet (programy/ obok skryptu) ze stanu serwera według dziennika zmian katalogu.
#
#   zbierz.sh DZIENNIK.tsv [--sucho]
#
# DZIENNIK.tsv ma kolumny: czas, wykonawca, plik_serwera, dzialanie, kopia, uzasadnienie (nagłówek w pierwszym
# wierszu). Dla każdego pliku pod <korzeń>/programy z dziennika liczy się ostatnie działanie:
#   zmiana, nowy   – zwykły plik jest kopiowany do pakietu pod tą samą ścieżką względną,
#   usunięty       – plik znika z pakietu,
#   kopia-wstepna  – pomijane (kopia zapasowa, nie zmiana).
# Katalogi i dowiązania z dziennika są pomijane, podobnie pliki generowane (indeks.json, INDEKS.md), kopie
# *.przed*, pliki pow. 5 MB i pliki z nazwą wskazującą sekret. Zawsze zbierany jest też plik z listy STALE
# (jedyna kopia pliku, którego na serwerze nikt nie trzyma w repozytorium). Na końcu bazy.sha256 dostaje sumy
# plików pakietu z chwili zebrania (wgraj.sh nie nadpisze pliku, który na serwerze zmienił się po niej).
# DANACO_KORZEN (domyślnie /danaco) wskazuje korzeń z programy/ (próby na kopii).
set -euo pipefail

Z=$(cd "$(dirname "$0")" && pwd)
KORZEN=${DANACO_KORZEN:-/danaco}
DZIENNIK=${1:-}
SUCHO=0
[ "${2:-}" = "--sucho" ] && SUCHO=1
[ -n "$DZIENNIK" ] && [ -f "$DZIENNIK" ] || { echo "użycie: zbierz.sh DZIENNIK.tsv [--sucho]" >&2; exit 2; }
LIMIT=$((5 * 1024 * 1024))
#: Pliki zbierane zawsze (ścieżki względem korzenia), nawet gdy dziennik ich nie wymienia.
STALE=(programy/danaco/narzedzia/danaco_zasoby.py)

pomin_nazwa() {
  case "$1" in
    */indeks.json | */INDEKS.md | *.przed* | *.bak | *.pem | *.key | *sekret* | */.env | */.env.*) return 0 ;;
  esac
  return 1
}

KOPIOWANE=0
USUNIETE=0
POMINIETE=0
while IFS=$'\t' read -r dzialanie plik; do
  wzgledna=${plik#"$KORZEN/"}
  case "$plik" in "$KORZEN/programy/"*) ;; *) continue ;; esac
  cel="$Z/$wzgledna"
  if [ "$dzialanie" = "usunięty" ]; then
    if [ -e "$cel" ]; then
      [ "$SUCHO" -eq 1 ] || rm -f "$cel"
      echo "usunięty z pakietu: $wzgledna"
      USUNIETE=$((USUNIETE + 1))
    fi
  elif [ -f "$plik" ] && [ ! -L "$plik" ]; then
    if pomin_nazwa "$plik" || [ "$(stat -c %s "$plik")" -gt "$LIMIT" ]; then
      echo "pominięty (plik generowany, duży albo sekret): $wzgledna"
      POMINIETE=$((POMINIETE + 1))
      continue
    fi
    if [ "$SUCHO" -eq 0 ]; then
      mkdir -p "$(dirname "$cel")"
      cp -f "$plik" "$cel"
    fi
    echo "zebrany: $wzgledna"
    KOPIOWANE=$((KOPIOWANE + 1))
  else
    echo "pominięty (katalog, dowiązanie albo brak pliku): $wzgledna"
    POMINIETE=$((POMINIETE + 1))
  fi
done < <(awk -F'\t' 'NR > 1 && $4 != "kopia-wstepna" && $3 != "" { d[$3] = $4 } END { for (p in d) print d[p] "\t" p }' "$DZIENNIK" | sort -t$'\t' -k2)

for stala in "${STALE[@]}"; do
  if [ -f "$KORZEN/$stala" ]; then
    if [ "$SUCHO" -eq 0 ]; then
      mkdir -p "$(dirname "$Z/$stala")"
      cp -f "$KORZEN/$stala" "$Z/$stala"
    fi
    echo "zebrany (stały): $stala"
    KOPIOWANE=$((KOPIOWANE + 1))
  fi
done

if [ "$SUCHO" -eq 0 ]; then
  : > "$Z/bazy.sha256"
  while IFS= read -r -d '' zebrany; do
    wzgledna=${zebrany#"$Z"/}
    printf '%s  %s\n' "$(sha256sum < "$zebrany" | cut -d' ' -f1)" "$wzgledna" >> "$Z/bazy.sha256"
  done < <(find "$Z/programy" -type f -print0 | sort -z)
fi
echo "== zebranych $KOPIOWANE, usuniętych z pakietu $USUNIETE, pominiętych $POMINIETE"
