#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-home/nexus-home-cli.sh
# Responsibility:   Implements nexus-home-cli.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Polecenie nexus-home-cli wersji z konfiguracją etapu, na koncie usług etapu.
#
#   tools/nexus-home/nexus-home-cli.sh production|staging [--aplikacja KATALOG] [--wersja ZNACZNIK|KATALOG] POLECENIE…
#
# Przykłady (przez sudo; konto usług to właściciel pliku nexus-home.env etapu):
#   tools/nexus-home/nexus-home-cli.sh production schemat --stan
#   tools/nexus-home/nexus-home-cli.sh production oidc-klucze przenies --z /…/production/nexus/config/oidc-klucze
#   tools/nexus-home/nexus-home-cli.sh production klucz-aplikacji nexus
#
# Dawne nazwy etapów produkcja i przedsionek działają dalej.
#
# Wersja: domyślnie ta, na której stoi etap (environments/<etap>/nexus-home/current). Zmienne etapu
# z nexus-home.env i secrets.env (sekrety projektu: <sekrety>/nexus-home/<etap>) wczytuje proces na koncie
# usług — konto uruchamiające ich nie czyta. Poprzedni układ (<aplikacja>/<etap>/konfiguracja,
# biezaca/wersja) obowiązuje, dopóki projekt nie ma releases/nexus-home albo gdy podano --aplikacja.
# Kod wyjścia to kod nexus-home-cli.

set -euo pipefail

pomoc() { sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; }

ETAP="${1:-}"
# ETAP keeps the value that the release hooks and the directories of the former layout know (produkcja|przedsionek).
case "$ETAP" in
  production) ETAP=produkcja ;;
  staging) ETAP=przedsionek ;;
esac
case "$ETAP" in
  produkcja | przedsionek) shift ;;
  -h | --help)
    pomoc
    exit 0
    ;;
  *)
    echo "Podaj etap: production albo staging (dawne nazwy: produkcja albo przedsionek; pomoc: $0 --help)." >&2
    exit 2
    ;;
esac

PROJEKT_DIR="${DANACO_NEXUS_1_HOME_PROJECT_DIR:-${DANACO_NEXUS_1_PROJECT_DIR:?ustaw DANACO_NEXUS_1_PROJECT_DIR}}"
KORZEN_SEKRETOW="${DANACO_NEXUS_1_HOME_ROOT_SECRETS:-${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}}"
APLIKACJA="${DANACO_NEXUS_1_HOME_APP:-}"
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

if [ -z "$APLIKACJA" ] && [ -d "$PROJEKT_DIR/releases/nexus-home" ]; then
  if [ "$ETAP" = produkcja ]; then SRODOWISKO=production; else SRODOWISKO=staging; fi
  KONFIGURACJA="$KORZEN_SEKRETOW/nexus-home/$SRODOWISKO"
  DOWIAZANIE="$PROJEKT_DIR/environments/$SRODOWISKO/nexus-home/current"
  MAGAZYN="$PROJEKT_DIR/releases/nexus-home"
else
  APLIKACJA="${APLIKACJA:-$PROJEKT_DIR/nexus-home}"
  KONFIGURACJA="$APLIKACJA/$ETAP/konfiguracja"
  if [ "$ETAP" = produkcja ]; then DOWIAZANIE="$APLIKACJA/produkcja/biezaca"; else DOWIAZANIE="$APLIKACJA/przedsionek/wersja"; fi
  MAGAZYN="$APLIKACJA/wersje"
fi
if [ -z "$WERSJA" ]; then
  WERSJA="$DOWIAZANIE"
elif [ "${WERSJA#/}" = "$WERSJA" ]; then
  WERSJA="$MAGAZYN/$WERSJA"
fi
WERSJA="$(readlink -f "$WERSJA" || true)"
CLI="$WERSJA/.venv/bin/nexus-home-cli"
if [ -z "$WERSJA" ] || [ ! -x "$CLI" ]; then
  echo "Nie ma polecenia nexus-home-cli w wersji ${WERSJA:-(etap nie wskazuje wersji)}." >&2
  exit 1
fi
if [ ! -f "$KONFIGURACJA/nexus-home.env" ]; then
  echo "Nie ma pliku $KONFIGURACJA/nexus-home.env — najpierw deploy/install-stage.sh $ETAP." >&2
  exit 1
fi

KONTO="$(stat -c %U "$KONFIGURACJA/nexus-home.env")"
URUCHOM=()
if [ "$(id -u)" -eq 0 ] && [ "$KONTO" != root ]; then
  URUCHOM=(runuser -u "$KONTO" --)
elif [ "$(id -un)" != "$KONTO" ]; then
  echo "Konfiguracja etapu należy do konta $KONTO — uruchom przez sudo." >&2
  exit 1
fi

cd /
# Plik sekretów etapu: nowa nazwa secrets.env, stara sekrety.env jako zapas (zgodność wstecz).
SEKRETY="$KONFIGURACJA/secrets.env"
[ -f "$SEKRETY" ] || SEKRETY="$KONFIGURACJA/sekrety.env"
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
' nexus-home-cli "$KONFIGURACJA/nexus-home.env" "$SEKRETY" "$CLI" "$@"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
