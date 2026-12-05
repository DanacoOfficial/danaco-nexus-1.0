#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Dopisuje odciski SHA-256 certyfikatów podpisu aplikacji Android do assetlinks.json etapu produkcji.
#
#   deploy/android/dopisz-assetlinks.sh <pakiet> <odcisk> [<odcisk>...]
#
# Przykład (odciski podaje ten, kto je ma — skrypt niczego nie zgaduje):
#   sudo -u danaco-nexus deploy/android/dopisz-assetlinks.sh pl.danaco.nexusone <klucz wydania APK> <Play App Signing>
#
# Odcisk to 64 cyfry szesnastkowe, z dwukropkami albo bez. Źródła odcisków (keytool):
#   klucz wydania APK:  keytool -list -v -keystore nexus-one-release.jks -alias <alias>   (wiersz SHA256)
#   Play App Signing:   Google Play Console, sekcja podpisywania aplikacji: SHA-256 certyfikatu klucza podpisującego
#                       aplikację; klucz przesyłania to osobny odcisk i do pliku nie trafia.
# Plik: NEXUS_ASSETLINKS_PLIK albo assetlinks.json w katalogu konfiguracji produkcji (plik publiczny, bez sekretów).
# Istniejące odciski pakietu zostają, powtórzenia są pomijane; zapis atomowy, prawa 644. Treść pliku sprawdza
# aplikacja (`nexus.api.modules.assetlinks`): błędny plik daje 404 całej listy, więc skrypt waliduje wejście.
set -euo pipefail

KATALOG_SKRYPTU="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/uklad.sh
. "$KATALOG_SKRYPTU/../uklad.sh"

if [ $# -lt 2 ]; then
  echo "Użycie: $0 <pakiet> <odcisk> [<odcisk>...]" >&2
  exit 2
fi
PAKIET="$1"
shift
PLIK="${NEXUS_ASSETLINKS_PLIK:-$(nexus_konfiguracja_etapu produkcja)/assetlinks.json}"

python3 -I - "$PLIK" "$PAKIET" "$@" <<'PY'
import json
import os
import re
import sys
import tempfile
from pathlib import Path

plik, pakiet, *odciski = sys.argv[1:]
if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+", pakiet):
    sys.exit(f"Nieprawidłowa nazwa pakietu: {pakiet}")
nowe = []
for odcisk in odciski:
    cyfry = re.sub(r"[\s:]", "", odcisk).upper()
    if not re.fullmatch(r"[0-9A-F]{64}", cyfry):
        sys.exit("Odcisk SHA-256 to 64 cyfry szesnastkowe, z dwukropkami albo bez.")
    nowe.append(":".join(cyfry[i : i + 2] for i in range(0, 64, 2)))
sciezka = Path(plik)
dane = json.loads(sciezka.read_text(encoding="utf-8")) if sciezka.exists() else {}
if not isinstance(dane, dict):
    sys.exit(f"{plik}: oczekiwano obiektu {{pakiet: [odciski]}}")
obecne = dane.get(pakiet, [])
lista = [obecne] if isinstance(obecne, str) else list(obecne)
for odcisk in nowe:
    if odcisk not in lista:
        lista.append(odcisk)
dane[pakiet] = lista
uchwyt, tymczasowy = tempfile.mkstemp(dir=sciezka.parent, prefix=".assetlinks-")
with os.fdopen(uchwyt, "w", encoding="utf-8") as zapis:
    json.dump(dane, zapis, indent=2, ensure_ascii=False)
    zapis.write("\n")
os.chmod(tymczasowy, 0o644)
os.replace(tymczasowy, sciezka)
print(f"{plik}: {pakiet} — {len(lista)} odcisk(ów)")
PY
