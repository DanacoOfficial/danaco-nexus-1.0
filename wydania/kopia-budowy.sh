#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Zakłada czystą kopię repozytorium (monorepo) do budowy wersji aplikacji — i usuwa ją po budowie.
#
#   wydania/kopia-budowy.sh <aplikacja> [--ref REF] [--katalog KATALOG] [--bez-pobrania]
#   wydania/kopia-budowy.sh <aplikacja> --usun KATALOG
#
# W drzewie głównym repozytorium pracuje kilka sesji naraz, bywa na innej gałęzi i ma
# niezatwierdzone zmiany, więc wersje powstają w kopii: git worktree całego repozytorium (KOD)
# z odłączonym HEAD na wskazanym commicie (domyślnie GALAZ_ZRODLOWA z konfiguracji, przed tym
# pobranie jej zdalnego repozytorium), zakładany w <KOD>/<PREFIKS_REPOZYTORIUM>/.tmp. Drzewo budowy
# aplikacji to podkatalog kopii <kopia>/<PREFIKS_REPOZYTORIUM>; dostaje dowiązania do tego, czego git
# nie przechowuje, a bez czego kontrola nie ruszy (KOPIA_PODPIETE z konfiguracji, np. .venv — ścieżki
# względem katalogu aplikacji), a hak przygotuj_kopie_aplikacji resztę (np. npm ci). zbuduj.sh bez
# --kod zakłada ją i usuwa sam.
#
# Ostatni wiersz wyjścia to katalog kopii (korzeń worktree).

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
    if [ -L "$USUN/$PREFIKS_REPOZYTORIUM/$sciezka" ]; then unlink "$USUN/$PREFIKS_REPOZYTORIUM/$sciezka"; fi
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
git -C "$KOD" cat-file -e "$COMMIT:$PREFIKS_REPOZYTORIUM" 2>/dev/null || {
  echo "Commit $COMMIT ($REF) nie ma katalogu aplikacji $PREFIKS_REPOZYTORIUM/." >&2
  exit 1
}
# Aplikacja z repozytorium wewnętrznym (tools/sync-wewnetrzne/komponenty.tsv): wersja powstaje tylko z rewizji, której
# katalog aplikacji jest równy gałęzi main repozytorium wewnętrznego (kontrola rozjazdu); inne aplikacje — bez kontroli.
SYNC_WEWNETRZNE="$KOD/tools/sync-wewnetrzne/sync-wewnetrzne"
if [ -x "$SYNC_WEWNETRZNE" ]; then
  "$SYNC_WEWNETRZNE" sprawdz --rewizja "$COMMIT" "$PREFIKS_REPOZYTORIUM" >&2 || {
    echo "Wersja $APLIKACJA z $COMMIT ($REF) wstrzymana: katalog $PREFIKS_REPOZYTORIUM/ ≠ repozytorium wewnętrzne — najpierw: tools/sync-wewnetrzne/sync-wewnetrzne eksportuj $PREFIKS_REPOZYTORIUM i push." >&2
    exit 1
  }
fi
if [ -z "$KATALOG" ]; then
  KATALOG="$KOD/$PREFIKS_REPOZYTORIUM/.tmp/budowa-${COMMIT:0:12}"
fi
[ ! -e "$KATALOG" ] || {
  echo "Kopia $KATALOG już istnieje — usuń ją: $0 $APLIKACJA --usun $KATALOG" >&2
  exit 1
}
mkdir -p "$(dirname "$KATALOG")"

git -C "$KOD" worktree add --quiet --detach "$KATALOG" "$COMMIT"
KATALOG="$(cd "$KATALOG" && pwd -P)"
APLIKACJA_W_KOPII="$KATALOG/$PREFIKS_REPOZYTORIUM"

for sciezka in "${KOPIA_PODPIETE[@]}"; do
  if [ -e "$KOD/$PREFIKS_REPOZYTORIUM/$sciezka" ]; then
    mkdir -p "$(dirname "$APLIKACJA_W_KOPII/$sciezka")"
    ln -s "$KOD/$PREFIKS_REPOZYTORIUM/$sciezka" "$APLIKACJA_W_KOPII/$sciezka"
  else
    echo "UWAGA: w drzewie głównym nie ma $PREFIKS_REPOZYTORIUM/$sciezka — kontrola w kopii go nie znajdzie." >&2
  fi
done

if wczytaj_haki "$APLIKACJA_W_KOPII"; then
  (cd "$APLIKACJA_W_KOPII" && przygotuj_kopie_aplikacji "$APLIKACJA_W_KOPII") >&2
fi

cat >&2 <<OPIS
kopia do budowy: $KATALOG (aplikacja: $APLIKACJA_W_KOPII)
commit: $COMMIT ($REF)
budowa:      $SKRYPTY/zbuduj.sh $APLIKACJA --kod $APLIKACJA_W_KOPII
po budowie:  $0 $APLIKACJA --usun $KATALOG
OPIS
printf '%s\n' "$KATALOG"
