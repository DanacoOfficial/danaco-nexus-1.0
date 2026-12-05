#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/agent-config/generate.sh
# Responsibility:   Implements generate.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Konfiguracja CLI agenta Nexusa: generator wtyczki claude-code-konfiguracja → nakładki Nexusa →
# walidator ustawień (z `claude doctor` wskazanej binarki) → lista kontrolna na poleceniu runnera.
#
#   tools/nexus/agent-config/generate.sh                 # pliki + walidacja + lista kontrolna
#   WTYCZKA_KONFIGURACJI=<katalog wtyczki> CLAUDE_BIN=<binarka> WERSJA_CLI=2.1.283 tools/nexus/agent-config/generate.sh
#
# Wynik (w repozytorium): database/ (surowe wyjście generatora), nexus-{czat,kod}.settings.json
# i nexus-{czat,kod}.variables.txt (czyta je runner), check/ (raporty listy kontrolnej).
set -euo pipefail
TU="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$TU/../../../services/nexus-api" && pwd)"
WTYCZKA="${WTYCZKA_KONFIGURACJI:?ustaw WTYCZKA_KONFIGURACJI (katalog wtyczki konfiguracji Code CLI)}"
WERSJA="${WERSJA_CLI:-2.1.283}"
CLI="${CLAUDE_BIN:-}"
[ -d "$WTYCZKA/scripts" ] || { echo "Brak wtyczki claude-code-konfiguracja: $WTYCZKA (WTYCZKA_KONFIGURACJI)" >&2; exit 2; }
for profil in czat kod; do
    python3 "$WTYCZKA/scripts/generuj_ustawienia.py" --profil "$profil" --nazwa nexus --serwer-mcp nexus \
        --modele claude-opus-5-5,claude-sonnet-5 --max-effort xhigh --ttl 1h --jezyk polski \
        --retencja-dni 30 --wersja "$WERSJA" ${CLI:+--cli "$CLI"} --wyjscie "$TU/baza"
done
python3 "$TU/naloz.py" czat kod
for profil in czat kod; do
    python3 "$WTYCZKA/scripts/waliduj_ustawienia.py" "$TU/nexus-$profil.settings.json" --rodzaj flaga \
        --wersja "$WERSJA" ${CLI:+--cli "$CLI"}
done
PYTHON="$REPO/.venv/bin/python"
[ -x "$PYTHON" ] || PYTHON=python3
"$PYTHON" "$TU/kontrola.py" --wtyczka "$WTYCZKA"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
