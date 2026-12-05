# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_run_exception_outside_handling.py
# Responsibility:   Implements test_run_exception_outside_handling.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wyjątek przebiegu poza obsługą w ``AgentRunner.execute`` nie zostawia przebiegu w stanie „running”."""

from __future__ import annotations

import asyncio
import sys
import uuid
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import select
from test_agent import events, prepare

from nexus.agent import runner
from nexus.db import Database, Run
from nexus.worker import Worker

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="grupy procesów i skrypty wykonywalne POSIX")


async def czekaj_na_stan(database: Database, run_id: uuid.UUID, stan: str, sekund: float = 15) -> None:
    """Czeka, aż przebieg osiągnie ``stan`` (albo minie ``sekund``)."""
    for _ in range(int(sekund * 10)):
        async with database.session() as session:
            if await session.scalar(select(Run.status).where(Run.id == run_id)) == stan:
                return
        await asyncio.sleep(0.1)


async def test_wyjatek_przed_obsluga_przebiegu_zamyka_przebieg_bledem(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, _rozmowa, run_id, _plik, log = await prepare(tmp_path, monkeypatch, "text")

    def awaria(*_argumenty: Any, **_nazwane: Any) -> int:
        raise RuntimeError("SELECT z tabeli platnosci_plany: połączenie zerwane")

    monkeypatch.setattr(runner, "run_timeout_minutes", awaria)
    worker = Worker(settings, database)
    petla = asyncio.create_task(worker.run())
    try:
        await czekaj_na_stan(database, run_id, "failed")
    finally:
        worker.stop()
        await asyncio.wait_for(petla, 30)
    baza = Database(settings.database_url)
    try:
        async with baza.session() as session:
            przebieg = await session.get(Run, run_id)
        zdarzenia = [zdarzenie.type for zdarzenie in await events(baza, run_id)]
    finally:
        await baza.close()
    assert przebieg is not None and przebieg.status == "failed" and przebieg.finished_at is not None
    assert "SELECT" not in przebieg.error and str(run_id)[:8] in przebieg.error
    assert zdarzenia[-1] == "run.failed"
    assert not log.exists(), "CLI nie mogło wystartować"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
