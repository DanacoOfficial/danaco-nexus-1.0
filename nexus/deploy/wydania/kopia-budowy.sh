#!/usr/bin/env bash
# Zakłada czystą kopię roboczą do budowy wydania z origin/main — i usuwa ją po budowie.
#
#   deploy/wydania/kopia-budowy.sh [--ref REF] [--katalog KATALOG] [--bez-pobrania] [--dowiaz-node-modules]
#   deploy/wydania/kopia-budowy.sh --usun KATALOG
#
# Od fali 0 planu naprawy wydania powstają wyłącznie z origin/main, a nie z drzewa wspólnego
# /danaco/nexus/repozytorium: pracuje w nim kilka sesji naraz, bywa na innej gałęzi i ma
# niezatwierdzone zmiany. Skrypt pobiera origin, zakłada kopię (git worktree z odłączonym
# HEAD na wskazanym commicie, domyślnie origin/main) i podpina w niej to, czego git nie
# przechowuje, a bez czego bramka nie ruszy: `.venv` drzewa głównego. Lekkie źródła marki
# (`marka/`: kod ekranu ładowania i teł, kroje, znak, ikony) kopia ma z gita (Z61), a media
# pakietów marki `frontend/scripts/zasoby.py` bierze z `marka/` drzewa głównego sam.
# Zależności interfejsu instaluje w kopii `npm ci` z package-lock.json
# (`--dowiaz-node-modules` zamiast tego podpina node_modules drzewa głównego). Blokadę bramki
# i dzienniki budowa z kopii dzieli z drzewem głównym (uklad.sh, `korzen_wspolny`).
#
# Ostatni wiersz wyjścia to katalog kopii. Polecenie budowy i usunięcia skrypt wypisuje wyżej.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"

REF=origin/main
KATALOG=""
POBIERZ=1
USUN=""
NPM_CI=1
# Czego gita nie ma w kopii, a czego potrzebuje bramka — dowiązania do drzewa głównego.
PODPIETE=(.venv)
# Wszystkie dowiązania, jakie kopia mogła dostać — przy usuwaniu odpinane przed kopią
# (`marka` — kopie sprzed Z61, gdy cały pakiet marki był dowiązaniem).
DOWIAZANIA=(.venv marka frontend/node_modules)

while [ $# -gt 0 ]; do
  case "$1" in
    --ref) REF="${2:?--ref wymaga nazwy albo commita}"; shift 2 ;;
    --katalog) KATALOG="${2:?--katalog wymaga ścieżki}"; shift 2 ;;
    --bez-pobrania) POBIERZ=0; shift ;;
    --dowiaz-node-modules) NPM_CI=0; PODPIETE+=(frontend/node_modules); shift ;;
    --usun) USUN="${2:?--usun wymaga katalogu kopii}"; shift 2 ;;
    -h|--help) sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Nieznany argument: $1" >&2; exit 2 ;;
  esac
done

git -C "$KORZEN_WSPOLNY" rev-parse --git-dir >/dev/null 2>&1 \
  || { echo "$KORZEN_WSPOLNY nie jest repozytorium git." >&2; exit 1; }
WSPOLNY_GIT="$(git -C "$KORZEN_WSPOLNY" rev-parse --path-format=absolute --git-common-dir)"

if [ -n "$USUN" ]; then
  [ -d "$USUN" ] || { echo "Nie ma katalogu $USUN." >&2; exit 1; }
  USUN="$(cd "$USUN" && pwd -P)"
  # Usuwamy wyłącznie kopię tego repozytorium z odłączonym HEAD — nigdy drzewa głównego
  # ani kopii roboczej z gałęzią (tam mogła zostać czyjaś praca).
  if [ "$USUN" = "$(cd "$KORZEN_WSPOLNY" && pwd -P)" ]; then
    echo "To drzewo główne repozytorium, nie kopia do budowy." >&2
    exit 1
  fi
  if [ "$(git -C "$USUN" rev-parse --show-toplevel 2>/dev/null)" != "$USUN" ] \
      || [ "$(git -C "$USUN" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" != "$WSPOLNY_GIT" ]; then
    echo "$USUN nie jest kopią roboczą tego repozytorium." >&2
    exit 1
  fi
  if git -C "$USUN" symbolic-ref -q HEAD >/dev/null; then
    echo "$USUN stoi na gałęzi — kopia do budowy ma odłączony HEAD; nie usuwam." >&2
    exit 1
  fi
  # Najpierw same dowiązania (bez podążania za nimi), potem kopia z plikami budowy.
  for sciezka in "${DOWIAZANIA[@]}"; do
    if [ -L "$USUN/$sciezka" ]; then unlink "$USUN/$sciezka"; fi
  done
  git -C "$KORZEN_WSPOLNY" worktree remove --force "$USUN"
  echo "usunięta kopia: $USUN"
  exit 0
fi

if [ "$POBIERZ" -eq 1 ]; then
  git -C "$KORZEN_WSPOLNY" fetch --quiet origin
fi
COMMIT="$(git -C "$KORZEN_WSPOLNY" rev-parse --verify --quiet "$REF^{commit}")" \
  || { echo "Nie ma commita $REF." >&2; exit 1; }
if [ -z "$KATALOG" ]; then
  KATALOG="$KORZEN_WSPOLNY/.tmp/budowa-${COMMIT:0:12}"
fi
[ ! -e "$KATALOG" ] || { echo "Kopia $KATALOG już istnieje — usuń ją: $0 --usun $KATALOG" >&2; exit 1; }
mkdir -p "$(dirname "$KATALOG")"

git -C "$KORZEN_WSPOLNY" worktree add --quiet --detach "$KATALOG" "$COMMIT"
KATALOG="$(cd "$KATALOG" && pwd -P)"

for sciezka in "${PODPIETE[@]}"; do
  if [ -e "$KORZEN_WSPOLNY/$sciezka" ]; then
    mkdir -p "$(dirname "$KATALOG/$sciezka")"
    ln -s "$KORZEN_WSPOLNY/$sciezka" "$KATALOG/$sciezka"
  else
    echo "UWAGA: w drzewie głównym nie ma $sciezka — bramka w kopii go nie znajdzie." >&2
  fi
done

if [ "$NPM_CI" -eq 1 ]; then
  # Własne node_modules kopii, dokładnie z blokady — budowa nie zależy od stanu drzewa wspólnego.
  ( cd "$KATALOG/frontend" && npm ci --prefer-offline --no-audit --no-fund ) >&2
fi

ZRODLO_REF="$REF"
if [ "$(git -C "$KORZEN_WSPOLNY" rev-parse --verify --quiet 'refs/remotes/origin/main^{commit}' || true)" = "$COMMIT" ]; then
  ZRODLO_REF="origin/main"
fi
cat >&2 <<OPIS
kopia do budowy: $KATALOG
commit: $COMMIT ($ZRODLO_REF)

budowa (NEXUS_PATH_USLUGI — PATH usług, jak w konfiguracji produkcji):
  NEXUS_APLIKACJA_DIR=${APLIKACJA:-/danaco/nexus/aplikacja} NEXUS_PATH_USLUGI='…' $KATALOG/deploy/wydania/zbuduj.sh
po budowie:
  $0 --usun $KATALOG
OPIS
printf '%s\n' "$KATALOG"
