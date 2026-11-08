"""Tests of nexus.onnx_runtime_env."""

from __future__ import annotations

import importlib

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
