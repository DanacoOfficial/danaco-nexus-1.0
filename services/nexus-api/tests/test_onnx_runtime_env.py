# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_onnx_runtime_env.py
# Responsibility:   Implements test_onnx_runtime_env.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tests of nexus.onnx_runtime_env."""

from __future__ import annotations

import importlib
import os
import subprocess
import sys
from pathlib import Path

import pytest

from nexus import onnx_runtime_env

VARIABLE = "ORT_DISABLE_TELEMETRY"


@pytest.fixture
def unset_variable(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    monkeypatch.setenv(VARIABLE, "placeholder")
    monkeypatch.delenv(VARIABLE)
    return monkeypatch


def test_import_disables_telemetry(unset_variable: pytest.MonkeyPatch) -> None:
    importlib.reload(onnx_runtime_env)
    assert onnx_runtime_env.os.environ[VARIABLE] == "1"


def test_existing_value_is_kept(unset_variable: pytest.MonkeyPatch) -> None:
    unset_variable.setenv(VARIABLE, "0")
    onnx_runtime_env.apply()
    assert onnx_runtime_env.os.environ[VARIABLE] == "0"


def test_apply_is_idempotent(unset_variable: pytest.MonkeyPatch) -> None:
    onnx_runtime_env.apply()
    onnx_runtime_env.apply()
    assert onnx_runtime_env.os.environ[VARIABLE] == "1"


def test_package_import_disables_telemetry_in_a_fresh_process() -> None:
    environment = {key: value for key, value in os.environ.items() if key != VARIABLE}
    code = f"import nexus, os; print(os.environ.get('{VARIABLE}'))"
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=Path(__file__).resolve().parent.parent,
        env=environment,
        capture_output=True,
        text=True,
        check=True,
    )
    assert result.stdout.strip() == "1"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
