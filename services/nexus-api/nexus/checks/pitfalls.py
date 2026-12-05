# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/pitfalls.py
# Responsibility:   Implements pitfalls.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola pułapów zadań: co obowiązuje na tej instalacji."""

from __future__ import annotations

from nexus.checks import LEKKA, Check, kontrola
from nexus.config import Settings


@kontrola(LEKKA, kolejnosc=127)
def check_pulapy(settings: Settings) -> Check:
    """Pułap kredytów jednego zadania; bez niego zadanie może zużyć cały przydział (decyzja właściciela)."""
    from nexus.payments.pitfalls import odczytaj_pulapy

    pulapy = odczytaj_pulapy(settings.pulap_przebiegu)
    if pulapy:
        pary = ", ".join(f"{klucz}={ile}" for klucz, ile in sorted(pulapy.items()))
        opis = f"pułap zadania: {pary}"
    else:
        opis = "bez pułapu kredytów jednego zadania (DANACO_NEXUS_1_CEILING_RUN)"
    return Check("pułapy zadań", True, opis, ostrzezenie=not pulapy)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
