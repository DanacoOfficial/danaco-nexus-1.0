#!/usr/bin/env bash
# Polecenia administracyjne Danaco Nexus z uprawnieniami usługi i konfiguracją etapu, np.:
#   deploy/nexus-cli.sh doctor [--online]
#   deploy/nexus-cli.sh set-password
#   deploy/nexus-cli.sh --przedsionek materialy-portalu --katalog docs/portal/tresci-startowe
#   deploy/nexus-cli.sh [--przedsionek] sync-sekret zaloz|rotuj   (przez deploy/nexus-one/sekret-sync.sh)
#
# Kod i środowisko Pythona pochodzą z wersji, na której stoi etap (bez --przedsionek:
# produkcja), a nie z drzewa roboczego: polecenia wołają create_schema, więc kod spoza bramki
# zmieniłby schemat bazy. Interpreter to .venv wersji (każda wersja z bramki ma własne).
#
# Parametry instalacji; nieustawione dają układ serwera ns341156 (/danaco-projects/danaco-nexus-1.0/nexus/<etap>):
#   NEXUS_USLUGA_UZYTKOWNIK     konto usług [danaco-nexus]
#   NEXUS_PRZEDSIONEK_KONTO     konto przedsionka [właściciel katalogu jego plików zmiennych]
#   NEXUS_<ETAP>_WERSJA        dowiązanie do wersji etapu [produkcja/biezaca, przedsionek/wersja]
#   NEXUS_<ETAP>_KONFIGURACJA   pliki zmiennych po dwukropku
#                               [<etap>/konfiguracja/nexus.env:<etap>/konfiguracja/<etap>.env]
#   NEXUS_<ETAP>_DOM            katalog domowy [<etap>/dane]
# <ETAP> to PRODUKCJA albo PRZEDSIONEK.
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APLIKACJA=/danaco-projects/danaco-nexus-1.0/nexus
# sync-sekret zaloz|rotuj zapisuje też kopię dla serwera Sync w /etc (konto usługi tam nie pisze),
# więc idzie przez skrypt roota, który sam woła to polecenie (NEXUS_SEKRET_SYNC_SKRYPT) i dopisuje kopię.
if [ -z "${NEXUS_SEKRET_SYNC_SKRYPT:-}" ]; then
    ARGUMENTY=("$@")
    ETAP_SYNC=()
    if [ "${1:-}" = "--przedsionek" ]; then
        ETAP_SYNC=(--przedsionek)
        ARGUMENTY=("${@:2}")
    fi
    if [ "${#ARGUMENTY[@]}" -eq 2 ] && [ "${ARGUMENTY[0]}" = sync-sekret ] && [[ "${ARGUMENTY[1]}" =~ ^(zaloz|rotuj)$ ]]; then
        exec "$PROJEKT/deploy/nexus-one/sekret-sync.sh" ${ETAP_SYNC[@]+"${ETAP_SYNC[@]}"} "${ARGUMENTY[1]}"
    fi
fi
USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
# Przedsionek może działać na własnym koncie systemowym (Z30) — wtedy tylko ono czyta jego pliki
# zmiennych, a mapa pg_ident wpuszcza je do jego bazy. Domyślnie konto etapu to właściciel katalogu
# konfiguracji przedsionka, więc polecenie działa tak samo przed przełączeniem i po nim.
KONTO="$USLUGA_UZYTKOWNIK"
case "${1:-}" in
    --przedsionek)
        plik_zmiennych="${NEXUS_PRZEDSIONEK_KONFIGURACJA:-$APLIKACJA/przedsionek/konfiguracja/nexus.env}"
        KONTO="${NEXUS_PRZEDSIONEK_KONTO:-$(stat -c %U -- "$(dirname -- "${plik_zmiennych%%:*}")" 2>/dev/null \
            || echo "$USLUGA_UZYTKOWNIK")}"
        ;;
esac

if [ "$(id -un)" != "$KONTO" ]; then
    # sudo czyści środowisko, więc parametry przekazujemy wprost (puste = wartość domyślna).
    exec sudo -u "$KONTO" env \
        "NEXUS_USLUGA_UZYTKOWNIK=$USLUGA_UZYTKOWNIK" \
        "NEXUS_PRZEDSIONEK_KONTO=${NEXUS_PRZEDSIONEK_KONTO:-}" \
        "NEXUS_PRODUKCJA_WERSJA=${NEXUS_PRODUKCJA_WERSJA:-}" \
        "NEXUS_PRODUKCJA_KONFIGURACJA=${NEXUS_PRODUKCJA_KONFIGURACJA:-}" \
        "NEXUS_PRODUKCJA_DOM=${NEXUS_PRODUKCJA_DOM:-}" \
        "NEXUS_PRZEDSIONEK_WERSJA=${NEXUS_PRZEDSIONEK_WERSJA:-}" \
        "NEXUS_PRZEDSIONEK_KONFIGURACJA=${NEXUS_PRZEDSIONEK_KONFIGURACJA:-}" \
        "NEXUS_PRZEDSIONEK_DOM=${NEXUS_PRZEDSIONEK_DOM:-}" \
        "NEXUS_SEKRET_SYNC_SKRYPT=${NEXUS_SEKRET_SYNC_SKRYPT:-}" \
        "$PROJEKT/deploy/nexus-cli.sh" "$@"
fi

if [ "${1:-}" = "--przedsionek" ]; then
    shift
    ETAP=przedsionek
    WERSJA="${NEXUS_PRZEDSIONEK_WERSJA:-$APLIKACJA/przedsionek/wersja}"
    KONFIGURACJA="${NEXUS_PRZEDSIONEK_KONFIGURACJA:-$APLIKACJA/przedsionek/konfiguracja/nexus.env:$APLIKACJA/przedsionek/konfiguracja/przedsionek.env}"
    DOM="${NEXUS_PRZEDSIONEK_DOM:-$APLIKACJA/przedsionek/dane}"
else
    ETAP=produkcja
    WERSJA="${NEXUS_PRODUKCJA_WERSJA:-$APLIKACJA/produkcja/biezaca}"
    KONFIGURACJA="${NEXUS_PRODUKCJA_KONFIGURACJA:-$APLIKACJA/produkcja/konfiguracja/nexus.env:$APLIKACJA/produkcja/konfiguracja/produkcja.env}"
    DOM="${NEXUS_PRODUKCJA_DOM:-$APLIKACJA/produkcja/dane}"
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
