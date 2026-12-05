# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_lease_notifications.py
# Responsibility:   Implements test_lease_notifications.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dzierżawa procesu i proces powiadomień: jedna instancja słucha kanału, reszta czeka."""

from __future__ import annotations

import asyncio
import os
from pathlib import Path

import pytest

from nexus import process_notifications as proces_powiadomien
from nexus.config import Settings
from nexus.db import Database
from nexus.lease import Dzierzawa

POSTGRES_URL = os.environ.get("DANACO_NEXUS_1_TEST_POSTGRES_URL", "")
KLUCZ = 7_314_999


@pytest.fixture
async def sqlite(tmp_path: Path) -> Database:
    baza = Database(f"sqlite+aiosqlite:///{tmp_path}/dzierzawa.db")
    await baza.create_schema()
    yield baza
    await baza.close()


async def test_w_sqlite_dzierzawa_zawsze_nalezy_do_jedynego_procesu(sqlite: Database) -> None:
    pierwsza, druga = Dzierzawa(sqlite, KLUCZ), Dzierzawa(sqlite, KLUCZ)

    assert await pierwsza.zdobadz() and await druga.zdobadz()
    assert await pierwsza.trwa()
    await pierwsza.zwolnij()
    assert not pierwsza.trzymana


@pytest.mark.skipif(not POSTGRES_URL, reason="Brak DANACO_NEXUS_1_TEST_POSTGRES_URL")
async def test_w_postgresql_dzierzawe_ma_jedna_instancja_a_druga_przejmuje_po_zwolnieniu() -> None:
    baza = Database(POSTGRES_URL)
    pierwsza, druga = Dzierzawa(baza, KLUCZ), Dzierzawa(baza, KLUCZ)

    assert await pierwsza.zdobadz() is True
    assert await druga.zdobadz() is False
    assert await pierwsza.trwa() is True
    await pierwsza.zwolnij()
    assert await druga.zdobadz() is True
    await druga.zwolnij()
    await baza.close()


@pytest.mark.skipif(not POSTGRES_URL, reason="Brak DANACO_NEXUS_1_TEST_POSTGRES_URL")
async def test_w_postgresql_upadek_polaczenia_oddaje_dzierzawe() -> None:
    baza = Database(POSTGRES_URL)
    pierwsza, druga = Dzierzawa(baza, KLUCZ + 1), Dzierzawa(baza, KLUCZ + 1)
    assert await pierwsza.zdobadz()

    assert pierwsza._polaczenie is not None
    await pierwsza._polaczenie.invalidate()

    assert await pierwsza.trwa() is False
    assert await druga.zdobadz() is True
    await druga.zwolnij()
    await baza.close()


class NadawcaProbny:
    def __init__(self) -> None:
        self.wyslane: list[str] = []

    def __call__(self, subskrypcja: dict, tresc: str) -> int:
        self.wyslane.append(tresc)
        return 201


async def test_proces_powiadomien_bez_valkey_czeka_bezczynnie_i_konczy_na_sygnale(
    sqlite: Database, tmp_path: Path
) -> None:
    ustawienia = Settings(data_dir=tmp_path, redis_url="")
    proces = proces_powiadomien.ProcesPowiadomien(ustawienia, sqlite, NadawcaProbny())

    zadanie = asyncio.create_task(proces.run())
    await asyncio.sleep(0.05)
    assert not zadanie.done()
    proces.stop()
    await asyncio.wait_for(zadanie, 5)


async def test_proces_powiadomien_przejmuje_dzierzawe_i_uruchamia_nasluch(
    sqlite: Database, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    uruchomiony = asyncio.Event()

    async def nasluch(_settings: Settings, _database: Database, _nadawca: object) -> None:
        uruchomiony.set()
        await asyncio.Event().wait()

    monkeypatch.setattr(proces_powiadomien, "listen_run_finished", nasluch)
    ustawienia = Settings(data_dir=tmp_path, redis_url="redis://127.0.0.1:1/0")
    proces = proces_powiadomien.ProcesPowiadomien(ustawienia, sqlite, NadawcaProbny())

    zadanie = asyncio.create_task(proces.run())
    await asyncio.wait_for(uruchomiony.wait(), 5)
    proces.stop()
    await asyncio.wait_for(zadanie, 5)

    assert not proces._dzierzawa.trzymana


def test_wylaczony_push_nie_daje_nadawcy(tmp_path: Path) -> None:
    assert proces_powiadomien.przygotuj_nadawce(Settings(data_dir=tmp_path, push_enabled=False)) is None

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
