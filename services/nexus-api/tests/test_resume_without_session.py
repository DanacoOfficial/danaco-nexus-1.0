# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_resume_without_session.py
# Responsibility:   Implements test_resume_without_session.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wznowienie przebiegu, którego zapis sesji CLI nie przetrwał, przekazuje modelowi treść zadania."""

from __future__ import annotations

import sys
import uuid
from pathlib import Path

import pytest
from sqlalchemy import update
from test_agent import calls, prepare

from nexus.agent.runner import AgentRunner
from nexus.db import Conversation, Run, utcnow

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="grupy procesów i skrypty wykonywalne POSIX")


async def test_wznowienie_bez_zapisu_sesji_przekazuje_tresc_zadania(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, rozmowa, run_id, _plik, log = await prepare(tmp_path, monkeypatch, "text")
    async with database.session() as session:
        await session.execute(
            update(Run).where(Run.id == run_id).values(status="running", wznowienia=1, started_at=utcnow())
        )
        # Rozmowa pamięta sesję CLI, której zapisu na dysku już nie ma.
        await session.execute(
            update(Conversation)
            .where(Conversation.id == rozmowa)
            .values(claude_session_id=str(uuid.uuid4()))
        )
    await AgentRunner(settings, database).execute(run_id)
    (wywolanie,) = calls(log)
    assert "przerwana restartem serwera" in wywolanie["prompt"]
    assert "Zamień na PNG" in wywolanie["prompt"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
