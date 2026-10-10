# shellcheck shell=bash
# Układ katalogów etapów Nexusa na serwerze dla skryptów deploy/ (odpowiednik backend/nexus/uklad.py).
#
# Układ projektu: <projekt>/environments/<production|staging>/nexus/{app,config,data}, wersje w
# <projekt>/releases/nexus, pliki *.env etapów w <sekrety>/nexus/<production|staging>. Dopóki projekt
# nie ma environments/production/nexus, obowiązuje poprzedni układ <projekt>/nexus/<produkcja|przedsionek>
# z biezaca/wersja, konfiguracja/ i dane/ (pliki *.env w konfiguracja/).
# NEXUS_PROJEKT_DIR i NEXUS_SEKRETY_DIR zmieniają korzenie.

NEXUS_PROJEKT_DIR="${NEXUS_PROJEKT_DIR:-/danaco-nexus/danaco-projects/danaco-nexus-1.0}"
NEXUS_SEKRETY_DIR="${NEXUS_SEKRETY_DIR:-/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus}"
if [ -d "$NEXUS_PROJEKT_DIR/environments/production/nexus" ]; then
    NEXUS_UKLAD_PROJEKTU=1
else
    NEXUS_UKLAD_PROJEKTU=0
fi

# Katalog etapu $1 (produkcja albo przedsionek).
nexus_katalog_etapu() {
    if [ "$NEXUS_UKLAD_PROJEKTU" = 1 ]; then
        case "$1" in
            produkcja) echo "$NEXUS_PROJEKT_DIR/environments/production/nexus" ;;
            przedsionek) echo "$NEXUS_PROJEKT_DIR/environments/staging/nexus" ;;
            *) return 2 ;;
        esac
    else
        echo "$NEXUS_PROJEKT_DIR/nexus/$1"
    fi
}

# Dowiązanie etapu $1 na wersję.
nexus_wersja_etapu() {
    if [ "$NEXUS_UKLAD_PROJEKTU" = 1 ]; then
        echo "$(nexus_katalog_etapu "$1")/app"
    elif [ "$1" = produkcja ]; then
        echo "$(nexus_katalog_etapu "$1")/biezaca"
    else
        echo "$(nexus_katalog_etapu "$1")/wersja"
    fi
}

nexus_dane_etapu() {
    if [ "$NEXUS_UKLAD_PROJEKTU" = 1 ]; then echo "$(nexus_katalog_etapu "$1")/data"; else echo "$(nexus_katalog_etapu "$1")/dane"; fi
}

nexus_konfiguracja_etapu() {
    if [ "$NEXUS_UKLAD_PROJEKTU" = 1 ]; then echo "$(nexus_katalog_etapu "$1")/config"; else echo "$(nexus_katalog_etapu "$1")/konfiguracja"; fi
}

# Katalog plików *.env etapu $1.
nexus_sekrety_etapu() {
    if [ "$NEXUS_UKLAD_PROJEKTU" = 1 ]; then
        case "$1" in
            produkcja) echo "$NEXUS_SEKRETY_DIR/production" ;;
            przedsionek) echo "$NEXUS_SEKRETY_DIR/staging" ;;
            *) return 2 ;;
        esac
    else
        nexus_konfiguracja_etapu "$1"
    fi
}

# Platforma serwera w repozytorium głównym (NEXUS_PLATFORMA_DIR zmienia): repositories/danaco-nexus-1.0
# w układzie projektu, repozytorium/ w poprzednim — niezależnie od tego, czy skrypt biegnie z repozytorium, czy z wersji.
nexus_katalog_platformy() {
    if [ -n "${NEXUS_PLATFORMA_DIR:-}" ]; then
        echo "$NEXUS_PLATFORMA_DIR"
    elif [ -d "$NEXUS_PROJEKT_DIR/repositories/danaco-nexus-1.0/platforma" ]; then
        echo "$NEXUS_PROJEKT_DIR/repositories/danaco-nexus-1.0/platforma"
    else
        echo "$NEXUS_PROJEKT_DIR/repozytorium/platforma"
    fi
}
