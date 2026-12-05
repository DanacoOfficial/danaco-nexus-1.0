# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_runner_node_bin.py
# Responsibility:   Implements test_runner_node_bin.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Node binary selection for the MCP proxy: a closed Code CLI version store does not abort the run."""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace
from typing import cast

import pytest

from nexus.agent import runner
from nexus.config import Settings


def make_settings(binary: str) -> Settings:
    return cast(Settings, SimpleNamespace(claude_bin=binary))


def test_node_bin_uses_node_next_to_cli(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    cli = tmp_path / "claude"
    cli.write_text("#!/bin/sh\n", encoding="utf-8")
    node = tmp_path / "node"
    node.write_text("#!/bin/sh\n", encoding="utf-8")
    monkeypatch.setattr(runner.shutil, "which", lambda name: str(cli) if name == "claude" else None)
    assert runner.node_bin(make_settings("claude")) == str(node.resolve())


def test_node_bin_falls_back_when_store_unreadable(monkeypatch: pytest.MonkeyPatch) -> None:
    def denied(self: Path) -> bool:
        raise PermissionError(13, "Permission denied", str(self))

    monkeypatch.setattr(Path, "exists", denied)
    monkeypatch.setattr(runner.shutil, "which", lambda name: "/usr/bin/node" if name == "node" else None)
    assert runner.node_bin(make_settings("claude")) == "/usr/bin/node"


def test_node_bin_bare_name_without_node(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    cli = tmp_path / "claude"
    cli.write_text("#!/bin/sh\n", encoding="utf-8")
    monkeypatch.setattr(runner.shutil, "which", lambda name: str(cli) if name == "claude" else None)
    assert runner.node_bin(make_settings("claude")) == "node"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
