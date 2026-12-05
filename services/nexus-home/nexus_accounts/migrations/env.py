# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/migrations/env.py
# Responsibility:   Implements env.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Środowisko Alembic programu kont: metadane tabel kont i połączenie z ``nexus_accounts.migrations``.

Połączenie przychodzi w ``config.attributes["connection"]``; bez niego środowisko łączy się z bazą
z ``sqlalchemy.url`` albo z ustawień programu kont (``DANACO_NEXUS_1_ACCOUNTS_DATABASE_URL``). Tryb offline
(``--sql``) tylko wypisuje instrukcje.
"""

from __future__ import annotations

import asyncio

from alembic import context
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import create_async_engine

from nexus_accounts.config import get_accounts_settings
from nexus_accounts.schema import accounts_metadata

konfiguracja = context.config
metadane = accounts_metadata()


def _adres_bazy() -> str:
    return konfiguracja.get_main_option("sqlalchemy.url") or get_accounts_settings().database_url


def _wykonaj(polaczenie: Connection) -> None:
    context.configure(connection=polaczenie, target_metadata=metadane, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()


async def _wykonaj_na_nowym_polaczeniu() -> None:
    engine = create_async_engine(_adres_bazy())
    try:
        async with engine.begin() as polaczenie:
            await polaczenie.run_sync(_wykonaj)
    finally:
        await engine.dispose()


def uruchom_offline() -> None:
    context.configure(
        url=_adres_bazy(),
        target_metadata=metadane,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def uruchom_online() -> None:
    przekazane = konfiguracja.attributes.get("connection")
    if przekazane is not None:
        _wykonaj(przekazane)
    else:
        asyncio.run(_wykonaj_na_nowym_polaczeniu())


if context.is_offline_mode():
    uruchom_offline()
else:
    uruchom_online()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
