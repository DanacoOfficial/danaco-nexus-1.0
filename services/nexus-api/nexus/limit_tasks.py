# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/limit_tasks.py
# Responsibility:   Implements limit_tasks.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ograniczenie częstości żądań API, wspólne dla wszystkich replik (Valkey).

Okno stałe 60 s: licznik ``nexus:limit:<rodzaj>:<podmiot>:<numer okna>`` rośnie z każdym żądaniem
i wygasa sam. Osobny licznik ma każde poświadczenie (skrót ciasteczka sesji albo nagłówka
``Authorization``), więc nadmiarowy ruch jednej sesji nie wpływa na inne, oraz każdy adres klienta,
który ogranicza ruch bez poświadczeń i rotację zmyślonych ciasteczek. Niedostępny Valkey nie
odcina klientów od API — wtedy liczy się w pamięci procesu, a limit chroni przed jednym klientem
zajmującym API, nie jest granicą bezpieczeństwa.
"""

from __future__ import annotations

import contextlib
import logging
import time
from typing import Any

from nexus.config import Settings

logger = logging.getLogger(__name__)

PREFIKS_KLUCZA = "nexus:limit:"
OKNO_S = 60
#: Zwiększenie licznika i ustawienie jego wygaśnięcia przy pierwszym żądaniu okna, w jednym kroku.
_ZLICZ_SCRIPT = """
local n = redis.call('incr', KEYS[1])
if n == 1 then
    redis.call('pexpire', KEYS[1], ARGV[1])
end
return n
"""


class LimitZadan:
    """Liczenie żądań w oknie i decyzja, czy kolejne mieści się w limicie."""

    def __init__(self, settings: Settings, zegar: Any = time.time) -> None:
        self._limit_sesji = settings.limit_zadan_sesja_min
        self._limit_adresu = settings.limit_zadan_adres_min
        self._url = settings.redis_url
        self._zegar = zegar
        self._klient: Any = None
        self._skrypt: Any = None
        self._pamiec: dict[str, tuple[int, int]] = {}
        self._przeglad_okno = 0

    @property
    def wlaczony(self) -> bool:
        return self._limit_sesji > 0 or self._limit_adresu > 0

    def _redis(self) -> Any:
        if self._klient is None:
            import redis.asyncio as redis

            self._klient = redis.from_url(self._url, socket_timeout=1, socket_connect_timeout=1)
            self._skrypt = self._klient.register_script(_ZLICZ_SCRIPT)
        return self._klient

    async def _licznik(self, klucz: str, okno: int) -> int:
        if not self._url:
            return self._licznik_w_pamieci(klucz, okno)
        try:
            self._redis()
            return int(await self._skrypt(keys=[f"{PREFIKS_KLUCZA}{klucz}:{okno}"], args=[OKNO_S * 1000]))
        except Exception as blad:  # noqa: BLE001 - niedostępny Valkey nie odcina klientów od API
            logger.warning("Limit żądań: Valkey niedostępny (%s) — liczenie w pamięci procesu.", blad)
            return self._licznik_w_pamieci(klucz, okno)

    def _licznik_w_pamieci(self, klucz: str, okno: int) -> int:
        if okno != self._przeglad_okno:
            self._przeglad_okno = okno
            self._pamiec = {k: w for k, w in self._pamiec.items() if w[0] == okno}
        numer, liczba = self._pamiec.get(klucz, (okno, 0))
        liczba = liczba + 1 if numer == okno else 1
        self._pamiec[klucz] = (okno, liczba)
        return liczba

    async def sprawdz(self, poswiadczenie: str, adres: str) -> int:
        """Zlicza żądanie; zwraca 0, gdy mieści się w limitach, a inaczej sekundy do końca okna."""
        if not self.wlaczony:
            return 0
        teraz = self._zegar()
        okno = int(teraz // OKNO_S)
        pozostalo = max(1, OKNO_S - int(teraz % OKNO_S))
        if self._limit_adresu > 0 and await self._licznik(f"adres:{adres}", okno) > self._limit_adresu:
            return pozostalo
        if poswiadczenie and self._limit_sesji > 0:
            if await self._licznik(f"sesja:{poswiadczenie}", okno) > self._limit_sesji:
                return pozostalo
        return 0

    async def close(self) -> None:
        if self._klient is not None:
            with contextlib.suppress(Exception):
                await self._klient.aclose()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
