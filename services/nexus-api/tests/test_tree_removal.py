# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_tree_removal.py
# Responsibility:   Implements test_tree_removal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tests of nexus.tree_removal."""

from __future__ import annotations

import os
import stat
from pathlib import Path

import pytest

from nexus.tree_removal import remove_or_raise, remove_tree, unlock_directory, unlock_tree

not_root = pytest.mark.skipif(os.geteuid() == 0, reason="mode bits do not restrict root")


def build_tree(root: Path) -> Path:
    deep = root / "a" / "b"
    deep.mkdir(parents=True)
    (deep / "file.txt").write_text("x", encoding="utf-8")
    (root / "a" / "top.txt").write_text("y", encoding="utf-8")
    return deep


@not_root
@pytest.mark.parametrize("mode", [0o000, 0o070, 0o2070, 0o500])
def test_removes_tree_with_locked_directories(tmp_path: Path, mode: int) -> None:
    root = tmp_path / "run_x"
    deep = build_tree(root)
    os.chmod(deep, mode)
    os.chmod(root / "a", mode)
    assert remove_tree(root) == []
    assert not root.exists()


@not_root
def test_unlock_directory_restores_access_and_keeps_group_bits(tmp_path: Path) -> None:
    directory = tmp_path / "locked"
    directory.mkdir()
    os.chmod(directory, 0o2070)
    assert unlock_directory(directory) is True
    mode = stat.S_IMODE(os.stat(directory).st_mode)
    assert mode & 0o700 == 0o700
    assert mode & 0o070 == 0o070
    assert os.access(directory, os.R_OK | os.W_OK | os.X_OK)


def test_unlock_directory_ignores_missing_files_and_links(tmp_path: Path) -> None:
    target = tmp_path / "target"
    target.mkdir()
    os.chmod(target, 0o755)
    link = tmp_path / "link"
    link.symlink_to(target)
    plain = tmp_path / "plain.txt"
    plain.write_text("x", encoding="utf-8")
    assert unlock_directory(tmp_path / "missing") is False
    assert unlock_directory(link) is False
    assert unlock_directory(plain) is False
    assert stat.S_IMODE(os.stat(target).st_mode) == 0o755


@not_root
def test_unlock_tree_does_not_change_directories_behind_links(tmp_path: Path) -> None:
    outside = tmp_path / "outside"
    outside.mkdir()
    os.chmod(outside, 0o500)
    root = tmp_path / "root"
    root.mkdir()
    (root / "link").symlink_to(outside)
    unlock_tree(root)
    assert stat.S_IMODE(os.stat(outside).st_mode) == 0o500
    os.chmod(outside, 0o700)


def test_links_are_removed_and_never_followed(tmp_path: Path) -> None:
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "keep.txt").write_text("keep", encoding="utf-8")
    root = tmp_path / "root"
    root.mkdir()
    (root / "link").symlink_to(outside, target_is_directory=True)
    assert remove_tree(root) == []
    assert not root.exists()
    assert (outside / "keep.txt").read_text(encoding="utf-8") == "keep"


def test_link_given_as_path_is_removed_without_touching_target(tmp_path: Path) -> None:
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "keep.txt").write_text("keep", encoding="utf-8")
    link = tmp_path / "link"
    link.symlink_to(outside, target_is_directory=True)
    assert remove_tree(link) == []
    assert not link.is_symlink()
    assert (outside / "keep.txt").exists()


def test_missing_path_is_success_and_removal_is_idempotent(tmp_path: Path) -> None:
    root = tmp_path / "root"
    build_tree(root)
    assert remove_tree(root) == []
    assert remove_tree(root) == []
    assert remove_tree(tmp_path / "never_existed") == []


def test_plain_file_is_removed(tmp_path: Path) -> None:
    file = tmp_path / "file.txt"
    file.write_text("x", encoding="utf-8")
    assert remove_tree(file) == []
    assert not file.exists()


@not_root
def test_reports_paths_that_cannot_be_removed(tmp_path: Path) -> None:
    protected = tmp_path / "protected"
    child = protected / "child"
    child.mkdir(parents=True)
    (child / "file.txt").write_text("x", encoding="utf-8")
    os.chmod(protected, 0o500)
    try:
        failed = remove_tree(child)
        assert failed == [str(child)]
        assert child.exists()
    finally:
        os.chmod(protected, 0o700)


def test_remove_or_raise_removes_tree(tmp_path: Path) -> None:
    root = tmp_path / "root"
    build_tree(root)
    remove_or_raise(root)
    assert not root.exists()


@not_root
def test_remove_or_raise_names_the_path_left_behind(tmp_path: Path) -> None:
    protected = tmp_path / "protected"
    child = protected / "child"
    child.mkdir(parents=True)
    os.chmod(protected, 0o500)
    try:
        with pytest.raises(OSError, match="child"):
            remove_or_raise(child)
    finally:
        os.chmod(protected, 0o700)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
