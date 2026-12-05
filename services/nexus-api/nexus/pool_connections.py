# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/pool_connections.py
# Responsibility:   Implements pool_connections.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pula połączeń PostgreSQL policzona dla wszystkich procesów Nexusa.

Każdy proces ma własną pulę (``pool_size`` + ``max_overflow``), a każdy przebieg agenta uruchamia serwer
MCP z własnym, małym połączeniem. Suma musi mieścić się w ``max_connections`` bazy z zapasem na
migracje i administratora — inaczej przy większej równoległości baza odmawia połączeń. ``wylicz`` składa
tę sumę z liczby replik i równoległości z ustawień, a ``nexus-cli baza-polaczenia`` porównuje ją z
limitem działającej bazy.
"""

from __future__ import annotations

from dataclasses import dataclass

from nexus.config import Settings

ROLA_API = "api"
ROLA_PROCES_ROBOCZY = "worker"
ROLA_POMOCNICZA = "pomocnicza"
ROLA_MCP = "mcp"
#: Połączenia trzymane osobno od puli: blokada doradcza dzierżawy (powiadomienia, porządki).
POLACZENIA_DZIERZAWY = 1
#: Migracje, polecenia administracyjne, ``psql`` administratora.
REZERWA_ADMINISTRACYJNA = 10


def parametry_puli(settings: Settings, rola: str) -> dict[str, int]:
    """Argumenty ``Database(url, **…)`` dla procesu o danej roli."""
    if rola == ROLA_MCP:
        return {"pula": settings.baza_pula_mcp, "nadmiar": settings.baza_nadmiar_mcp}
    if rola == ROLA_POMOCNICZA:
        return {"pula": settings.baza_pula_pomocnicza, "nadmiar": settings.baza_nadmiar_pomocnicza}
    return {"pula": settings.baza_pula, "nadmiar": settings.baza_nadmiar}


@dataclass(frozen=True, slots=True)
class BudzetPolaczen:
    """Składniki sumy połączeń i wynik porównania z limitem bazy."""

    skladniki: dict[str, int]
    limit_bazy: int | None = None

    @property
    def razem(self) -> int:
        return sum(self.skladniki.values())

    @property
    def miesci_sie(self) -> bool:
        return self.limit_bazy is None or self.razem <= self.limit_bazy

    def raport(self) -> str:
        wiersze = [f"  {nazwa}: {liczba}" for nazwa, liczba in self.skladniki.items()]
        if self.limit_bazy is None:
            naglowek = f"Najwięcej połączeń naraz: {self.razem}."
        else:
            wynik = "mieści się" if self.miesci_sie else "PRZEKRACZA limit"
            naglowek = (
                f"Najwięcej połączeń naraz: {self.razem}, "
                f"max_connections bazy: {self.limit_bazy} — {wynik}."
            )
        return "\n".join([naglowek, *wiersze])


def wylicz(settings: Settings, limit_bazy: int | None = None) -> BudzetPolaczen:
    """Najwyższa liczba jednoczesnych połączeń przy ustawionej liczbie replik i równoległości."""
    api = settings.baza_pula + settings.baza_nadmiar
    pomocnicza = settings.baza_pula_pomocnicza + settings.baza_nadmiar_pomocnicza
    mcp = settings.baza_pula_mcp + settings.baza_nadmiar_mcp
    procesy_robocze = settings.baza_procesy_robocze
    skladniki = {
        f"API ({settings.baza_repliki_api} × {api})": settings.baza_repliki_api * api,
        f"proces roboczy ({procesy_robocze} × {api})": procesy_robocze * api,
        (
            f"serwery MCP przebiegów ({procesy_robocze} × {settings.worker_concurrency} × {mcp})"
        ): procesy_robocze * settings.worker_concurrency * mcp,
        f"media (1 × {pomocnicza})": pomocnicza,
        f"powiadomienia (1 × {pomocnicza} + dzierżawa)": pomocnicza + POLACZENIA_DZIERZAWY,
        f"porządki (1 × {pomocnicza} + dzierżawa)": pomocnicza + POLACZENIA_DZIERZAWY,
        "rezerwa administracyjna": REZERWA_ADMINISTRACYJNA,
    }
    return BudzetPolaczen(skladniki, limit_bazy)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
