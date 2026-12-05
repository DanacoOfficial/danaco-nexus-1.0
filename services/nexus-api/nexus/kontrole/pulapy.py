# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola pułapów zadań: co obowiązuje na tej instalacji."""

from __future__ import annotations

from nexus.config import Settings
from nexus.kontrole import LEKKA, Check, kontrola


@kontrola(LEKKA, kolejnosc=127)
def check_pulapy(settings: Settings) -> Check:
    """Pułap kredytów jednego zadania; bez niego zadanie może zużyć cały przydział (decyzja właściciela)."""
    from nexus.platnosci.pulapy import odczytaj_pulapy

    pulapy = odczytaj_pulapy(settings.pulap_przebiegu)
    if pulapy:
        pary = ", ".join(f"{klucz}={ile}" for klucz, ile in sorted(pulapy.items()))
        opis = f"pułap zadania: {pary}"
    else:
        opis = "bez pułapu kredytów jednego zadania (NEXUS_PULAP_PRZEBIEGU)"
    return Check("pułapy zadań", True, opis, ostrzezenie=not pulapy)
