# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/waiting.py
# Responsibility:   Implements waiting.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola czasu oczekiwania zadań na start: mediana i p90 z ostatniej doby."""

from __future__ import annotations

from nexus.checks import LEKKA, Check, kontrola
from nexus.config import Settings
from nexus.db import Database


def _sekundy(wartosc: float) -> str:
    return f"{wartosc:.0f} s" if wartosc < 120 else f"{wartosc / 60:.0f} min"


@kontrola(LEKKA, kolejnosc=22)
async def check_oczekiwanie(settings: Settings) -> Check:
    """Jak długo zadania czekają na wolne miejsce procesu roboczego (ostatnie 24 h).

    Ostrzeżenie, gdy p90 przekracza cel planu (60 s): obietnica „zadań naraz” w cenniku
    przestaje wtedy odpowiadać temu, co widzi klient, i trzeba dołożyć miejsc albo zmienić ofertę.
    """
    from nexus.queue_tasks import CEL_P90_S, statystyka_oczekiwania

    database = Database(settings.database_url)
    try:
        stat = await statystyka_oczekiwania(database)
    except Exception as blad:  # noqa: BLE001 - brak bazy rozstrzyga kontrola „baza danych”
        return Check("oczekiwanie na start", True, f"nie sprawdzono ({blad.__class__.__name__})", True)
    finally:
        await database.close()
    if not stat["n"]:
        return Check("oczekiwanie na start", True, "brak zadań w ostatnich 24 h")
    opis = (
        f"mediana {_sekundy(stat['mediana_s'])}, p90 {_sekundy(stat['p90_s'])} "
        f"({stat['n']} zadań w 24 h, miejsc: {settings.worker_concurrency})"
    )
    if stat["p90_s"] > CEL_P90_S:
        return Check("oczekiwanie na start", True, f"{opis} — p90 ponad cel {CEL_P90_S:.0f} s", True)
    return Check("oczekiwanie na start", True, opis)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
