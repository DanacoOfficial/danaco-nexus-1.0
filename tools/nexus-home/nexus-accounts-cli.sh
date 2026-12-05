#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-home/nexus-accounts-cli.sh
# Responsibility:   Implements nexus-accounts-cli.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Polecenie nexus-accounts-cli wersji etapu programu kont z konfiguracją etapu (P1 krok 5).
#
# Użycie: tools/nexus-home/nexus-accounts-cli.sh production|staging [--wersja ZNACZNIK|KATALOG] POLECENIE [ARGUMENTY]
#   POLECENIE: schemat --stan|--migruj|--sql, przenies-dane, konto pokaz|blokuj|odblokuj|mfa-wylacz <adres>
# Konfiguracja etapu: <korzeń sekretów>/nexus-accounts/<etap>/nexus-accounts.env oraz secrets.env (prawa 600);
# korzeń sekretów: DANACO_NEXUS_1_HOME_ROOT_SECRETS (domyślnie $DANACO_NEXUS_1_SECRETS_DIR).
# Wersja: environments/<etap>/nexus-accounts/current albo releases/nexus-accounts/<ZNACZNIK> (albo katalog).
# Polecenie działa jako konto pliku konfiguracji (danaco-nexus-auth); root przechodzi na nie przez runuser.
# Kody wyjścia: 2 błąd użycia, 1 brak wersji albo konfiguracji, inaczej kod nexus-accounts-cli.
set -euo pipefail

pomoc() { sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; }

case "${1:-}" in
  production | staging) SRODOWISKO="$1" && shift ;;
  -h | --help)
    pomoc
    exit 0
    ;;
  *)
    echo "Podaj etap: production albo staging (pomoc: $0 --help)." >&2
    exit 2
    ;;
esac

PROJEKT_DIR="${DANACO_NEXUS_1_HOME_PROJECT_DIR:-${DANACO_NEXUS_1_PROJECT_DIR:?ustaw DANACO_NEXUS_1_PROJECT_DIR}}"
KORZEN="${DANACO_NEXUS_1_HOME_ROOT_SECRETS:-${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}}"
WERSJA=""
if [ "${1:-}" = --wersja ]; then
  WERSJA="${2:?--wersja wymaga znacznika albo katalogu}"
  shift 2
fi
[ $# -gt 0 ] || {
  echo "Podaj polecenie nexus-accounts-cli (np. schemat --stan)." >&2
  exit 2
}

KONFIGURACJA="$KORZEN/nexus-accounts/$SRODOWISKO"
if [ -z "$WERSJA" ]; then
  WERSJA="$PROJEKT_DIR/environments/$SRODOWISKO/nexus-accounts/current"
elif [ "${WERSJA#/}" = "$WERSJA" ]; then
  WERSJA="$PROJEKT_DIR/releases/nexus-accounts/$WERSJA"
fi
WERSJA="$(readlink -f "$WERSJA" || true)"
CLI="$WERSJA/.venv/bin/nexus-accounts-cli"
if [ -z "$WERSJA" ] || [ ! -x "$CLI" ]; then
  echo "Nie ma polecenia nexus-accounts-cli w wersji ${WERSJA:-(etap nie wskazuje wersji)}." >&2
  exit 1
fi
if [ ! -f "$KONFIGURACJA/nexus-accounts.env" ]; then
  echo "Nie ma pliku $KONFIGURACJA/nexus-accounts.env — etap programu kont nie jest zainstalowany." >&2
  exit 1
fi

KONTO="$(stat -c %U "$KONFIGURACJA/nexus-accounts.env")"
URUCHOM=()
if [ "$(id -u)" -eq 0 ] && [ "$KONTO" != root ]; then
  URUCHOM=(runuser -u "$KONTO" --)
elif [ "$(id -un)" != "$KONTO" ]; then
  echo "Konfiguracja etapu należy do konta $KONTO — uruchom przez sudo." >&2
  exit 1
fi

cd /
# Zmienne rozwija powłoka potomna (argumenty $1 i $2), nie ta.
# shellcheck disable=SC2016
exec "${URUCHOM[@]}" bash -c '
  set -euo pipefail
  set -a
  . "$1"
  if [ -f "$2" ]; then . "$2"; fi
  set +a
  shift 2
  exec "$@"
' nexus-accounts-cli "$KONFIGURACJA/nexus-accounts.env" "$KONFIGURACJA/secrets.env" "$CLI" "$@"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
