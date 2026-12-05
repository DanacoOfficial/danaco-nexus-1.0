# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/migrations/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Migracje schematu bazy programu kont ``nexus_accounts`` (Alembic): krok wdrożenia i kontrola aktualności.

Rewizje leżą w ``versions/`` tego pakietu; mechanika (konfiguracja bez ``alembic.ini``, blokada doradcza,
rewizja nowsza od kodu po cofnięciu) jest wspólna z ``nexus_home.migrations``. Procesy programu kont tylko
sprawdzają rewizję; schemat PostgreSQL zmienia hak wydania ``nexus-accounts-cli schemat --migruj``.
"""

from __future__ import annotations

from pathlib import Path

from nexus_home import migrations as wspolne
from nexus_home.db import Database
from nexus_home.migrations import SchematNieaktualny, WynikMigracji

KATALOG = Path(__file__).resolve().parent
#: Blokada doradcza PostgreSQL migracji programu kont (inna niż migracji Nexus Home).
BLOKADA_MIGRACJI_ID = 7_314_228
POLECENIE_MIGRACJI = "tools/nexus-home/nexus-accounts-cli.sh <etap> schemat --migruj"

__all__ = ["SchematNieaktualny", "WynikMigracji"]


def rewizja_docelowa() -> str:
    return wspolne.rewizja_docelowa(KATALOG)


async def rewizja_bazy(database: Database) -> str | None:
    return await wspolne.rewizja_bazy(database)


def kod_obsluzy_rewizje(biezaca: str | None, docelowa: str) -> bool:
    return wspolne.kod_obsluzy_rewizje(biezaca, docelowa, KATALOG)


async def wymagaj_aktualnego(database: Database) -> None:
    """Start procesu na gotowym schemacie (PostgreSQL: rewizja programu kont).

    SQLite (testy, rozwój) dostaje wszystkie tabele z modeli jak w Nexus Home: w procesie z płatnościami
    obsługi zdarzeń konta zapisują także tabele Home (lejek, rozliczenia).
    """
    if database.engine.dialect.name != "postgresql":
        await database.create_schema()
        return
    docelowa = rewizja_docelowa()
    biezaca = await rewizja_bazy(database)
    if not kod_obsluzy_rewizje(biezaca, docelowa):
        raise SchematNieaktualny(
            f"Schemat bazy programu kont jest w rewizji {biezaca or 'brak'}, a kod wymaga {docelowa}. "
            f"Wykonaj migrację: {POLECENIE_MIGRACJI}"
        )


async def migruj(database: Database) -> WynikMigracji:
    return await wspolne.migruj(database, KATALOG, BLOKADA_MIGRACJI_ID, "programu kont")


def sql_migracji(url: str) -> str:
    return wspolne.sql_migracji(url, KATALOG)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
