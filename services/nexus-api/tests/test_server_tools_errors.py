# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_server_tools_errors.py
# Responsibility:   Implements test_server_tools_errors.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Serwer narzędzi MCP: nieoczekiwany błąd narzędzia nie przekazuje modelowi i klientowi wnętrza serwera."""

from __future__ import annotations

import asyncio
import logging
import re
import uuid
from pathlib import Path
from typing import Any

import pytest

from nexus.tools import registry

TRESC_WYJATKU = (
    "SELECT saldo FROM platnosci_kredyty; "
    "host=/opt/test-project/environments/production/nexus/data/run"
)


class NarzedzieZAwaria:
    """Narzędzie, którego wykonanie kończy się wyjątkiem spoza ``ToolError``."""

    def parse(self, arguments: dict[str, Any]) -> dict[str, Any]:
        return arguments

    def handler(self, _context: Any, _arguments: dict[str, Any]) -> Any:
        raise RuntimeError(TRESC_WYJATKU)


def test_blad_wewnetrzny_narzedzia_nie_ujawnia_tresci_wyjatku(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    from mcp import types

    from nexus import mcp_server

    monkeypatch.setenv("DANACO_NEXUS_1_RUN_ID", str(uuid.uuid4()))
    monkeypatch.setenv(
        "DANACO_NEXUS_1_DATABASE_URL", f"sqlite+aiosqlite:///{(tmp_path / 'mcp.db').as_posix()}"
    )
    monkeypatch.setattr(registry, "dla_agenta", lambda _nazwa: True)
    monkeypatch.setattr(registry, "get", lambda _nazwa: NarzedzieZAwaria())
    serwer = mcp_server.ToolServer()
    with caplog.at_level(logging.ERROR, logger="nexus.mcp"):
        wynik = asyncio.run(serwer.call_tool(None, types.CallToolRequestParams(name="awaria", arguments={})))
    tekst = wynik.content[0].text
    assert wynik.is_error
    assert "SELECT" not in tekst and "/danaco" not in tekst
    numer = re.search(r"numer zdarzenia ([0-9a-f]{8})", tekst)
    assert numer is not None and numer.group(1) in caplog.text
    assert TRESC_WYJATKU in caplog.text

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
