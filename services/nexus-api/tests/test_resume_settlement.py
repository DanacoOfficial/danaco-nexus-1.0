# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_resume_settlement.py
# Responsibility:   Implements test_resume_settlement.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wznowiony przebieg nie obciąża drugi raz za wywołania narzędzi rozliczone przed wznowieniem."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from home_mock import AtrapaHome
from sqlalchemy import select, update
from test_agent import prepare

from nexus.agent.runner import AgentRunner
from nexus.db import Run, ToolCall
from nexus.payments import credits as kredyty

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="grupy procesów i skrypty wykonywalne POSIX")


def _obciazenia(home: AtrapaHome, run_id: object) -> list[int]:
    return [int(wpis["kredyty"]) for wpis in home.obciazenia if wpis.get("przebieg") == str(run_id)]


async def test_wznowiony_przebieg_nie_placi_drugi_raz_za_narzedzia(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, home: AtrapaHome
) -> None:
    settings, database, _rozmowa, run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "tool")
    monkeypatch.setitem(kredyty.KOSZT_NARZEDZI, "create_archive", 30)
    konto = home.konto(saldo=10_000, przydzielone=10_000)
    settings = settings.model_copy(update={"admin_sub": str(konto.sub)})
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
    zmiany = _obciazenia(home, run_id)
    assert len(zmiany) == 2
    assert sum(zmiany) == kredyty.koszt_przebiegu(
        uzycie_pierwszej, ["create_archive"]
    ) + kredyty.koszt_przebiegu(druga.usage)


async def test_przebieg_doplaca_za_czas_pracy_narzedzi(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, home: AtrapaHome
) -> None:
    """Rozliczenie bierze czas każdego wywołania narzędzia (tool_calls.duration_ms) do dopłaty czasowej."""
    settings, database, _rozmowa, run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "tool")
    monkeypatch.setattr(kredyty, "doplata_czasowa", lambda _czas_ms: 7)
    konto = home.konto(saldo=10_000, przydzielone=10_000)
    settings = settings.model_copy(update={"admin_sub": str(konto.sub)})
    await AgentRunner(settings, database).execute(run_id)
    async with database.session() as session:
        przebieg = await session.get(Run, run_id)
        assert przebieg is not None
        wywolania = (await session.scalars(select(ToolCall.name).where(ToolCall.run_id == run_id))).all()
    assert wywolania, "scenariusz atrapy CLI wywołuje narzędzie"
    stawki = sum(max(kredyty.KOSZT_NARZEDZI.get(nazwa, 0), 7) for nazwa in wywolania)
    assert sum(_obciazenia(home, run_id)) == kredyty.koszt_przebiegu(przebieg.usage) + stawki

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
