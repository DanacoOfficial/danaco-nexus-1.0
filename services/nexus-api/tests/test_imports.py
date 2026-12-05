# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_imports.py
# Responsibility:   Implements test_imports.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Moduły, od których startuje usługa, importują się w świeżym interpreterze.

29.09.2026 wydanie rundy 2 nie wstało na przedsionku: ``nexus.api.auth`` → chmura → pakiet narzędzi →
``tools/pages.py`` → pakiet płatności → ``payments/services.py`` → ``nexus.api.auth``, jeszcze w połowie
załadowany. W jednym procesie pytest moduły ładuje wcześniej inna kolejność importów, więc cykl wychodzi
dopiero w nowym procesie — takim jak usługa.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("modul", ["nexus.api.auth", "nexus.payments", "nexus.tools"])
def test_modul_importuje_sie_w_swiezym_procesie(modul: str) -> None:
    wynik = subprocess.run(
        [sys.executable, "-c", f"import {modul}"], cwd=BACKEND, capture_output=True, text=True, timeout=180
    )
    assert wynik.returncode == 0, wynik.stderr[-3000:]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
