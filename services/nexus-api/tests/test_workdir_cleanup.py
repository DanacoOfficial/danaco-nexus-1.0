# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_workdir_cleanup.py
# Responsibility:   Implements test_workdir_cleanup.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tests of nexus.workdir_cleanup."""

from __future__ import annotations

import logging
import os
import socket
import tempfile
import time
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path

import pytest

from nexus import workdir_cleanup
from nexus.tree_removal import remove_tree
from nexus.workdir_cleanup import cleanup_default, cleanup_tmp_dir, default_tmp_dir, probe_socket

DAY = 24 * 3600
not_root = pytest.mark.skipif(os.geteuid() == 0, reason="mode bits do not restrict root")


@pytest.fixture
def base() -> Iterator[Path]:
    directory = Path(tempfile.mkdtemp(prefix="nx", dir="/tmp"))
    yield directory
    os.chmod(directory, 0o700)
    remove_tree(directory)


def age(path: Path, seconds: float) -> None:
    stamp = time.time() - seconds
    os.utime(path, (stamp, stamp), follow_symlinks=False)


def stale_socket(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    holder = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    holder.bind(str(path))
    holder.close()


@pytest.fixture
def listeners() -> Iterator[list[socket.socket]]:
    opened: list[socket.socket] = []
    yield opened
    for item in opened:
        item.close()


def live_socket(path: Path, listeners: list[socket.socket]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    server.bind(str(path))
    server.listen(4)
    listeners.append(server)


def test_removes_old_run_directories_only(base: Path) -> None:
    old = base / "run_old"
    fresh = base / "run_fresh"
    other = base / "other_old"
    for path in (old, fresh, other):
        (path / "sub").mkdir(parents=True)
        (path / "sub" / "file").write_text("x", encoding="utf-8")
    for path in (old, old / "sub", old / "sub" / "file", other):
        age(path, 2 * DAY)
    report = cleanup_tmp_dir(base)
    assert report.removed == [str(old)]
    assert report.failed == []
    assert not old.exists()
    assert fresh.exists()
    assert other.exists()


@not_root
def test_removes_old_run_directory_with_locked_modes(base: Path) -> None:
    run = base / "run_locked"
    inner = run / "inner"
    inner.mkdir(parents=True)
    (inner / "file").write_text("x", encoding="utf-8")
    os.chmod(inner, 0o2070)
    age(run, 2 * DAY)
    age(inner, 2 * DAY)
    assert cleanup_tmp_dir(base).failed == []
    assert not run.exists()


def test_removes_old_telemetry_files_and_keeps_others(base: Path) -> None:
    names = ["mat-debug-123.log", ":memory:.ses", ".ses", "mat-debug-9.log", "unrelated.dat", "notes.log"]
    for name in names:
        (base / name).write_text("x", encoding="utf-8")
    age(base / "mat-debug-123.log", 2 * DAY)
    age(base / ":memory:.ses", 2 * DAY)
    age(base / ".ses", 2 * DAY)
    age(base / "unrelated.dat", 2 * DAY)
    age(base / "notes.log", 2 * DAY)
    cleanup_tmp_dir(base)
    assert sorted(path.name for path in base.iterdir()) == ["mat-debug-9.log", "notes.log", "unrelated.dat"]


def test_removes_old_sandbox_etc_directories(base: Path) -> None:
    for name in ("nexus-etc-aaa", "sandbox-etc-bbb", "nexus-etc-new"):
        (base / name).mkdir()
        (base / name / "passwd").write_text("x", encoding="utf-8")
    for name in ("nexus-etc-aaa", "sandbox-etc-bbb"):
        age(base / name / "passwd", 2 * DAY)
        age(base / name, 2 * DAY)
    cleanup_tmp_dir(base)
    assert sorted(path.name for path in base.iterdir()) == ["nexus-etc-new"]


def test_keeps_directory_used_as_working_directory(base: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    run = base / "run_busy"
    run.mkdir()
    age(run, 2 * DAY)
    monkeypatch.chdir(run)
    assert cleanup_tmp_dir(base).removed == []
    monkeypatch.chdir(base)
    assert cleanup_tmp_dir(base).removed == [str(run)]


def test_keeps_old_file_open_in_this_process(base: Path) -> None:
    log = base / "mat-debug-1.log"
    log.write_text("x", encoding="utf-8")
    age(log, 2 * DAY)
    with log.open(encoding="utf-8"):
        assert cleanup_tmp_dir(base).removed == []
    assert cleanup_tmp_dir(base).removed == [str(log)]


def test_stale_and_live_sockets_in_cc_socks(base: Path, listeners: list[socket.socket]) -> None:
    stale = base / "cc-socks" / "a.sock"
    live = base / "cc-socks" / "b.sock"
    recent = base / "cc-socks" / "c.sock"
    stale_socket(stale)
    live_socket(live, listeners)
    stale_socket(recent)
    age(stale, 3600)
    age(live, 3600)
    report = cleanup_tmp_dir(base)
    assert report.removed == [str(stale)]
    assert live.exists()
    assert recent.exists()


def test_socket_holder_directories(base: Path, listeners: list[socket.socket]) -> None:
    mcp_holder, network_holder, browser_holder = (name for name, _ in workdir_cleanup.SOCKET_HOLDER_GLOBS)
    stale_dir = base / network_holder / "tmpaaa"
    live_dir = base / mcp_holder / "tmpbbb"
    browser_dir = base / browser_holder / "one"
    fresh_dir = base / mcp_holder / "tmpccc"
    stale_socket(stale_dir / "s.sock")
    (stale_dir / "relay.py").write_text("x", encoding="utf-8")
    live_socket(live_dir / "mcp.sock", listeners)
    stale_socket(browser_dir / "s.sock")
    stale_socket(fresh_dir / "mcp.sock")
    for directory in (stale_dir, live_dir, browser_dir):
        for entry in directory.iterdir():
            age(entry, 3600)
        age(directory, 3600)
    report = cleanup_tmp_dir(base)
    assert sorted(report.removed) == sorted([str(stale_dir), str(browser_dir)])
    assert live_dir.exists()
    assert fresh_dir.exists()


def test_links_are_not_followed(base: Path, tmp_path: Path) -> None:
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "keep.txt").write_text("keep", encoding="utf-8")
    age(outside, 2 * DAY)
    link = base / "run_link"
    link.symlink_to(outside, target_is_directory=True)
    age(link, 2 * DAY)
    holder = base / workdir_cleanup.SOCKET_HOLDER_GLOBS[1][0]
    holder.mkdir()
    (holder / "tmplink").symlink_to(outside, target_is_directory=True)
    age(holder / "tmplink", 3600)
    assert cleanup_tmp_dir(base).removed == []
    assert link.is_symlink()
    assert (outside / "keep.txt").read_text(encoding="utf-8") == "keep"


def test_is_idempotent_and_logs(base: Path, caplog: pytest.LogCaptureFixture) -> None:
    run = base / "run_old"
    run.mkdir()
    age(run, 2 * DAY)
    with caplog.at_level(logging.INFO, logger="nexus.workdir_cleanup"):
        first = cleanup_tmp_dir(base)
        second = cleanup_tmp_dir(base)
    assert first.removed == [str(run)]
    assert second.removed == [] and second.failed == []
    assert any("Removed" in record.getMessage() for record in caplog.records)


def test_max_age_is_configurable(base: Path) -> None:
    run = base / "run_hour"
    run.mkdir()
    age(run, 2 * 3600)
    assert cleanup_tmp_dir(base).removed == []
    assert cleanup_tmp_dir(base, max_age=timedelta(hours=1)).removed == [str(run)]


@not_root
def test_failure_is_reported_and_logged(base: Path, caplog: pytest.LogCaptureFixture) -> None:
    run = base / "run_stuck"
    run.mkdir()
    age(run, 2 * DAY)
    os.chmod(base, 0o500)
    try:
        with caplog.at_level(logging.WARNING, logger="nexus.workdir_cleanup"):
            report = cleanup_tmp_dir(base)
    finally:
        os.chmod(base, 0o700)
    assert report.failed == [str(run)]
    assert report.removed == []
    assert any("Could not remove" in record.getMessage() for record in caplog.records)


def test_refuses_root_and_missing_directory(tmp_path: Path) -> None:
    assert cleanup_tmp_dir("/").removed == []
    assert cleanup_tmp_dir(tmp_path / "missing").removed == []


def test_default_directory_comes_from_environment(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_TMP_DIR", str(tmp_path))
    assert default_tmp_dir() == tmp_path
    monkeypatch.setenv("DANACO_NEXUS_1_TMP_DIR", "")
    assert default_tmp_dir() == Path(tempfile.gettempdir())
    monkeypatch.delenv("DANACO_NEXUS_1_TMP_DIR")
    assert default_tmp_dir() == Path(tempfile.gettempdir())


def test_cleanup_default_counts_removed_entries(base: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("run_a", "run_b"):
        (base / name).mkdir()
        age(base / name, 2 * DAY)
    monkeypatch.setenv("DANACO_NEXUS_1_TMP_DIR", str(base))
    assert cleanup_default() == 2
    assert cleanup_default() == 0


def test_probe_socket_distinguishes_listener(base: Path, listeners: list[socket.socket]) -> None:
    live_socket(base / "l.sock", listeners)
    stale_socket(base / "s.sock")
    assert probe_socket(str(base / "l.sock")) is True
    assert probe_socket(str(base / "s.sock")) is False
    assert probe_socket(str(base / "missing.sock")) is False


def test_module_exposes_logger_name() -> None:
    assert workdir_cleanup.logger.name == "nexus.workdir_cleanup"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
