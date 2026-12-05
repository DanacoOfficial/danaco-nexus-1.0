# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele modułów Nexus Home.

Każdy plik ``nexus_home/models/<moduł>.py`` definiuje modele na ``nexus_home.db.Base``;
import pakietu rejestruje je przed ``create_all``. Kolumny dodawane do istniejących tabel
moduł zgłasza w liście ``COLUMNS``, a indeksy tworzone po kolumnach w liście ``INDEXES``.
"""

from __future__ import annotations

import importlib
import pkgutil
from types import ModuleType


def _modules() -> list[ModuleType]:
    return [
        importlib.import_module(f"{__name__}.{info.name}")
        for info in sorted(pkgutil.iter_modules(__path__), key=lambda item: item.name)
        if not info.name.startswith("_")
    ]


def extra_columns() -> list[tuple[str, str, str, str]]:
    """Importuje wszystkie modele modułów i zwraca ich dodatkowe kolumny."""
    columns: list[tuple[str, str, str, str]] = []
    for module in _modules():
        columns.extend(getattr(module, "COLUMNS", []))
    return columns


def extra_indexes() -> list[str]:
    """Zwraca instrukcje ``CREATE INDEX IF NOT EXISTS`` modułów, wykonywane po dopisaniu kolumn."""
    indexes: list[str] = []
    for module in _modules():
        indexes.extend(getattr(module, "INDEXES", []))
    return indexes

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
