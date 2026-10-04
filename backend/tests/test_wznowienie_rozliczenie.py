"""Wznowiony przebieg nie obciąża drugi raz za wywołania narzędzi rozliczone przed wznowieniem."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from sqlalchemy import select, update
from test_agent import prepare

from nexus.agent.runner import AgentRunner
from nexus.db import ADMIN_OWNER, Run
from nexus.platnosci import kredyty
from nexus.platnosci.kredyty import RuchKredytow

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="grupy procesów i skrypty wykonywalne POSIX")


async def test_wznowiony_przebieg_nie_placi_drugi_raz_za_narzedzia(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, _rozmowa, run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "tool")
    monkeypatch.setitem(kredyty.KOSZT_NARZEDZI, "create_archive", 30)
    await kredyty.przydziel(database, ADMIN_OWNER, 10_000, "test")
    runner = AgentRunner(settings, database)
    await runner.execute(run_id)
    # Część przed wznowieniem rozliczona; przebieg wraca do kolejki z tym samym identyfikatorem.
    async with database.session() as session:
        pierwsza = await session.get(Run, run_id)
        assert pierwsza is not None
        uzycie_pierwszej = dict(pierwsza.usage)
        await session.execute(update(Run).where(Run.id == run_id).values(status="running", wznowienia=1))
    monkeypatch.setenv("FAKE_CLAUDE_SCENARIO", "text")
    await runner.execute(run_id)
    async with database.session() as session:
        druga = await session.get(Run, run_id)
        assert druga is not None
        zmiany = (
            await session.scalars(select(RuchKredytow.zmiana).where(RuchKredytow.run_id == run_id))
        ).all()
    assert len(zmiany) == 2
    assert -sum(zmiany) == kredyty.koszt_przebiegu(
        uzycie_pierwszej, ["create_archive"]
    ) + kredyty.koszt_przebiegu(druga.usage)
