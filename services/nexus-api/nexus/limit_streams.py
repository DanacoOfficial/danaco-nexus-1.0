# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/limit_streams.py
# Responsibility:   Implements limit_streams.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Limit równoległych strumieni zdarzeń (SSE) na konto, wspólny dla wszystkich replik API.

Strumień zajmuje miejsce w zbiorze uporządkowanym Valkey (``nexus:strumienie:<konto>``) z dzierżawą:
wpis, którego nikt nie odnowił, znika sam (replika padła, klient zniknął bez zamknięcia połączenia).
Bez Valkey liczy się w pamięci procesu. Niedostępność Valkey nie blokuje klientów — limit chroni
przed jednym kontem zajmującym API, a nie granicę bezpieczeństwa.
"""

from __future__ import annotations

import contextlib
import logging
import time
import uuid
from typing import Any

from nexus.config import Settings

logger = logging.getLogger(__name__)

PREFIKS_KLUCZA = "nexus:strumienie:"
#: Zajęcie i odnowienie miejsca w jednym kroku; czas bierze z serwera Valkey, nie z zegarów replik.
_ZAJMIJ_SCRIPT = """
local czas = redis.call('time')
local teraz = tonumber(czas[1]) * 1000 + math.floor(tonumber(czas[2]) / 1000)
local do_kiedy = teraz + tonumber(ARGV[1])
redis.call('zremrangebyscore', KEYS[1], '-inf', teraz)
if redis.call('zscore', KEYS[1], ARGV[3]) then
    redis.call('zadd', KEYS[1], do_kiedy, ARGV[3])
    redis.call('pexpire', KEYS[1], ARGV[1])
    return 1
end
if redis.call('zcard', KEYS[1]) >= tonumber(ARGV[2]) then
    return 0
end
redis.call('zadd', KEYS[1], do_kiedy, ARGV[3])
redis.call('pexpire', KEYS[1], ARGV[1])
return 1
"""


class LimitStrumieni:
    """Zajmowanie, odnawianie i zwalnianie miejsc strumieni konta."""

    def __init__(self, settings: Settings) -> None:
        self._limit = settings.strumienie_na_konto
        self._dzierzawa_s = settings.strumienie_dzierzawa_s
        self._url = settings.redis_url
        self._klient: Any = None
        self._skrypt: Any = None
        self._pamiec: dict[uuid.UUID, dict[str, float]] = {}

    @property
    def wlaczony(self) -> bool:
        return self._limit > 0

    @property
    def odnowienie_co_s(self) -> float:
        """Jak często strumień ma odnawiać dzierżawę: trzy razy w okresie jej ważności."""
        return self._dzierzawa_s / 3

    def _redis(self) -> Any:
        if self._klient is None:
            import redis.asyncio as redis

            self._klient = redis.from_url(self._url, socket_timeout=2, socket_connect_timeout=2)
            self._skrypt = self._klient.register_script(_ZAJMIJ_SCRIPT)
        return self._klient

    async def zajmij(self, konto: uuid.UUID, strumien: str) -> bool:
        """Zajmuje miejsce (albo odnawia dzierżawę zajętego); ``False``, gdy konto ma już limit strumieni."""
        if not self.wlaczony:
            return True
        if not self._url:
            return self._zajmij_w_pamieci(konto, strumien)
        try:
            self._redis()
            wynik = await self._skrypt(
                keys=[f"{PREFIKS_KLUCZA}{konto}"], args=[int(self._dzierzawa_s * 1000), self._limit, strumien]
            )
        except Exception as blad:  # noqa: BLE001 - niedostępny Valkey nie odcina klientów od strumieni
            logger.warning("Limit strumieni: Valkey niedostępny (%s) — strumień przepuszczony.", blad)
            return True
        return bool(wynik)

    async def zwolnij(self, konto: uuid.UUID, strumien: str) -> None:
        if not self.wlaczony:
            return
        if not self._url:
            self._pamiec.get(konto, {}).pop(strumien, None)
            return
        with contextlib.suppress(Exception):
            await self._redis().zrem(f"{PREFIKS_KLUCZA}{konto}", strumien)

    def _zajmij_w_pamieci(self, konto: uuid.UUID, strumien: str) -> bool:
        teraz = time.monotonic()
        otwarte = self._pamiec.setdefault(konto, {})
        for klucz in [klucz for klucz, do_kiedy in otwarte.items() if do_kiedy <= teraz]:
            del otwarte[klucz]
        if strumien not in otwarte and len(otwarte) >= self._limit:
            return False
        otwarte[strumien] = teraz + self._dzierzawa_s
        return True

    async def close(self) -> None:
        if self._klient is not None:
            with contextlib.suppress(Exception):
                await self._klient.aclose()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
