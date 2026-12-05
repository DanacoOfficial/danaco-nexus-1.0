# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/isolation_tools.py
# Responsibility:   Implements isolation_tools.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola „izolacja narzędzi”: czy programy narzędzi agenta mogą działać w piaskownicy bwrap.

Izolacja plikowa programów zewnętrznych jest domyślnie włączona (``DANACO_NEXUS_1_TOOLS_ISOLATION``). Gdy
bwrap
nie działa, narzędzie nie uruchamia programu i zgłasza czytelny błąd (``tools.base.ToolContext._ogranicz``) —
nie wyłącza izolacji po cichu. Kontrola pokazuje ten stan z wyprzedzeniem: uruchamia bwrap z procesem
próbnym (``agent.piaskownica.dostepna``), więc należy do kontroli ciężkich.

Wynik: bez bwrap przy włączonej izolacji — błąd (narzędzia z programami są wtedy nieczynne); izolacja
wyłączona świadomą zmianą ustawienia — ostrzeżenie.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from nexus.checks import CIEZKA, Check, kontrola

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "izolacja narzędzi"


@kontrola(CIEZKA, kolejnosc=76)
def sprawdz(settings: Settings) -> Check:
    from nexus.agent import sandbox as piaskownica

    if settings.narzedzia_izolacja != "wlaczona":
        return Check(
            NAZWA,
            True,
            "izolacja programów narzędzi jest wyłączona (DANACO_NEXUS_1_TOOLS_ISOLATION=wylaczona)"
            " — domyślnie włączona",
            ostrzezenie=True,
        )
    if not piaskownica.dostepna():
        return Check(
            NAZWA,
            False,
            "izolacja jest włączona, a bwrap nie działa na tym serwerze: narzędzia uruchamiające programy "
            "odmawiają pracy (zainstaluj bwrap albo napraw przestrzenie nazw użytkownika)",
        )
    bwrap = piaskownica.znajdz_bwrap()
    return Check(NAZWA, True, f"programy narzędzi działają w piaskownicy bwrap ({bwrap})")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
