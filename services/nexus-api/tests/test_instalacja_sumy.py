# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""deploy/instalacja.sh: binarium Qdranta pobrane z sieci przechodzi kontrolę SHA-256 przed rozpakowaniem.

Valkey i Nextcloud były sprawdzane, Qdrant nie (audyt 03.10.2026). FrankenPHP zostaje bez sumy
z decyzji właściciela (04.10.2026): wydawca podmienia plik wydania pod tym samym znacznikiem.
"""

from __future__ import annotations

import re
from pathlib import Path

INSTALACJA = Path(__file__).resolve().parents[2] / "deploy" / "instalacja.sh"


def _krok(tresc: str, nazwa: str) -> str:
    poczatek = tresc.index(f'krok "{nazwa}')
    koniec = tresc.find('\nkrok "', poczatek + 1)
    return tresc[poczatek : koniec if koniec != -1 else len(tresc)]


def test_archiwum_qdranta_ma_przypieta_sume() -> None:
    tresc = INSTALACJA.read_text(encoding="utf-8")
    assert re.search(r"^QDRANT_SHA256=[0-9a-f]{64}$", tresc, flags=re.MULTILINE)
    fragment = _krok(tresc, "Qdrant")
    assert "curl " in fragment
    assert "$QDRANT_SHA256" in fragment and "sha256sum -c" in fragment
    assert fragment.index("sha256sum -c") < fragment.index("tar -x")
