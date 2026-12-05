# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/environment/test_environment_values.py
# Responsibility:   Implements test_environment_values.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Test: kod nie zawiera wartości zależnych od środowiska (reguły w check_environment_values.py)."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import check_environment_values as check  # noqa: E402


class EnvironmentValuesTest(unittest.TestCase):
    def test_brak_sciezek_serwera_w_kodzie(self) -> None:
        zero, _counts = check.scan()
        self.assertEqual(zero, [])

    def test_wartosci_srodowiska_nie_przybywaja(self) -> None:
        self.assertEqual(check.violations(), [])

    def test_wykrywa_sciezke_serwera_i_adres_z_portem(self) -> None:
        root, home = "/" + "danaco-nexus", "/" + "home/danaco"
        self.assertTrue(check.LEVEL_ZERO.search(f'ROOT = "{root}/danaco-programs"'))
        self.assertTrue(check.LEVEL_ZERO.search(f"katalog {home}/praca"))
        self.assertFalse(check.LEVEL_ZERO.search('url = "https://danaco-nexus.pl/x"'))
        self.assertTrue(check.LEVEL_RATCHET["port"].search("http://127.0.0.1:8930/"))
        self.assertTrue(check.LEVEL_RATCHET["database"].search("postgresql+asyncpg://u@h/db"))
        self.assertTrue(check.LEVEL_RATCHET["domain"].search("https://app.danaco-nexus.pl"))

    def test_wiersze_zapadki_maja_uzasadnienie(self) -> None:
        for key, (_count, reason) in check.read_baseline().items():
            self.assertTrue(reason.strip(), key)


if __name__ == "__main__":
    unittest.main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
