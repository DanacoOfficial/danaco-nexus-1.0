#!/usr/bin/env bash
# Polecenie nexus-home-cli wersji z konfiguracją etapu, na koncie usług etapu.
#
#   deploy/nexus-home-cli.sh produkcja|przedsionek [--aplikacja KATALOG] [--wersja ZNACZNIK|KATALOG] POLECENIE…
#
# Przykłady (przez sudo; konto usług to właściciel <etap>/konfiguracja):
#   deploy/nexus-home-cli.sh produkcja schemat
#   deploy/nexus-home-cli.sh produkcja oidc-klucze przenies --z /…/nexus/produkcja/konfiguracja/oidc-klucze
#   deploy/nexus-home-cli.sh produkcja klucz-aplikacji nexus
#
# Wersja: domyślnie ta, na której stoi etap (produkcja/biezaca, przedsionek/wersja). Zmienne etapu
# z <etap>/konfiguracja/nexus-home.env i sekrety.env wczytuje proces na koncie usług — konto
# uruchamiające ich nie czyta. Kod wyjścia to kod nexus-home-cli.

set -euo pipefail

pomoc() { sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; }

ETAP="${1:-}"
case "$ETAP" in
  produkcja | przedsionek) shift ;;
  -h | --help)
    pomoc
    exit 0
    ;;
  *)
    echo "Podaj etap: produkcja albo przedsionek (pomoc: $0 --help)." >&2
    exit 2
    ;;
esac

APLIKACJA="${NEXUS_HOME_APLIKACJA:-/danaco-nexus/danaco-projects/danaco-nexus-1.0/nexus-home}"
WERSJA=""
while [ $# -gt 0 ]; do
  case "$1" in
    --aplikacja)
      APLIKACJA="${2:?--aplikacja wymaga katalogu}"
      shift 2
      ;;
    --wersja)
      WERSJA="${2:?--wersja wymaga znacznika albo katalogu}"
      shift 2
      ;;
    *) break ;;
  esac
done
[ $# -gt 0 ] || {
  echo "Podaj polecenie nexus-home-cli (np. schemat, oidc-klucze pokaz)." >&2
  exit 2
}

KONFIGURACJA="$APLIKACJA/$ETAP/konfiguracja"
if [ -z "$WERSJA" ]; then
  if [ "$ETAP" = produkcja ]; then WERSJA="$APLIKACJA/produkcja/biezaca"; else WERSJA="$APLIKACJA/przedsionek/wersja"; fi
elif [ "${WERSJA#/}" = "$WERSJA" ]; then
  WERSJA="$APLIKACJA/wersje/$WERSJA"
fi
WERSJA="$(readlink -f "$WERSJA" || true)"
CLI="$WERSJA/.venv/bin/nexus-home-cli"
if [ -z "$WERSJA" ] || [ ! -x "$CLI" ]; then
  echo "Nie ma polecenia nexus-home-cli w wersji ${WERSJA:-(etap nie wskazuje wersji)}." >&2
  exit 1
fi
if [ ! -d "$KONFIGURACJA" ]; then
  echo "Nie ma katalogu $KONFIGURACJA — najpierw deploy/zainstaluj-etap.sh $ETAP." >&2
  exit 1
fi

KONTO="$(stat -c %U "$KONFIGURACJA")"
URUCHOM=()
if [ "$(id -u)" -eq 0 ] && [ "$KONTO" != root ]; then
  URUCHOM=(runuser -u "$KONTO" --)
elif [ "$(id -un)" != "$KONTO" ]; then
  echo "Konfiguracja etapu należy do konta $KONTO — uruchom przez sudo." >&2
  exit 1
fi

cd /
# Pliki etapu mają składnię wspólną dla systemd i powłoki (wartości ze znakami specjalnymi
# w apostrofach), więc wczytuje je powłoka konta usług; skrypt w apostrofach rozwija ta powłoka.
# shellcheck disable=SC2016
exec "${URUCHOM[@]}" bash -c '
  set -euo pipefail
  set -a
  . "$1"
  if [ -f "$2" ]; then . "$2"; fi
  set +a
  shift 2
  exec "$@"
' nexus-home-cli "$KONFIGURACJA/nexus-home.env" "$KONFIGURACJA/sekrety.env" "$CLI" "$@"
