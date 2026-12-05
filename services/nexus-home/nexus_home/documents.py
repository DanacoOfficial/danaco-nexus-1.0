# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/documents.py
# Responsibility:   Implements documents.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wersje dokumentów platformy obowiązujące w chwili zgody klienta.

Źródłem treści i wersji jest ``deploy/documents/content.json``; generator dokumentów zapisuje z niego
``documents_versions.json`` w pakiecie, bo wydanie instaluje pakiet bez katalogu ``deploy``.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

PLIK_WERSJI = Path(__file__).with_name("documents_versions.json")


@lru_cache
def wersje() -> dict[str, str]:
    """Wersje dokumentów: klucze ``regulamin``, ``prywatnosc`` i ``cookies``."""
    return {str(nazwa): str(wersja) for nazwa, wersja in json.loads(PLIK_WERSJI.read_text("utf-8")).items()}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
