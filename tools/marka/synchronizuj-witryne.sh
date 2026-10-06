#!/usr/bin/env bash
# Kod ekranu ładowania i teł na żywo: jedno źródło — `marka/` repozytorium aplikacji (Z61) — i jego
# kopia w repozytorium witryny danaco-nexus.pl (public/ladowanie, public/tla/<tło>/).
#
#   tools/marka/synchronizuj-witryne.sh <repozytorium witryny>             — porównanie sum SHA-256
#   tools/marka/synchronizuj-witryne.sh <repozytorium witryny> --wykonaj   — kopia z aplikacji do witryny
#
# Porównanie bierze każdy plik kodu (.js, .css) witryny z public/ladowanie i public/tla/<tło>/
# i jego odpowiednik z marka/landing/ladowanie albo marka/landing/tla/<tło>/ aplikacji. Kod 1, gdy
# któryś się różni albo aplikacja go nie ma. --wykonaj nadpisuje różniące się pliki witryny wersją
# z aplikacji (commit w repozytorium witryny robi jego właściciel; pliku, którego aplikacja nie ma,
# nie rusza). Nagrania i grafiki teł to media pakietu marki, nie kod — skrypt ich nie porównuje.
set -euo pipefail

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WITRYNA="${1:?Podaj katalog repozytorium witryny (np. /danaco-projects/danaco-nexus-1.0/nexus/witryna/repozytorium)}"
WYKONAJ=0
case "${2:-}" in
  "") ;;
  --wykonaj) WYKONAJ=1 ;;
  *) echo "Nieznany argument: $2 (znany: --wykonaj)" >&2; exit 2 ;;
esac
[ -d "$WITRYNA/public" ] || { echo "Nie ma $WITRYNA/public — to nie repozytorium witryny." >&2; exit 2; }

zgodne=0
rozne=0
porownaj() {
  local witryny="$1" aplikacji="$2"
  if [ ! -f "$aplikacji" ]; then
    echo "brak w aplikacji: ${aplikacji#"$KORZEN"/} (witryna ma ${witryny#"$WITRYNA"/})"
    rozne=$((rozne + 1))
    return
  fi
  if [ "$(sha256sum < "$witryny")" = "$(sha256sum < "$aplikacji")" ]; then
    zgodne=$((zgodne + 1))
    return
  fi
  echo "różni się: ${witryny#"$WITRYNA"/} ≠ ${aplikacji#"$KORZEN"/}"
  rozne=$((rozne + 1))
  if [ "$WYKONAJ" -eq 1 ]; then
    cp "$aplikacji" "$witryny"
    echo "  skopiowano wersję aplikacji"
  fi
}

shopt -s nullglob
for plik in "$WITRYNA"/public/ladowanie/*.js "$WITRYNA"/public/ladowanie/*.css; do
  porownaj "$plik" "$KORZEN/marka/landing/ladowanie/$(basename "$plik")"
done
for plik in "$WITRYNA"/public/tla/*/*.js "$WITRYNA"/public/tla/*/*.css; do
  porownaj "$plik" "$KORZEN/marka/landing/tla/$(basename "$(dirname "$plik")")/$(basename "$plik")"
done
echo "kod ekranu ładowania i teł: zgodnych $zgodne, różnych $rozne"
if [ "$rozne" -gt 0 ] && [ "$WYKONAJ" -eq 0 ]; then
  exit 1
fi
