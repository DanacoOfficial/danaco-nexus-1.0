# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_limit_tasks.py
# Responsibility:   Implements test_limit_tasks.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ograniczenie częstości żądań API (kryterium 6.4): 429 ponad próg, bez wpływu na inne sesje."""

from __future__ import annotations

import asyncio

from fastapi.testclient import TestClient
from test_api import HEADERS, login, przygotuj_baze, settings  # noqa: F401

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.limit_tasks import OKNO_S, LimitZadan


def _limit(sesja: int, adres: int, zegar: list[float]) -> LimitZadan:
    return LimitZadan(
        Settings(limit_zadan_sesja_min=sesja, limit_zadan_adres_min=adres, redis_url=""),
        zegar=lambda: zegar[0],
    )


def test_limit_poswiadczenia_nie_dotyka_innego_poswiadczenia() -> None:
    zegar = [1000.0]
    limit = _limit(sesja=3, adres=0, zegar=zegar)

    async def przebieg() -> list[int]:
        return [await limit.sprawdz("a", "10.0.0.1") for _ in range(4)] + [
            await limit.sprawdz("b", "10.0.0.1")
        ]

    wyniki = asyncio.run(przebieg())
    assert wyniki[:3] == [0, 0, 0]
    assert wyniki[3] > 0, "czwarte żądanie sesji „a” przekracza limit 3 na okno"
    assert wyniki[4] == 0, "sesja „b” ma własny licznik"


def test_limit_adresu_liczy_tez_zadania_bez_poswiadczenia() -> None:
    zegar = [1000.0]
    limit = _limit(sesja=0, adres=2, zegar=zegar)

    async def przebieg() -> list[int]:
        return [await limit.sprawdz("", "10.0.0.9") for _ in range(3)]

    wyniki = asyncio.run(przebieg())
    assert wyniki[:2] == [0, 0] and wyniki[2] > 0


def test_licznik_wraca_z_nowym_oknem() -> None:
    zegar = [1000.0]
    limit = _limit(sesja=1, adres=0, zegar=zegar)

    async def przebieg() -> tuple[int, int, int]:
        pierwsze = await limit.sprawdz("a", "x")
        przekroczone = await limit.sprawdz("a", "x")
        zegar[0] += OKNO_S
        return pierwsze, przekroczone, await limit.sprawdz("a", "x")

    pierwsze, przekroczone, nowe_okno = asyncio.run(przebieg())
    assert pierwsze == 0 and 1 <= przekroczone <= OKNO_S and nowe_okno == 0


def test_zero_wylacza_limit() -> None:
    limit = _limit(sesja=0, adres=0, zegar=[1.0])
    assert limit.wlaczony is False
    assert asyncio.run(limit.sprawdz("a", "x")) == 0


def test_api_odpowiada_429_z_retry_after_a_sondy_przechodza(settings: Settings) -> None:  # noqa: F811
    ciasny = settings.model_copy(update={"limit_zadan_sesja_min": 3, "limit_zadan_adres_min": 0})
    przygotuj_baze(ciasny)
    with TestClient(create_app(ciasny)) as klient:
        login(klient)
        odpowiedzi = [klient.get("/api/conversations", headers=HEADERS) for _ in range(5)]
        assert [o.status_code for o in odpowiedzi[:3]] == [200, 200, 200]
        zablokowana = odpowiedzi[3]
        assert zablokowana.status_code == 429
        assert int(zablokowana.headers["retry-after"]) >= 1
        # Sonda dostępności nie podlega limitowi, a inna sesja ma własny licznik.
        assert klient.get("/api/health").status_code == 200
        klient.cookies.clear()
        login(klient)
        assert klient.get("/api/conversations", headers=HEADERS).status_code == 200

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
