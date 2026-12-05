# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_identifier_process_work.py
# Responsibility:   Implements test_identifier_process_work.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Identyfikator procesu roboczego nie powtarza się, gdy nowy proces dostanie PID poprzedniego."""

from __future__ import annotations

import asyncio
import os
import socket
import sys
import uuid
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import select, update
from test_agent import prepare

from nexus.db import Database, Run, utcnow
from nexus.worker import Worker

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="grupy procesów i skrypty wykonywalne POSIX")


async def czekaj_na_stan(database: Database, run_id: uuid.UUID, stan: str, sekund: float = 15) -> None:
    """Czeka, aż przebieg osiągnie ``stan`` (albo minie ``sekund``)."""
    for _ in range(int(sekund * 10)):
        async with database.session() as session:
            if await session.scalar(select(Run.status).where(Run.id == run_id)) == stan:
                return
        await asyncio.sleep(0.1)


async def test_identyfikator_procesu_roboczego_nie_powtarza_sie_przy_tym_samym_pid(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, _rozmowa, _run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "text")
    pierwszy, drugi = Worker(settings, database), Worker(settings, database)
    assert pierwszy._worker_id != drugi._worker_id
    assert pierwszy._worker_id.startswith(f"{socket.gethostname()}:{os.getpid()}:")
    assert len(pierwszy._worker_id) <= Run.__table__.c.worker_id.type.length


async def test_przebieg_porzucony_przez_proces_o_tym_samym_pid_wraca_do_pracy(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Po restarcie serwera nowy proces roboczy dostał PID poprzedniego; przebieg, który poprzedni
    # zostawił w stanie „running”, nie może wyglądać dla odzyskiwania na własny i trwający.
    settings, database, _rozmowa, run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "text")
    async with database.session() as session:
        await session.execute(
            update(Run)
            .where(Run.id == run_id)
            .values(
                status="running",
                worker_id=f"{socket.gethostname()}:{os.getpid()}",
                started_at=utcnow(),
                heartbeat_at=utcnow() - timedelta(minutes=10),
            )
        )
    worker = Worker(settings, database)
    petla = asyncio.create_task(worker.run())
    try:
        await czekaj_na_stan(database, run_id, "done")
    finally:
        worker.stop()
        await asyncio.wait_for(petla, 30)
    baza = Database(settings.database_url)
    try:
        async with baza.session() as session:
            przebieg = await session.get(Run, run_id)
    finally:
        await baza.close()
    assert przebieg is not None and przebieg.status == "done" and przebieg.wznowienia == 1

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
