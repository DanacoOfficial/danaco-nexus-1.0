# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/host_paths.py
# Responsibility:   Implements host_paths.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ścieżki zasobów hosta (programy, usługi, pamięć podręczna, sekrety) ze zmiennych środowiska.

Moduł korzysta tylko z biblioteki standardowej. Brak zmiennej oznacza, że zasób nie jest skonfigurowany:
``host_dir`` zwraca wtedy katalog, który nie istnieje, więc funkcja zależna od zasobu jest wyłączona,
a komunikat o braku wskazuje nazwę zmiennej. Zmienne opisuje ``.env.example`` składnika.
"""

from __future__ import annotations

import os
from pathlib import Path

#: Korzeń nieistniejących katalogów zastępczych dla niewskazanych zmiennych.
NOT_CONFIGURED_ROOT = Path("/nonexistent")


def host_dir(variable: str) -> Path:
    """Katalog ze zmiennej środowiska ``variable`` albo nieistniejący katalog zastępczy."""
    value = os.environ.get(variable, "").strip()
    if value:
        return Path(value)
    return NOT_CONFIGURED_ROOT / f"{variable}-not-set"


def host_dir_is_set(variable: str) -> bool:
    """Czy zmienna środowiska ``variable`` wskazuje katalog."""
    return bool(os.environ.get(variable, "").strip())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
