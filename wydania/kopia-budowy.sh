#!/usr/bin/env bash
# Zakłada czystą kopię repozytorium aplikacji do budowy wersji — i usuwa ją po budowie.
#
#   wydania/kopia-budowy.sh <aplikacja> [--ref REF] [--katalog KATALOG] [--bez-pobrania]
#   wydania/kopia-budowy.sh <aplikacja> --usun KATALOG
#
# W drzewie głównym repozytorium aplikacji pracuje kilka sesji naraz, bywa na innej gałęzi i ma
# niezatwierdzone zmiany, więc wersje powstają w kopii: git worktree z odłączonym HEAD na
# wskazanym commicie (domyślnie GALAZ_ZRODLOWA z konfiguracji, przed tym pobranie jej zdalnego
# repozytorium). Kopia dostaje dowiązania do tego, czego git nie przechowuje, a bez czego bramka
# nie ruszy (KOPIA_PODPIETE z konfiguracji, np. .venv), a hak przygotuj_kopie_aplikacji resztę
# (np. npm ci). zbuduj.sh bez --kod zakłada ją i usuwa sam.
#
# Ostatni wiersz wyjścia to katalog kopii.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
case "${1:-}" in -h | --help)
  sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
  ;;
esac
wczytaj_aplikacje "${1:-}"
shift

REF="$GALAZ_ZRODLOWA"
KATALOG=""
POBIERZ=1
USUN=""
while [ $# -gt 0 ]; do
  case "$1" in
    --ref)
      REF="${2:?--ref wymaga nazwy albo commita}"
      shift 2
      ;;
    --katalog)
      KATALOG="${2:?--katalog wymaga ścieżki}"
      shift 2
      ;;
    --bez-pobrania)
      POBIERZ=0
      shift
      ;;
    --usun)
      USUN="${2:?--usun wymaga katalogu kopii}"
      shift 2
      ;;
    -h | --help)
      sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Nieznany argument: $1" >&2
      exit 2
      ;;
  esac
done

git -C "$KOD" rev-parse --git-dir >/dev/null 2>&1 || {
  echo "$KOD nie jest repozytorium git." >&2
  exit 1
}
WSPOLNY_GIT="$(git -C "$KOD" rev-parse --path-format=absolute --git-common-dir)"

if [ -n "$USUN" ]; then
  [ -d "$USUN" ] || {
    echo "Nie ma katalogu $USUN." >&2
    exit 1
  }
  USUN="$(cd "$USUN" && pwd -P)"
  # Usuwamy wyłącznie kopię tego repozytorium z odłączonym HEAD — nigdy drzewa głównego ani
  # kopii roboczej z gałęzią (tam mogła zostać czyjaś praca).
  if [ "$USUN" = "$(cd "$KOD" && pwd -P)" ]; then
    echo "To drzewo główne repozytorium, nie kopia do budowy." >&2
    exit 1
  fi
  if [ "$(git -C "$USUN" rev-parse --show-toplevel 2>/dev/null)" != "$USUN" ] ||
    [ "$(git -C "$USUN" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" != "$WSPOLNY_GIT" ]; then
    echo "$USUN nie jest kopią roboczą repozytorium $KOD." >&2
    exit 1
  fi
  if git -C "$USUN" symbolic-ref -q HEAD >/dev/null; then
    echo "$USUN stoi na gałęzi — kopia do budowy ma odłączony HEAD; nie usuwam." >&2
    exit 1
  fi
  # Najpierw same dowiązania (bez podążania za nimi), potem kopia z plikami budowy.
  for sciezka in "${KOPIA_PODPIETE[@]}"; do
    if [ -L "$USUN/$sciezka" ]; then unlink "$USUN/$sciezka"; fi
  done
  git -C "$KOD" worktree remove --force "$USUN"
  echo "usunięta kopia: $USUN"
  exit 0
fi

ZDALNE="$(zdalne_galezi_zrodlowej)"
if [ "$POBIERZ" -eq 1 ] && [ -n "$ZDALNE" ]; then
  git -C "$KOD" fetch --quiet "$ZDALNE"
fi
COMMIT="$(git -C "$KOD" rev-parse --verify --quiet "$REF^{commit}")" || {
  echo "Nie ma commita $REF." >&2
  exit 1
}
if [ -z "$KATALOG" ]; then
  KATALOG="$KOD/.tmp/budowa-${COMMIT:0:12}"
fi
[ ! -e "$KATALOG" ] || {
  echo "Kopia $KATALOG już istnieje — usuń ją: $0 $APLIKACJA --usun $KATALOG" >&2
  exit 1
}
mkdir -p "$(dirname "$KATALOG")"

git -C "$KOD" worktree add --quiet --detach "$KATALOG" "$COMMIT"
KATALOG="$(cd "$KATALOG" && pwd -P)"

for sciezka in "${KOPIA_PODPIETE[@]}"; do
  if [ -e "$KOD/$sciezka" ]; then
    mkdir -p "$(dirname "$KATALOG/$sciezka")"
    ln -s "$KOD/$sciezka" "$KATALOG/$sciezka"
  else
    echo "UWAGA: w drzewie głównym nie ma $sciezka — bramka w kopii go nie znajdzie." >&2
  fi
done

if wczytaj_haki "$KATALOG"; then
  (cd "$KATALOG" && przygotuj_kopie_aplikacji "$KATALOG") >&2
fi

cat >&2 <<OPIS
kopia do budowy: $KATALOG
commit: $COMMIT ($REF)
budowa:      $SKRYPTY/zbuduj.sh $APLIKACJA --kod $KATALOG
po budowie:  $0 $APLIKACJA --usun $KATALOG
OPIS
printf '%s\n' "$KATALOG"
