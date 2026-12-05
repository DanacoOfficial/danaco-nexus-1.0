# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_run_error_databases.py
# Responsibility:   Implements test_run_error_databases.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Chwilowy błąd bazy w trakcie przebiegu nie wyłącza anulowania, sygnału życia ani strażnika kredytów."""

from __future__ import annotations

import asyncio
import sys
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import update
from sqlalchemy.exc import OperationalError
from test_agent import prepare

from nexus.agent import runner as runner_modul
from nexus.agent.runner import AgentRunner
from nexus.db import Database, Run
from nexus.payments import credits as kredyty

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="grupy procesów i skrypty wykonywalne POSIX")


def _zerwane_polaczenie() -> OperationalError:
    return OperationalError("SELECT 1", {}, ConnectionResetError("połączenie z bazą zerwane"))


class ZawodnaBaza:
    """Baza, której pierwsze ``bledy`` sesji kończą się błędem połączenia."""

    def __init__(self, baza: Database, bledy: int) -> None:
        self.baza = baza
        self.bledy = bledy

    def session(self) -> AsyncIterator[Any]:
        if self.bledy:
            self.bledy -= 1
            raise _zerwane_polaczenie()
        return self.baza.session()


async def test_chwilowy_blad_bazy_nie_wylacza_anulowania(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, _rozmowa, run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "text")
    monkeypatch.setattr(runner_modul, "CANCEL_POLL_SECONDS", 0.05)
    async with database.session() as session:
        await session.execute(update(Run).where(Run.id == run_id).values(cancel_requested=True))
    anulowanie = asyncio.Event()
    runner = AgentRunner(settings, ZawodnaBaza(database, bledy=2))  # type: ignore[arg-type]
    await asyncio.wait_for(runner._watch_cancel(run_id, anulowanie), 10)
    assert anulowanie.is_set()


async def test_chwilowy_blad_bazy_nie_wylacza_straznika_kredytow(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, rozmowa, run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "text")
    settings = settings.model_copy(update={"run_check_s": 0.05})
    odczyty = 0

    async def stan(_baza: Database, _konto: Any) -> kredyty.StanKredytow:
        nonlocal odczyty
        odczyty += 1
        if odczyty == 1:
            raise _zerwane_polaczenie()
        return kredyty.StanKredytow(0, 0, 0)

    monkeypatch.setattr(kredyty, "stan", stan)
    stan_przebiegu = runner_modul._RunState(run_id, rozmowa)
    zatrzymanie = asyncio.Event()
    await asyncio.wait_for(AgentRunner(settings, database)._straznik(stan_przebiegu, zatrzymanie), 10)
    assert zatrzymanie.is_set() and stan_przebiegu.powod_konca == "kredyty"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
