# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_documentation_layout.py
# Responsibility:   Implements test_documentation_layout.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dokumentacja operacyjna opisuje układ serwera, a nie dawny układ katalogu projektu.

README i skrypty wdrożenia były pisane dla starego serwera (konto danaco-serwis, systemd użytkownika,
katalog danych dane/app) i po przeprowadzce 28.09.2026 prowadziły administratora w złe miejsca.
Wzorce układu serwera; ``tools/nexus/release-checks/README.md`` dochodzi do listy po poprawce w torze wydań.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest
from product_root import product_root

KORZEN = product_root()
PLIKI = [KORZEN / "README.md", *sorted((KORZEN / "deploy").glob("*.sh"))]
WZORCE = re.compile(
    r"danaco-serwis|systemctl --user|dane/app/|programy/node/bin/claude|Java 17|dane-przedsionek"
    r"|ok\. 540|jeden użytkownik \(administrator\)|siedem kroków"
)


@pytest.mark.parametrize("plik", PLIKI, ids=lambda p: str(p.relative_to(KORZEN)))
def test_bez_opisu_dawnego_ukladu(plik: Path) -> None:
    trafienia = [
        f"{numer}: {wiersz.strip()}"
        for numer, wiersz in enumerate(plik.read_text(encoding="utf-8").splitlines(), 1)
        if WZORCE.search(wiersz)
    ]
    assert not trafienia, "\n".join(trafienia)


def test_dziennik_zmian() -> None:
    sekcje = re.findall(r"^## ", (KORZEN / "CHANGELOG.md").read_text(encoding="utf-8"), re.M)
    assert len(sekcje) >= 2

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
