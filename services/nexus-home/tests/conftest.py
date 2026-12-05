# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Wspólne ustawienia testów Nexus Home."""

from __future__ import annotations

import os

# Wiadomości „plan wznowiony” i „nowe logowanie” wychodzą domyślnie. Testy, które nie dotyczą tych
# wiadomości, liczą wiadomości w kolejce i nie zapisują odcisków urządzeń, więc zaczynają od wyłączonego
# przełącznika; test poczty włącza go jawnie (``poczta_wiadomosci_dodatkowe=True``).
os.environ.setdefault("NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE", "false")
