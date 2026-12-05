# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/role_databases.py
# Responsibility:   Implements role_databases.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola „rola bazy”: aplikacja nie łączy się z PostgreSQL rolą superużytkownika.

Superużytkownik czyta każdą bazę klastra (także chmury i przedsionka), omija uprawnienia i RLS,
a ``COPY … TO PROGRAM`` uruchamia polecenia powłoki z konta usług bazy. Aplikacja produkcji łączy
się rolą ``nexus_app`` — właścicielem bazy nexus bez uprawnień superużytkownika
(``deploy/postgres/rola-nexus-app.sql``); rola superużytkownika jest dla administracji i kopii.
Do oddzielenia przedsionka przedsionek zgłasza tu ostrzeżenie — to znany stan.
"""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING

from sqlalchemy import text

from nexus.checks import LEKKA, Check, kontrola

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "rola bazy"


async def rola(url: str) -> tuple[str, bool]:
    """Bieżąca rola połączenia i to, czy jest superużytkownikiem."""
    from nexus.db import Database

    baza = Database(url)
    try:
        async with baza.engine.connect() as polaczenie:
            wiersz = (
                await polaczenie.execute(
                    text("SELECT current_user, rolsuper FROM pg_roles WHERE rolname = current_user")
                )
            ).one()
        return str(wiersz[0]), bool(wiersz[1])
    finally:
        await baza.close()


# Tuż po „baza danych” (10): jedno zapytanie tym samym połączeniem, więc lekka — także w cyklu timera.
@kontrola(LEKKA, kolejnosc=12)
def sprawdz(settings: Settings) -> Check:
    if not settings.database_url.startswith("postgresql"):
        return Check(NAZWA, True, "baza inna niż PostgreSQL — nie dotyczy")
    try:
        nazwa, superuzytkownik = asyncio.run(rola(settings.database_url))
    except Exception as blad:  # noqa: BLE001 - wynik diagnostyki
        return Check(NAZWA, False, f"{blad.__class__.__name__}: {blad}"[:300])
    if superuzytkownik:
        return Check(
            NAZWA,
            True,
            f"aplikacja łączy się rolą superużytkownika „{nazwa}” — docelowo rola bez SUPERUSER "
            "(deploy/postgres/rola-nexus-app.sql)",
            ostrzezenie=True,
        )
    return Check(NAZWA, True, f"rola „{nazwa}” bez uprawnień superużytkownika")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
