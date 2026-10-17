#!/usr/bin/env bash
# Polecenia administracyjne Danaco Nexus z uprawnieniami usługi i konfiguracją etapu, np.:
#   deploy/nexus-cli.sh doctor [--online]
#   deploy/nexus-cli.sh home-klucz pokaz
#   deploy/nexus-cli.sh --przedsionek materialy-portalu --katalog dokumentacja/portal/tresci-startowe
#
# Kod i środowisko Pythona pochodzą z wersji, na której stoi etap (bez --przedsionek:
# produkcja), a nie z drzewa roboczego: `schemat --migruj` zmienia schemat bazy, więc kod spoza
# kontroli mógłby go zmienić po swojemu. Interpreter to .venv wersji (każda wersja z kontroli ma własne).
#
# Parametry instalacji; nieustawione dają układ serwera ns341156 (deploy/uklad.sh: environments/<etap>/nexus,
# pliki *.env w sekretach projektu; przed przejściem serwera — poprzedni układ nexus/<etap>):
#   NEXUS_USLUGA_UZYTKOWNIK     konto usług [danaco-nexus]
#   NEXUS_PRZEDSIONEK_KONTO     konto przedsionka [właściciel katalogu jego plików zmiennych]
#   NEXUS_<ETAP>_WERSJA        dowiązanie do wersji etapu [<etap>/app]
#   NEXUS_<ETAP>_KONFIGURACJA   pliki zmiennych po dwukropku
#                               [<sekrety etapu>/nexus.env:<sekrety etapu>/<produkcja|przedsionek>.env]
#   NEXUS_<ETAP>_DOM            katalog domowy [<etap>/data]
# <ETAP> to PRODUKCJA albo PRZEDSIONEK.
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=deploy/uklad.sh
. "$PROJEKT/deploy/uklad.sh"
USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus-agent}"
# Przedsionek może działać na własnym koncie systemowym — wtedy tylko ono czyta jego pliki
# zmiennych, a mapa pg_ident wpuszcza je do jego bazy. Domyślnie konto etapu to właściciel pliku
# zmiennych przedsionka, więc polecenie działa tak samo przed przełączeniem i po nim.
KONTO="$USLUGA_UZYTKOWNIK"
case "${1:-}" in
    --przedsionek)
        plik_zmiennych="${NEXUS_PRZEDSIONEK_KONFIGURACJA:-$(nexus_sekrety_etapu przedsionek)/nexus.env}"
        KONTO="${NEXUS_PRZEDSIONEK_KONTO:-$(stat -c %U -- "${plik_zmiennych%%:*}" 2>/dev/null \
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
    WERSJA="${NEXUS_PRZEDSIONEK_WERSJA:-$(nexus_wersja_etapu przedsionek)}"
    SEKRETY="$(nexus_sekrety_etapu przedsionek)"
    KONFIGURACJA="${NEXUS_PRZEDSIONEK_KONFIGURACJA:-$SEKRETY/nexus.env:$(nexus_env_etapu przedsionek)}"
    DOM="${NEXUS_PRZEDSIONEK_DOM:-$(nexus_dane_etapu przedsionek)}"
else
    ETAP=produkcja
    WERSJA="${NEXUS_PRODUKCJA_WERSJA:-$(nexus_wersja_etapu produkcja)}"
    SEKRETY="$(nexus_sekrety_etapu produkcja)"
    KONFIGURACJA="${NEXUS_PRODUKCJA_KONFIGURACJA:-$SEKRETY/nexus.env:$(nexus_env_etapu produkcja)}"
    DOM="${NEXUS_PRODUKCJA_DOM:-$(nexus_dane_etapu produkcja)}"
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
