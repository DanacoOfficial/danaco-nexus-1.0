# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_catalog_tasks_thread.py
# Responsibility:   Implements test_catalog_tasks_thread.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Katalog zadania znika w wątku puli, a nie w pętli zdarzeń procesu roboczego."""

from __future__ import annotations

import sys
import threading
from pathlib import Path

import pytest
from test_agent import prepare

from nexus.agent import runner as runner_modul
from nexus.agent.runner import AgentRunner

pytestmark = pytest.mark.skipif(sys.platform == "win32", reason="grupy procesów i skrypty wykonywalne POSIX")


async def test_katalog_zadania_usuwany_poza_petla_zdarzen(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings, database, _rozmowa, run_id, _plik, _log = await prepare(tmp_path, monkeypatch, "text")
    watki: dict[Path, int] = {}
    usun = runner_modul._remove_tree

    def usun_i_zapisz_watek(sciezka: Path) -> None:
        watki[sciezka] = threading.get_ident()
        usun(sciezka)

    monkeypatch.setattr(runner_modul, "_remove_tree", usun_i_zapisz_watek)
    await AgentRunner(settings, database).execute(run_id)
    katalog = settings.work_dir / f"cli-{run_id}"
    assert katalog in watki and watki[katalog] != threading.get_ident()
    assert not katalog.exists()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
