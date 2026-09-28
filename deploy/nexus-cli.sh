#!/usr/bin/env bash
# Polecenia administracyjne Danaco Nexus z uprawnieniami usługi i konfiguracją etapu, np.:
#   deploy/nexus-cli.sh doctor [--online]
#   deploy/nexus-cli.sh set-password
#   deploy/nexus-cli.sh --przedsionek materialy-portalu --katalog docs/portal/tresci-startowe
#
# Kod i środowisko Pythona pochodzą z wersji, na której stoi etap (bez --przedsionek:
# produkcja), a nie z drzewa roboczego: polecenia wołają create_schema, więc kod spoza bramki
# zmieniłby schemat bazy. Wersja bez własnego .venv (dotychczasowe wydania) dostaje
# interpreter z .venv repozytorium, ale kod i tak bierze się z wersji (PYTHONPATH).
#
# Parametry instalacji; nieustawione dają układ obecnego serwera (ścieżki w repozytorium):
#   NEXUS_USLUGA_UZYTKOWNIK     konto usług
#   NEXUS_<ETAP>_WERSJA         dowiązanie do wersji etapu (wydania/produkcja, wydania/przedsionek)
#   NEXUS_<ETAP>_KONFIGURACJA   pliki zmiennych po dwukropku (.env:deploy/wydania/<etap>.env)
#   NEXUS_<ETAP>_DOM            katalog domowy (dane, wydania/dane-przedsionek)
# <ETAP> to PRODUKCJA albo PRZEDSIONEK, np. na nowym serwerze
# NEXUS_PRODUKCJA_WERSJA=/danaco/nexus/aplikacja/produkcja/biezaca.
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-serwis}"

if [ "$(id -un)" != "$USLUGA_UZYTKOWNIK" ]; then
    # sudo czyści środowisko, więc parametry przekazujemy wprost (puste = wartość domyślna).
    exec sudo -u "$USLUGA_UZYTKOWNIK" env \
        "NEXUS_USLUGA_UZYTKOWNIK=$USLUGA_UZYTKOWNIK" \
        "NEXUS_PRODUKCJA_WERSJA=${NEXUS_PRODUKCJA_WERSJA:-}" \
        "NEXUS_PRODUKCJA_KONFIGURACJA=${NEXUS_PRODUKCJA_KONFIGURACJA:-}" \
        "NEXUS_PRODUKCJA_DOM=${NEXUS_PRODUKCJA_DOM:-}" \
        "NEXUS_PRZEDSIONEK_WERSJA=${NEXUS_PRZEDSIONEK_WERSJA:-}" \
        "NEXUS_PRZEDSIONEK_KONFIGURACJA=${NEXUS_PRZEDSIONEK_KONFIGURACJA:-}" \
        "NEXUS_PRZEDSIONEK_DOM=${NEXUS_PRZEDSIONEK_DOM:-}" \
        "$PROJEKT/deploy/nexus-cli.sh" "$@"
fi

if [ "${1:-}" = "--przedsionek" ]; then
    shift
    ETAP=przedsionek
    WERSJA="${NEXUS_PRZEDSIONEK_WERSJA:-$PROJEKT/wydania/przedsionek}"
    KONFIGURACJA="${NEXUS_PRZEDSIONEK_KONFIGURACJA:-$PROJEKT/.env:$PROJEKT/deploy/wydania/przedsionek.env}"
    DOM="${NEXUS_PRZEDSIONEK_DOM:-$PROJEKT/wydania/dane-przedsionek}"
else
    ETAP=produkcja
    WERSJA="${NEXUS_PRODUKCJA_WERSJA:-$PROJEKT/wydania/produkcja}"
    KONFIGURACJA="${NEXUS_PRODUKCJA_KONFIGURACJA:-$PROJEKT/.env:$PROJEKT/deploy/wydania/produkcja.env}"
    DOM="${NEXUS_PRODUKCJA_DOM:-$PROJEKT/dane}"
fi

# Ścieżki względne w argumentach (materialy-portalu --katalog docs/...) liczą się od korzenia
# repozytorium, tak jak dotąd; kod stąd nie pochodzi (-P niżej).
cd "$PROJEKT"
# Dowiązanie rozwijamy raz, więc przestawienie wersji w trakcie polecenia nie zmiesza dwóch
# wydań. Bez wersji polecenie się nie uruchamia — nie ma zapasowego drzewa roboczego.
if ! KATALOG_WERSJI="$(readlink -e "$WERSJA")" || [ ! -f "$KATALOG_WERSJI/backend/nexus/cli.py" ]; then
    echo "Etap $ETAP nie ma wersji: $WERSJA nie prowadzi do wydania z backend/nexus." >&2
    exit 1
fi
PYTHON="$KATALOG_WERSJI/.venv/bin/python"
[ -x "$PYTHON" ] || PYTHON="$PROJEKT/.venv/bin/python"

IFS=: read -ra PLIKI_KONFIGURACJI <<<"$KONFIGURACJA"
set -a
for plik in "${PLIKI_KONFIGURACJI[@]}"; do
    # shellcheck source=/dev/null
    . "$plik"
done
set +a
# Po konfiguracji, żeby jej wpisy nie podmieniły katalogu domowego ani źródła kodu.
export HOME="$DOM" PYTHONPATH="$KATALOG_WERSJI/backend"
# -P: bieżący katalog nie trafia na sys.path, więc pakiet nexus pochodzi wyłącznie z wersji.
exec "$PYTHON" -P -m nexus.cli "$@"
