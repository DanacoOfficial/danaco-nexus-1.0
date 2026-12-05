#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Testy end-to-end platformy na żywym etapie (testy-e2e/e2e_platformy.py): jedno konto testowe
# Nexus Home loguje się do Nexusa (przeglądarka), do Nexus One (API tokenów, Sync) i do Nexus Mail
# (scenariusz nexus-mail na stagingu); scenariusze platformy według testy-e2e/scenariusze_platformy.py.
#
#   deploy/server-release/e2e.sh staging|production [--tylko scenariusze] [--oczekujace]   (dawne nazwy też działają)
#
# Pliki konta testowego czyta tylko root, więc konto bez roota uruchamia testy przez sudo -n.
# Hasła nie trafiają na wyjście. Kod 0 — zielone, 1 — błąd testu, 2 — złe użycie lub brak danych konta.
# promote.sh uruchamia ten skrypt po teście dymnym stagingu (WYDANIA_E2E — inne polecenie).

set -euo pipefail

# shellcheck source=layout.sh
. "$(dirname "${BASH_SOURCE[0]}")/layout.sh"
case "${1:-}" in
  -h | --help)
    sed -n '3,11p' "$0" | sed 's/^# \{0,1\}//'
    exit 0
    ;;
esac
normalize_stage "${1:-}" || {
  echo "Podaj etap: staging albo production." >&2
  exit 2
}
# Skrypt testów platformy przyjmuje nazwę etapu staging|production.
set -- "$ETAP_EN" "${@:2}"

REPOZYTORIUM="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Pod sudo PATH nie ma programów serwera: Node i Python wskazane wprost, jeśli są.
PROGRAMY="${DANACO_PROGRAMY_BIN:-${NEXUS_PROGRAMS_DIR:+$NEXUS_PROGRAMS_DIR/bin}}"
E2E_NODE="${E2E_NODE:-$([ -x "$PROGRAMY/node" ] && echo "$PROGRAMY/node" || echo node)}"
PYTHON="${E2E_PYTHON:-$([ -x "$PROGRAMY/python3" ] && echo "$PROGRAMY/python3" || echo python3)}"
ZMIENNE=(
  "E2E_NODE=$E2E_NODE"
  "PLAYWRIGHT_BROWSERS_PATH=${PLAYWRIGHT_BROWSERS_PATH_E2E:-${NEXUS_PROGRAMS_DIR:+$NEXUS_PROGRAMS_DIR/web/playwright}}"
)
for nazwa in E2E_PLIK_KONTA E2E_PLIK_STAGINGU E2E_PLAYWRIGHT_MODULY E2E_PLIK_KONTA_BEZ_ASYSTENTA \
  E2E_PLIK_SEKRETU_WEBHOOKA E2E_OCZEKUJACE E2E_DOMENA_KONT E2E_MAIL_REDIRECT_URI; do
  if [ -n "${!nazwa:-}" ]; then ZMIENNE+=("$nazwa=${!nazwa}"); fi
done

if [ "$(id -u)" -eq 0 ]; then
  exec env "${ZMIENNE[@]}" "$PYTHON" "$REPOZYTORIUM/testy-e2e/e2e_platformy.py" "$@"
fi
exec sudo -n env "${ZMIENNE[@]}" "$PYTHON" "$REPOZYTORIUM/testy-e2e/e2e_platformy.py" "$@"
