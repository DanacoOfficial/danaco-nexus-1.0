# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/process_media_help.py
# Responsibility:   Implements process_media_help.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Proces ``media`` w tle dla testów API, które zlecają zadania modułów i czekają na wynik.

API tylko zapisuje zadanie w kolejce (``module_jobs``); wykonuje je osobny proces ``media``
(``nexus.process_media``). Test API, który czeka na stan „done”, uruchamia więc ten proces we własnym wątku
i pętli zdarzeń, na tej samej bazie.
"""

from __future__ import annotations

import asyncio
import threading
from collections.abc import Iterator
from contextlib import contextmanager

from nexus import process_media as proces_media
from nexus.config import Settings


@contextmanager
def media_w_tle(settings: Settings) -> Iterator[None]:
    petla = asyncio.new_event_loop()
    proces = proces_media.ProcesMedia(settings)
    watek = threading.Thread(target=petla.run_until_complete, args=(proces.run(),), daemon=True)
    watek.start()
    try:
        yield
    finally:
        petla.call_soon_threadsafe(proces.stop)
        watek.join(timeout=15)
        if not watek.is_alive():
            petla.close()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
