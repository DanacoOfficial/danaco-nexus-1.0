#!/usr/bin/env bash
# Przesuwa wersję witryny o etap: magazyn wersji → przedsionek → produkcja.
#
#   wydania/wypchnij.sh przedsionek [znacznik]  — wystawia wersję (domyślnie najnowszą) na przedsionek
#   wydania/wypchnij.sh produkcja              — promuje to, co stoi w przedsionku
#   wydania/wypchnij.sh produkcja <znacznik>   — promuje wskazaną wersję (z ostrzeżeniem, gdy nie była w przedsionku)
#
# Wersja to pliki statyczne, więc wypchnięcie to przestawienie dowiązania — bez restartu usług.
# Dotychczasowa produkcja trafia do produkcja/poprzednie/1 (starsze przesuwają się dalej, szósta
# wypada), więc cofnięcie to jedno polecenie: wydania/cofnij.sh. Konfiguracji Caddy skrypt nie
# zmienia; nowa mapa przekierowań w wersji wymaga przeładowania Caddy (etap 2 i 4 planu).

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
ETAP="${1:-}"
ZNACZNIK="${2:-}"

[ -n "$ETAP" ] || { echo "Podaj etap: przedsionek albo produkcja." >&2; exit 2; }

zmienione_przekierowania() {
  # Czy wersja $1 ma inną mapę przekierowań niż wersja $2 (wtedy potrzebne przeładowanie Caddy).
  [ -n "$2" ] && ! cmp -s "$WERSJE/$1/caddy/witryna.caddy" "$WERSJE/$2/caddy/witryna.caddy"
}

case "$ETAP" in
  przedsionek)
    [ -n "$ZNACZNIK" ] || ZNACZNIK="$(lista_wersji | tail -1)"
    if [ -z "$ZNACZNIK" ] || ! czy_wersja "$ZNACZNIK"; then echo "Nie ma kompletnej wersji ${ZNACZNIK:-(brak wersji)}." >&2; exit 1; fi
    mkdir -p "$(dirname "$PRZEDSIONEK")"
    DOTAD="$(znacznik_z "$PRZEDSIONEK")"
    przestaw "$PRZEDSIONEK" "$WERSJE/$ZNACZNIK"
    echo "przedsionek: $ZNACZNIK → https://test.danaco-nexus.pl (było: ${DOTAD:-brak})"
    if zmienione_przekierowania "$ZNACZNIK" "$DOTAD"; then echo "uwaga: zmieniona konfiguracja Caddy wersji — przeładuj Caddy przedsionka." >&2; fi
    ;;
  produkcja)
    W_PRZEDSIONKU="$(znacznik_z "$PRZEDSIONEK")"
    if [ -z "$ZNACZNIK" ]; then
      ZNACZNIK="$W_PRZEDSIONKU"
      [ -n "$ZNACZNIK" ] || { echo "Przedsionek jest pusty — najpierw wypchnij tam wersję." >&2; exit 1; }
    elif [ "$ZNACZNIK" != "$W_PRZEDSIONKU" ]; then
      echo "uwaga: $ZNACZNIK nie stoi w przedsionku (tam: ${W_PRZEDSIONKU:-brak}); promuję na wyraźne polecenie." >&2
    fi
    czy_wersja "$ZNACZNIK" || { echo "Nie ma kompletnej wersji $ZNACZNIK." >&2; exit 1; }
    mkdir -p "$KATALOG_POPRZEDNICH"
    # Dwie promocje albo promocja i cofnięcie naraz pomieszałyby listę poprzednich.
    exec 8>"$KATALOG_POPRZEDNICH/.blokada"
    flock 8
    DOTAD="$(znacznik_z "$BIEZACA")"
    # Najpierw lista, potem bieżąca: przerwanie w połowie zostawia najwyżej wersję wpisaną dwa razy.
    mapfile -t LISTA < <({ echo "$DOTAD"; poprzednie; } | grep -vxF -e "$ZNACZNIK" | bez_powtorzen)
    zapisz_poprzednie "${LISTA[@]}"
    przestaw "$BIEZACA" "$WERSJE/$ZNACZNIK"
    exec 8>&-
    COFNIECIE="$(znacznik_z "$KATALOG_POPRZEDNICH/1" || true)"
    echo "produkcja: $ZNACZNIK → https://danaco-nexus.pl (cofnięcie do: ${COFNIECIE:-brak})"
    if zmienione_przekierowania "$ZNACZNIK" "$DOTAD"; then echo "uwaga: zmieniona konfiguracja Caddy wersji — przeładuj Caddy produkcji." >&2; fi
    ;;
  *)
    echo "Nieznany etap: $ETAP (przedsionek albo produkcja)." >&2
    exit 2
    ;;
esac
