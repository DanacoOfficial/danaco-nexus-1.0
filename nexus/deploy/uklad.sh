# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# shellcheck shell=bash
# Układ katalogów etapów Nexusa na serwerze dla skryptów deploy/ (odpowiednik backend/nexus/uklad.py).
#
# Układ projektu: <projekt>/environments/<production|staging>/nexus/{app,config,data}, wersje w
# <projekt>/releases/nexus, pliki *.env etapów w <sekrety>/nexus/<production|staging>. Dopóki projekt
# nie ma environments/production/nexus, obowiązuje poprzedni układ <projekt>/nexus/<produkcja|przedsionek>
# z biezaca/wersja, konfiguracja/ i dane/ (pliki *.env w konfiguracja/).
# NEXUS_PROJEKT_DIR i NEXUS_SEKRETY_DIR zmieniają korzenie.

NEXUS_PROJEKT_DIR="${NEXUS_PROJEKT_DIR:-/danaco-nexus/danaco-projects/danaco-nexus-1.0}"
NEXUS_SEKRETY_DIR="${NEXUS_SEKRETY_DIR:-/etc/danaco/secrets/danaco-nexus-1.0/nexus}"
if [ -d "$NEXUS_PROJEKT_DIR/environments/production/nexus" ]; then
    NEXUS_UKLAD_PROJEKTU=1
else
    NEXUS_UKLAD_PROJEKTU=0
fi

# Katalog etapu $1 (production albo staging; dawne nazwy produkcja i przedsionek też działają).
nexus_katalog_etapu() {
    if [ "$NEXUS_UKLAD_PROJEKTU" = 1 ]; then
        case "$1" in
            production | produkcja) echo "$NEXUS_PROJEKT_DIR/environments/production/nexus" ;;
            staging | przedsionek) echo "$NEXUS_PROJEKT_DIR/environments/staging/nexus" ;;
            *) return 2 ;;
        esac
    else
        case "$1" in
            production) echo "$NEXUS_PROJEKT_DIR/nexus/produkcja" ;;
            staging) echo "$NEXUS_PROJEKT_DIR/nexus/przedsionek" ;;
            *) echo "$NEXUS_PROJEKT_DIR/nexus/$1" ;;
        esac
    fi
}

# Dowiązanie etapu $1 na wersję.
nexus_wersja_etapu() {
    if [ "$NEXUS_UKLAD_PROJEKTU" = 1 ]; then
        echo "$(nexus_katalog_etapu "$1")/current"
    elif [ "$1" = produkcja ] || [ "$1" = production ]; then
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

# Katalog sekretów etapu $1: pliki *.env oraz pojedyncze sekrety (cloud-token, cloud-sso-secret,
# google-api-key, home-app-key, system-mail.json, qdrant-api-key, qdrant.env, vapid,
# semantic-scholar-key). W config/ zostają tylko pliki bez sekretów (chmura/, postgres/, qdrant/, valkey/).
nexus_sekrety_etapu() {
    if [ "$NEXUS_UKLAD_PROJEKTU" = 1 ]; then
        case "$1" in
            production | produkcja) echo "$NEXUS_SEKRETY_DIR/production" ;;
            staging | przedsionek) echo "$NEXUS_SEKRETY_DIR/staging" ;;
            *) return 2 ;;
        esac
    else
        nexus_konfiguracja_etapu "$1"
    fi
}

# Plik środowiska etapu $1 w jego katalogu sekretów: w układzie projektu production.env i staging.env
# (nazwy z /etc/danaco/secrets: produkcja.env i przedsionek.env w dawnym układzie).
nexus_env_etapu() {
    local nazwa="$1"
    if [ "$NEXUS_UKLAD_PROJEKTU" = 1 ]; then
        case "$1" in
            production | produkcja) nazwa=production ;;
            staging | przedsionek) nazwa=staging ;;
            *) return 2 ;;
        esac
    else
        case "$1" in
            production) nazwa=produkcja ;;
            staging) nazwa=przedsionek ;;
        esac
    fi
    printf '%s/%s.env\n' "$(nexus_sekrety_etapu "$1")" "$nazwa"
}

# Zapisuje standardowe wejście do pliku sekretu $1 atomowo (plik tymczasowy w tym samym katalogu,
# potem mv), z prawami 0600 i właścicielem $2 (konto usługi). Katalog sekretów etapu bywa własnością
# roota (0711) — wtedy zapis wymaga roota (install -o); gdy katalog jest zapisywalny dla bieżącego
# konta, zapis idzie bez sudo (konto usługi). Wartość nie trafia do argumentów procesów.
nexus_zapisz_sekret() {
    local cel="$1" konto="$2" katalog tymczasowy
    katalog="$(dirname -- "$cel")"
    tymczasowy="$katalog/.$(basename -- "$cel").nowy"
    if [ ! -w "$katalog" ] && [ -f "$cel" ] && [ -w "$cel" ]; then
        # Katalog należy do roota, a plik do konta usługi: zapis w miejscu (bez nowego pliku w katalogu).
        # Wejście czytane w całości przed otwarciem pliku: potok może jeszcze czytać ten sam plik (nexus.env).
        local tresc
        tresc="$(cat; printf x)"
        printf '%s' "${tresc%x}" > "$cel"
        return
    fi
    if [ -w "$katalog" ]; then
        (umask 077; cat > "$tymczasowy")
        if [ "$(id -u)" -eq 0 ]; then chown "$konto:$(id -gn "$konto")" "$tymczasowy"; fi
    elif [ "$(id -u)" -eq 0 ]; then
        install -m 0600 -o "$konto" -g "$(id -gn "$konto")" /dev/stdin "$tymczasowy"
    else
        echo "Brak prawa zapisu w $katalog — uruchom jako root (sudo) albo jako właściciel katalogu." >&2
        return 1
    fi
    mv -f -- "$tymczasowy" "$cel"
}

# Czy bieżące konto to konto usługi $1 albo root (zapis sekretu przez nexus_zapisz_sekret).
nexus_konto_zapisu() {
    [ "$(id -un)" = "$1" ] || [ "$(id -u)" -eq 0 ]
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
