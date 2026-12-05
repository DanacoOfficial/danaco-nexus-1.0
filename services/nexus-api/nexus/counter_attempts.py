# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/counter_attempts.py
# Responsibility:   Implements counter_attempts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Licznik nieudanych prób w Valkey: przeżywa restart procesu i jest wspólny dla wszystkich replik API.

Okno stałe od pierwszej nieudanej próby klucza (domyślnie 15 minut): licznik
``nexus:proby:<operacja>:<klucz>``
rośnie z każdą nieudaną próbą i wygasa sam. Zablokowany jest klucz, który ma co najmniej tyle prób, ile
wynosi limit.
Gdy Valkey nie odpowiada albo adres nie jest ustawiony, licznik pracuje w pamięci procesu (``LoginThrottle``):
to rezerwa, nie tryb docelowy — w niej limit mnoży się przez liczbę replik, a restart zeruje zliczenia.
"""

from __future__ import annotations

import contextlib
import logging
from typing import Any

from nexus.api.auth import LoginThrottle

logger = logging.getLogger(__name__)

PREFIKS_KLUCZA = "nexus:proby:"
#: Zwiększenie licznika i ustawienie jego wygaśnięcia przy pierwszej próbie okna, w jednym kroku.
_ZLICZ_SCRIPT = """
local n = redis.call('incr', KEYS[1])
if n == 1 then
    redis.call('expire', KEYS[1], ARGV[1])
end
return n
"""


class LicznikProb:
    """Nieudane próby wybranej operacji, liczone we wspólnym Valkey."""

    def __init__(self, redis_url: str, operacja: str, proby: int, okno_s: int = 900) -> None:
        self._url = redis_url
        self._operacja = operacja
        self._proby = proby
        self._okno_s = okno_s
        self._klient: Any = None
        self._skrypt: Any = None
        self._rezerwa = LoginThrottle(proby, window_seconds=okno_s)

    def _klucz(self, klucz: str) -> str:
        return f"{PREFIKS_KLUCZA}{self._operacja}:{klucz}"

    def _redis(self) -> Any:
        if self._klient is None:
            import redis.asyncio as redis

            self._klient = redis.from_url(self._url, socket_timeout=1, socket_connect_timeout=1)
            self._skrypt = self._klient.register_script(_ZLICZ_SCRIPT)
        return self._klient

    def _blad(self, blad: Exception) -> None:
        logger.warning(
            "Licznik prób %s: Valkey niedostępny (%s) — liczenie w pamięci procesu.", self._operacja, blad
        )

    async def zablokowany(self, klucz: str) -> bool:
        """Czy klucz wyczerpał limit nieudanych prób w oknie."""
        if not self._url:
            return self._rezerwa.blocked(klucz)
        try:
            liczba = await self._redis().get(self._klucz(klucz))
        except Exception as blad:  # noqa: BLE001 - niedostępny Valkey nie odcina klientów od formularza
            self._blad(blad)
            return self._rezerwa.blocked(klucz)
        return liczba is not None and int(liczba) >= self._proby

    async def porazka(self, klucz: str) -> None:
        """Zapisuje nieudaną próbę klucza."""
        if not self._url:
            self._rezerwa.failure(klucz)
            return
        try:
            self._redis()
            await self._skrypt(keys=[self._klucz(klucz)], args=[self._okno_s])
        except Exception as blad:  # noqa: BLE001 - jak wyżej
            self._blad(blad)
            self._rezerwa.failure(klucz)

    async def sukces(self, klucz: str) -> None:
        """Zeruje licznik klucza po udanej operacji."""
        self._rezerwa.success(klucz)
        if not self._url:
            return
        try:
            await self._redis().delete(self._klucz(klucz))
        except Exception as blad:  # noqa: BLE001 - jak wyżej
            self._blad(blad)

    async def close(self) -> None:
        if self._klient is not None:
            with contextlib.suppress(Exception):
                await self._klient.aclose()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
