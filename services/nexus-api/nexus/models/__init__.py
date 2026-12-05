# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/models/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele modułów (Cloud, Research, Poczta, Kod…).

Każdy plik ``nexus/models/<moduł>.py`` definiuje modele na ``nexus.db.Base``; import tego
pakietu rejestruje je w ``Base.metadata``. Schemat bazy tworzą i zmieniają wyłącznie migracje
(``nexus/migrations``), więc zmiana modelu idzie w parze z nową rewizją.
"""

from __future__ import annotations

import importlib
import pkgutil


def zaladuj_modele() -> None:
    """Importuje modele wszystkich modułów, żeby ich tabele były w ``Base.metadata``."""
    for info in sorted(pkgutil.iter_modules(__path__), key=lambda pozycja: pozycja.name):
        if not info.name.startswith("_"):
            importlib.import_module(f"{__name__}.{info.name}")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
