# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Tests of zaloz-etap.sh --sprawdz (stage names, report of missing secrets, no change on disk).

The script runs from a copy in a temporary directory with stage settings that point SECRETS_DIR and DATA_DIR
into that directory; uprawnienia-sekretow.sh is replaced by a no-op, so no real secret is read or written.
Run: `pytest -q test_create_stage.py` in this directory.
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

import pytest

SCRIPT = Path(__file__).with_name("zaloz-etap.sh")


@pytest.fixture
def stage_dir(tmp_path: Path) -> Path:
    here = tmp_path / "stos"
    here.mkdir()
    shutil.copy(SCRIPT, here / "zaloz-etap.sh")
    (here / "uprawnienia-sekretow.sh").write_text("exit 0\n", encoding="utf-8")
    for stage, port in (("production", 8915), ("staging", 8905)):
        (here / f"{stage}.env").write_text(
            f"SECRETS_DIR={tmp_path}/secrets-{stage}\nDATA_DIR={tmp_path}/data-{stage}\n"
            f"PORT_POSTGRES={port}\nPORT_VALKEY={port + 1}\n",
            encoding="utf-8",
        )
    return here


def check(stage_dir: Path, *args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["bash", str(stage_dir / "zaloz-etap.sh"), *args, "--sprawdz"],
        capture_output=True,
        text=True,
        check=False,
    )


@pytest.mark.parametrize(("canonical", "former"), [("production", "produkcja"), ("staging", "przedsionek")])
def test_former_stage_name_reads_the_same_settings(stage_dir: Path, canonical: str, former: str) -> None:
    expected = check(stage_dir, canonical)
    result = check(stage_dir, former)
    assert result.returncode == expected.returncode == 1, result.stderr
    assert result.stdout == expected.stdout
    assert "would create: postgres_password" in result.stdout


def test_check_lists_missing_secrets_and_creates_nothing(stage_dir: Path) -> None:
    result = check(stage_dir, "production")
    assert "MISSING: home_app_key" in result.stdout
    assert "MISSING: platform-owners.env" in result.stdout
    assert "would create: mail_token_signing_key" in result.stdout
    assert not (stage_dir.parent / "secrets-production").exists()
    assert not (stage_dir.parent / "data-production").exists()


def test_unknown_stage_exits_2(stage_dir: Path) -> None:
    result = check(stage_dir, "prod")
    assert result.returncode == 2
    assert "production|staging" in result.stderr
