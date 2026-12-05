# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_start_cli_sprzatanie.py
# Responsibility:   Implements test_start_cli_sprzatanie.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Nieudany start CLI nie zostawia otwartego mostu MCP ani katalogów zadania."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import pytest
from test_agent import prepare

from nexus.agent import most_mcp
from nexus.agent import runner as runner_modul
from nexus.agent import sandbox as piaskownica
from nexus.agent.runner import AgentRunner
from nexus.db import Run

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="grupy procesów i skrypty wykonywalne POSIX")


async def test_nieudany_start_cli_nie_zostawia_katalogow_zadania(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, _rozmowa, run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "text")
    settings = settings.model_copy(update={"claude_bin": str(tmp_path / "brak-programu")})
    await AgentRunner(settings, database).execute(run_id)
    async with database.session() as session:
        przebieg = await session.get(Run, run_id)
    assert przebieg is not None and przebieg.status == "failed"
    assert not (settings.work_dir / f"cli-{run_id}").exists()
    assert not (settings.work_dir / f"cli-{run_id}-hooki").exists()


async def test_nieudane_owiniecie_w_piaskownice_zamyka_most_mcp(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, _rozmowa, run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "text")
    zamkniete: list[most_mcp.MostMcp] = []
    zamknij = most_mcp.MostMcp.zamknij

    async def zamknij_i_zapisz(most: most_mcp.MostMcp) -> None:
        zamkniete.append(most)
        await zamknij(most)

    def piaskownica_odmawia(*_argumenty: Any, **_nazwane: Any) -> Any:
        raise RuntimeError("bwrap: nie można założyć przestrzeni nazw")

    async def bez_sekretow() -> None:
        return None

    monkeypatch.setattr(most_mcp.MostMcp, "zamknij", zamknij_i_zapisz)
    monkeypatch.setattr(runner_modul, "piaskownica_wlaczona", lambda _ustawienia: True)
    monkeypatch.setattr(runner_modul, "siec_hosta", lambda _ustawienia: True)
    monkeypatch.setattr(runner_modul, "cli_w_piaskownicy", piaskownica_odmawia)
    monkeypatch.setattr(piaskownica, "przygotuj_sekrety", bez_sekretow)
    await AgentRunner(settings, database).execute(run_id)
    async with database.session() as session:
        przebieg = await session.get(Run, run_id)
    assert przebieg is not None and przebieg.status == "failed"
    assert len(zamkniete) == 1 and not zamkniete[0].katalog_gniazda.exists()
    assert not (settings.work_dir / f"cli-{run_id}").exists()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
