# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/process_notifications.py
# Responsibility:   Implements process_notifications.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Proces powiadomień: nasłuch ``nexus:run-finished`` i wysyłka Web Push poza procesem API.

Nasłuch w każdej replice API wysłałby to samo powiadomienie tyle razy, ile jest replik. Proces
można więc uruchomić w kilku egzemplarzach: dzierżawę (``nexus.lease``) ma jeden, tylko on
słucha kanału, a po jego upadku blokada znika i słuchać zaczyna następny.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import signal

from nexus import metrics as metryki
from nexus import slady
from nexus.config import Settings, get_settings
from nexus.db import Database
from nexus.lease import Dzierzawa
from nexus.logging_setup import configure_logging
from nexus.pool_connections import ROLA_POMOCNICZA, parametry_puli
from nexus.push_service import Sender, ensure_vapid_key, listen_run_finished, pywebpush_sender

logger = logging.getLogger("nexus.powiadomienia")

#: Numer blokady doradczej dzierżawy (obok 7_314_225 migracje, 7_314_226 indeksy, 7_314_227 kolejka).
KLUCZ_DZIERZAWY = 7_314_228
SPRAWDZANIE_DZIERZAWY_CO_SEKUND = 5.0


def przygotuj_nadawce(settings: Settings) -> Sender | None:
    """Nadawca Web Push z kluczem VAPID; ``None``, gdy push jest wyłączony albo brakuje biblioteki."""
    if not settings.push_enabled:
        logger.info("Powiadomienia push wyłączone (DANACO_NEXUS_1_PUSH_ENABLED).")
        return None
    try:
        ensure_vapid_key(settings.vapid_file)
        return pywebpush_sender(settings)
    except (OSError, ValueError) as blad:
        logger.warning("Powiadomienia push niedostępne – klucz VAPID: %s", blad)
    except ImportError:
        logger.warning("Brak biblioteki pywebpush – powiadomienia push są wyłączone.")
    return None


class ProcesPowiadomien:
    def __init__(
        self, settings: Settings, database: Database | None = None, nadawca: Sender | None = None
    ) -> None:
        self._settings = settings
        self._database = database or Database(
            settings.database_url, **parametry_puli(settings, ROLA_POMOCNICZA)
        )
        self._nadawca = nadawca
        self._dzierzawa = Dzierzawa(self._database, KLUCZ_DZIERZAWY)
        self._zatrzymanie = asyncio.Event()

    def stop(self) -> None:
        self._zatrzymanie.set()

    async def run(self) -> None:
        await self._database.wymagaj_aktualnego_schematu()
        nadawca = self._nadawca or przygotuj_nadawce(self._settings)
        if nadawca is None or not self._settings.redis_url:
            if nadawca is not None:
                logger.info(
                    "Brak DANACO_NEXUS_1_REDIS_URL – nie ma kanału zakończonych zadań, proces czeka "
                    "bezczynnie."
                )
            await self._zatrzymanie.wait()
            await self._database.close()
            return
        nasluch: asyncio.Task[None] | None = None
        try:
            while not self._zatrzymanie.is_set():
                if nasluch is None:
                    if await self._dzierzawa.zdobadz():
                        logger.info("Dzierżawa powiadomień przejęta — nasłuch %s.", "nexus:run-finished")
                        metryki.LIDER_POWIADOMIEN.set(1)
                        nasluch = asyncio.create_task(
                            listen_run_finished(self._settings, self._database, nadawca),
                            name="push-run-finished",
                        )
                elif not await self._dzierzawa.trwa() or nasluch.done():
                    await self._przerwij(nasluch)
                    nasluch = None
                with contextlib.suppress(TimeoutError):
                    await asyncio.wait_for(self._zatrzymanie.wait(), SPRAWDZANIE_DZIERZAWY_CO_SEKUND)
        finally:
            if nasluch is not None:
                await self._przerwij(nasluch)
            await self._dzierzawa.zwolnij()
            await self._database.close()

    async def _przerwij(self, nasluch: asyncio.Task[None]) -> None:
        """Kończy nasłuch i oddaje dzierżawę, żeby mógł ją przejąć inny proces."""
        metryki.LIDER_POWIADOMIEN.set(0)
        nasluch.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await nasluch
        await self._dzierzawa.zwolnij()


async def main() -> None:
    settings = get_settings()
    configure_logging(settings.logi_dir, "powiadomienia", json_format=settings.dziennik_json)
    slady.skonfiguruj(settings, "powiadomienia")
    metryki.uruchom_serwer(settings, "powiadomienia")
    proces = ProcesPowiadomien(settings)
    petla = asyncio.get_running_loop()
    for numer in (signal.SIGTERM, signal.SIGINT):
        with contextlib.suppress(NotImplementedError):
            petla.add_signal_handler(numer, proces.stop)
    await proces.run()


if __name__ == "__main__":
    asyncio.run(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
