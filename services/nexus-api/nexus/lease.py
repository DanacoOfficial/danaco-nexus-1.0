# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/lease.py
# Responsibility:   Implements lease.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dzierżawa procesu: spośród kilku uruchomionych instancji jedna wykonuje pracę, reszta czeka.

Dzierżawą jest sesyjna blokada doradcza PostgreSQL trzymana na osobnym połączeniu. Blokada znika
razem z połączeniem, więc padnięty proces oddaje ją bez zegarów i terminów ważności, a kolejna
instancja przejmuje pracę przy najbliższej próbie. W SQLite (testy, rozwój) działa jeden proces,
więc dzierżawa jest zawsze jego.
"""

from __future__ import annotations

import logging

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncConnection

from nexus.db import Database

logger = logging.getLogger(__name__)


class Dzierzawa:
    """Blokada doradcza o numerze ``klucz``; ``zdobadz`` jest nieblokujące."""

    def __init__(self, database: Database, klucz: int) -> None:
        self._database = database
        self._klucz = klucz
        self._polaczenie: AsyncConnection | None = None
        self._lokalna = database.engine.dialect.name != "postgresql"
        self._trzymana = False

    @property
    def trzymana(self) -> bool:
        return self._trzymana

    async def zdobadz(self) -> bool:
        if self._lokalna:
            self._trzymana = True
            return True
        if self._polaczenie is not None:
            return self._trzymana
        polaczenie = await self._database.engine.connect()
        try:
            polaczenie = await polaczenie.execution_options(isolation_level="AUTOCOMMIT")
            zdobyta = bool(
                await polaczenie.scalar(text("SELECT pg_try_advisory_lock(:id)"), {"id": self._klucz})
            )
        except BaseException:
            await self._porzuc(polaczenie)
            raise
        if not zdobyta:
            await polaczenie.close()
            return False
        self._polaczenie = polaczenie
        self._trzymana = True
        return True

    async def trwa(self) -> bool:
        """Czy połączenie z blokadą żyje; zerwane oddaje dzierżawę, a proces ma przestać pracować."""
        if self._lokalna:
            return self._trzymana
        if self._polaczenie is None:
            return False
        try:
            await self._polaczenie.scalar(text("SELECT 1"))
        except Exception:  # noqa: BLE001 - zerwane połączenie to utrata dzierżawy, nie błąd procesu
            logger.warning("Połączenie z blokadą dzierżawy %s zerwane — dzierżawa utracona.", self._klucz)
            await self._porzuc(self._polaczenie)
            self._polaczenie = None
            self._trzymana = False
            return False
        return True

    async def zwolnij(self) -> None:
        polaczenie, self._polaczenie, self._trzymana = self._polaczenie, None, False
        if polaczenie is None:
            return
        try:
            await polaczenie.scalar(text("SELECT pg_advisory_unlock(:id)"), {"id": self._klucz})
        except Exception:  # noqa: BLE001 - blokada i tak zniknie z połączeniem
            await self._porzuc(polaczenie)
            return
        await polaczenie.close()

    @staticmethod
    async def _porzuc(polaczenie: AsyncConnection) -> None:
        """Zamyka fizyczne połączenie, żeby sesyjna blokada nie wróciła do puli razem z nim."""
        try:
            await polaczenie.invalidate()
        finally:
            await polaczenie.close()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
