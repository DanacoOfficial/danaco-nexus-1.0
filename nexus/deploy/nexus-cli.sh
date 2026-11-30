#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Polecenia administracyjne Danaco Nexus z uprawnieniami usługi i konfiguracją etapu, np.:
#   deploy/nexus-cli.sh doctor [--online]
#   deploy/nexus-cli.sh home-klucz pokaz
#   deploy/nexus-cli.sh --staging materialy-portalu --katalog dokumentacja/portal/tresci-startowe
#
# Kod i środowisko Pythona pochodzą z wersji, na której stoi etap (bez --staging:
# production), a nie z drzewa roboczego: `schemat --migruj` zmienia schemat bazy, więc kod spoza
# kontroli mógłby go zmienić po swojemu. Interpreter to .venv wersji (każda wersja z kontroli ma własne).
# Flaga --przedsionek (dawna nazwa --staging) działa dalej.
#
# Parametry instalacji; nieustawione dają układ serwera ns341156 (deploy/uklad.sh: environments/<etap>/nexus,
# pliki *.env w sekretach projektu; przed przejściem serwera — poprzedni układ nexus/<etap>):
#   NEXUS_USLUGA_UZYTKOWNIK       konto usług [danaco-nexus]
#   NEXUS_STAGING_ACCOUNT         konto stagingu [właściciel katalogu jego plików zmiennych]
#   NEXUS_<STAGE>_VERSION         dowiązanie do wersji etapu [<etap>/app]
#   NEXUS_<STAGE>_CONFIGURATION   pliki zmiennych po dwukropku
#                                 [<sekrety etapu>/nexus.env:<sekrety etapu>/<production|staging>.env]
#   NEXUS_<STAGE>_HOME            katalog domowy [<etap>/data]
# <STAGE> to PRODUCTION albo STAGING. Dawne nazwy NEXUS_PRZEDSIONEK_KONTO oraz NEXUS_<ETAP>_WERSJA,
# _KONFIGURACJA i _DOM (<ETAP> to PRODUKCJA albo PRZEDSIONEK) są czytane, gdy nowych brak; używa ich m.in.
# jednostka danaco-nexus-monitor.
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=deploy/uklad.sh
. "$PROJEKT/deploy/uklad.sh"
USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
# Przedsionek może działać na własnym koncie systemowym — wtedy tylko ono czyta jego pliki
# zmiennych, a mapa pg_ident wpuszcza je do jego bazy. Domyślnie konto etapu to właściciel pliku
# zmiennych przedsionka, więc polecenie działa tak samo przed przełączeniem i po nim.
KONTO="$USLUGA_UZYTKOWNIK"
# --staging is the canonical flag; the rest of the script keeps the former --przedsionek.
if [ "${1:-}" = "--staging" ]; then
    shift
    set -- --przedsionek "$@"
fi
# Canonical NEXUS_STAGING_* and NEXUS_PRODUCTION_* settings; the former Polish names are read when the new ones are unset.
STAGING_ACCOUNT="${NEXUS_STAGING_ACCOUNT:-${NEXUS_PRZEDSIONEK_KONTO:-}}"
STAGING_VERSION="${NEXUS_STAGING_VERSION:-${NEXUS_PRZEDSIONEK_WERSJA:-}}"
STAGING_CONFIGURATION="${NEXUS_STAGING_CONFIGURATION:-${NEXUS_PRZEDSIONEK_KONFIGURACJA:-}}"
STAGING_HOME="${NEXUS_STAGING_HOME:-${NEXUS_PRZEDSIONEK_DOM:-}}"
PRODUCTION_VERSION="${NEXUS_PRODUCTION_VERSION:-${NEXUS_PRODUKCJA_WERSJA:-}}"
PRODUCTION_CONFIGURATION="${NEXUS_PRODUCTION_CONFIGURATION:-${NEXUS_PRODUKCJA_KONFIGURACJA:-}}"
PRODUCTION_HOME="${NEXUS_PRODUCTION_HOME:-${NEXUS_PRODUKCJA_DOM:-}}"
case "${1:-}" in
    --przedsionek)
        plik_zmiennych="${STAGING_CONFIGURATION:-$(nexus_sekrety_etapu staging)/nexus.env}"
        KONTO="${STAGING_ACCOUNT:-$(stat -c %U -- "${plik_zmiennych%%:*}" 2>/dev/null \
            || echo "$USLUGA_UZYTKOWNIK")}"
        ;;
esac

if [ "$(id -un)" != "$KONTO" ]; then
    # sudo czyści środowisko, więc parametry przekazujemy wprost (puste = wartość domyślna).
    exec sudo -u "$KONTO" env \
        "NEXUS_USLUGA_UZYTKOWNIK=$USLUGA_UZYTKOWNIK" \
        "NEXUS_STAGING_ACCOUNT=$STAGING_ACCOUNT" \
        "NEXUS_PRODUCTION_VERSION=$PRODUCTION_VERSION" \
        "NEXUS_PRODUCTION_CONFIGURATION=$PRODUCTION_CONFIGURATION" \
        "NEXUS_PRODUCTION_HOME=$PRODUCTION_HOME" \
        "NEXUS_STAGING_VERSION=$STAGING_VERSION" \
        "NEXUS_STAGING_CONFIGURATION=$STAGING_CONFIGURATION" \
        "NEXUS_STAGING_HOME=$STAGING_HOME" \
        "NEXUS_SEKRET_SYNC_SKRYPT=${NEXUS_SEKRET_SYNC_SKRYPT:-}" \
        "$PROJEKT/deploy/nexus-cli.sh" "$@"
fi

if [ "${1:-}" = "--przedsionek" ]; then
    shift
    ETAP=przedsionek
    WERSJA="${STAGING_VERSION:-$(nexus_wersja_etapu staging)}"
    SEKRETY="$(nexus_sekrety_etapu staging)"
    KONFIGURACJA="${STAGING_CONFIGURATION:-$SEKRETY/nexus.env:$(nexus_env_etapu staging)}"
    DOM="${STAGING_HOME:-$(nexus_dane_etapu staging)}"
else
    ETAP=produkcja
    WERSJA="${PRODUCTION_VERSION:-$(nexus_wersja_etapu production)}"
    SEKRETY="$(nexus_sekrety_etapu production)"
    KONFIGURACJA="${PRODUCTION_CONFIGURATION:-$SEKRETY/nexus.env:$(nexus_env_etapu production)}"
    DOM="${PRODUCTION_HOME:-$(nexus_dane_etapu production)}"
fi

# Ścieżki względne w argumentach (materialy-portalu --katalog dokumentacja/...) liczą się od korzenia
# repozytorium, tak jak dotąd; kod stąd nie pochodzi (-P niżej).
cd "$PROJEKT"
# Dowiązanie rozwijamy raz, więc przestawienie wersji w trakcie polecenia nie zmiesza dwóch
# wydań. Bez wersji polecenie się nie uruchamia — nie ma zapasowego drzewa roboczego.
if ! KATALOG_WERSJI="$(readlink -e "$WERSJA")" || [ ! -f "$KATALOG_WERSJI/backend/nexus/cli.py" ]; then
    echo "Etap $ETAP nie ma wersji: $WERSJA nie prowadzi do wydania z backend/nexus." >&2
    exit 1
fi
PYTHON="$KATALOG_WERSJI/.venv/bin/python"
if [ ! -x "$PYTHON" ]; then
    echo "Wersja $KATALOG_WERSJI nie ma własnego środowiska Pythona (.venv)." >&2
    exit 1
fi

IFS=: read -ra PLIKI_KONFIGURACJI <<<"$KONFIGURACJA"
set -a
for plik in "${PLIKI_KONFIGURACJI[@]}"; do
    # shellcheck source=/dev/null
    . "$plik"
done
set +a
# Po konfiguracji, żeby jej wpisy nie podmieniły katalogu domowego ani źródła kodu. Katalog
# plików tymczasowych Claude Code bierze się z pam_env konta usług (<dom konta>/tmp, czyli dane
# produkcji) — w przedsionku CLI pisałby tam; stąd katalog tymczasowy etapu.
export HOME="$DOM" CLAUDE_CODE_TMPDIR="$DOM/tmp" PYTHONPATH="$KATALOG_WERSJI/backend"
# -P: bieżący katalog nie trafia na sys.path, więc pakiet nexus pochodzi wyłącznie z wersji.
exec "$PYTHON" -P -m nexus.cli "$@"
