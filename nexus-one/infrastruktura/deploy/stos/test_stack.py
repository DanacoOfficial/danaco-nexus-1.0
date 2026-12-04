# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Tests of stack.sh (project names of the stage, migration of the former Polish-named project).

stack.sh runs from a copy in a temporary directory, and a stub `docker` first in PATH records every call
in a log file: the real docker is never called. Run: `pytest -q test_stack.py` in this directory.
"""

from __future__ import annotations

import os
import shutil
import stat
import subprocess
from pathlib import Path

import pytest

STACK = Path(__file__).with_name("stack.sh")

# Records the call; `ps` answers from FAKE_ALL (-a) or FAKE_RUNNING (project names with containers);
# `compose ... down` fails when FAKE_DOWN_FAILS is set; any other docker command is a test failure.
DOCKER_STUB = """\
#!/usr/bin/env bash
echo "$*" >>"$DOCKER_LOG"
case "$1" in
  ps)
    list="$FAKE_RUNNING"
    case "$2" in -a*) list="$FAKE_ALL" ;; esac
    for arg in "$@"; do
      project="${arg#label=com.docker.compose.project=}"
      [ "$project" = "$arg" ] && continue
      for name in $list; do [ "$name" = "$project" ] && echo "id-$project"; done
    done
    ;;
  compose)
    case " $* " in *" down "*) [ -z "${FAKE_DOWN_FAILS:-}" ] || exit 1 ;; esac
    ;;
  *) echo "unexpected docker command: $*" >&2; exit 99 ;;
esac
exit 0
"""

STAGES = [
    ("przedsionek", "przedsionek", "staging"),
    ("staging", "przedsionek", "staging"),
    ("produkcja", "produkcja", "production"),
    ("production", "produkcja", "production"),
]


class Sandbox:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.stack_dir = root / "stack"
        self.stack_dir.mkdir()
        shutil.copy(STACK, self.stack_dir / "stack.sh")
        for name in ("obrazy.env", "staging.env", "production.env", "compose.yaml"):
            (self.stack_dir / name).write_text("", encoding="utf-8")
        (root / "secrets").mkdir()
        bindir = root / "bin"
        bindir.mkdir()
        stub = bindir / "docker"
        stub.write_text(DOCKER_STUB, encoding="utf-8")
        stub.chmod(stub.stat().st_mode | stat.S_IXUSR)
        self.log = root / "docker.log"
        self.env = {
            "PATH": f"{bindir}:/usr/bin:/bin",
            "HOME": str(root),
            "DOCKER_LOG": str(self.log),
            "NEXUS_ONE_SECRETS_DIR": str(root / "secrets"),
            "FAKE_ALL": "",
            "FAKE_RUNNING": "",
        }
        assert shutil.which("docker", path=self.env["PATH"]) == str(stub)

    def run(self, *args: str, **env: str) -> subprocess.CompletedProcess:
        result = subprocess.run(
            ["/usr/bin/bash", str(self.stack_dir / "stack.sh"), *args],
            env={**self.env, **env},
            capture_output=True,
            text=True,
            check=False,
        )
        assert "-v" not in self.calls_tokens() and "--volumes" not in self.calls_tokens()
        return result

    def calls(self) -> list[str]:
        return self.log.read_text(encoding="utf-8").splitlines() if self.log.exists() else []

    def calls_tokens(self) -> list[str]:
        return [token for call in self.calls() for token in call.split()]

    def compose_calls(self) -> list[str]:
        return [call for call in self.calls() if call.startswith("compose ")]


@pytest.fixture()
def box(tmp_path: Path) -> Sandbox:
    return Sandbox(tmp_path)


@pytest.mark.parametrize(("given", "polish", "english"), STAGES)
def test_project_name_for_both_spellings(box: Sandbox, given: str, polish: str, english: str) -> None:
    result = box.run(given, "config")
    assert result.returncode == 0, result.stderr
    (call,) = box.compose_calls()
    assert call.startswith(f"compose -p nexus-one-{english} ")
    assert f"nexus-one-{polish}" not in call
    assert f"--env-file {box.stack_dir}/{english}.env" in call


@pytest.mark.parametrize(("given", "polish", "english"), STAGES)
def test_settings_file_falls_back_to_the_former_name(box: Sandbox, given: str, polish: str, english: str) -> None:
    (box.stack_dir / f"{english}.env").unlink()
    (box.stack_dir / f"{polish}.env").write_text("", encoding="utf-8")
    result = box.run(given, "config")
    assert result.returncode == 0, result.stderr
    (call,) = box.compose_calls()
    assert f"--env-file {box.stack_dir}/{polish}.env" in call


@pytest.mark.parametrize(("given", "polish", "english"), STAGES)
def test_secrets_file_prefers_the_stage_name_and_accepts_the_former_one(
    box: Sandbox, given: str, polish: str, english: str
) -> None:
    secrets = box.root / "secrets"
    (secrets / f"{polish}.env").write_text("", encoding="utf-8")
    assert box.run(given, "config").returncode == 0
    (call,) = box.compose_calls()
    assert f"--env-file {secrets}/{polish}.env" in call
    box.log.unlink()
    (secrets / f"{english}.env").write_text("", encoding="utf-8")
    assert box.run(given, "config").returncode == 0
    (call,) = box.compose_calls()
    assert f"--env-file {secrets}/{english}.env" in call


@pytest.mark.parametrize(("stage", "server_name"), [("staging", "przedsionek"), ("production", "produkcja")])
def test_shipped_settings_carry_the_canonical_stage_and_the_published_server_name(
    stage: str, server_name: str
) -> None:
    lines = (STACK.parent / f"{stage}.env").read_text(encoding="utf-8").splitlines()
    values = dict(line.split("=", 1) for line in lines if line and not line.startswith("#"))
    assert values["ETAP"] == stage
    assert values["SERVER_NAME"] == server_name


@pytest.mark.parametrize(("given", "polish", "english"), STAGES)
def test_up_without_legacy_project_does_not_down(box: Sandbox, given: str, polish: str, english: str) -> None:
    result = box.run(given, "up")
    assert result.returncode == 0, result.stderr
    assert "migrating" not in result.stderr
    assert not any(" down" in call for call in box.compose_calls())
    (call,) = box.compose_calls()
    assert call.startswith(f"compose -p nexus-one-{english} ") and " up -d --wait --remove-orphans" in call


@pytest.mark.parametrize(("given", "polish", "english"), STAGES)
def test_up_with_legacy_project_downs_it_first(box: Sandbox, given: str, polish: str, english: str) -> None:
    legacy = f"nexus-one-{polish}"
    result = box.run(given, "up", FAKE_ALL=legacy)
    assert result.returncode == 0, result.stderr
    assert f"migrating compose project {legacy} -> nexus-one-{english}" in result.stderr.splitlines()
    first, second = box.compose_calls()
    assert first == f"compose -p {legacy} down --remove-orphans"
    assert second.startswith(f"compose -p nexus-one-{english} ") and " up -d --wait" in second


def test_failed_migration_stops_before_up(box: Sandbox) -> None:
    result = box.run("produkcja", "up", FAKE_ALL="nexus-one-produkcja", FAKE_DOWN_FAILS="1")
    assert result.returncode != 0
    assert not any(" up " in call for call in box.compose_calls())


def test_stop_handles_legacy_only_when_it_has_containers(box: Sandbox) -> None:
    assert box.run("staging", "stop").returncode == 0
    assert [call.split()[2] for call in box.compose_calls()] == ["nexus-one-staging"]
    box.log.unlink()
    assert box.run("staging", "stop", FAKE_ALL="nexus-one-przedsionek").returncode == 0
    assert [call.split()[2] for call in box.compose_calls()] == ["nexus-one-przedsionek", "nexus-one-staging"]
    assert all(call.endswith(" stop") or " stop" in call for call in box.compose_calls())


def test_down_removes_both_projects_without_volumes(box: Sandbox) -> None:
    assert box.run("production", "down", FAKE_ALL="nexus-one-produkcja").returncode == 0
    legacy, current = box.compose_calls()
    assert legacy == "compose -p nexus-one-produkcja down --remove-orphans"
    assert current.startswith("compose -p nexus-one-production ") and current.endswith(" down")


def test_threats_uses_new_project_and_falls_back_to_legacy(box: Sandbox) -> None:
    assert box.run("produkcja", "threats", FAKE_RUNNING="nexus-one-production nexus-one-produkcja").returncode == 0
    assert box.compose_calls()[-1].startswith("compose -p nexus-one-production ")
    box.log.unlink()
    assert box.run("produkcja", "threats", FAKE_RUNNING="nexus-one-produkcja").returncode == 0
    assert box.compose_calls()[-1].startswith("compose -p nexus-one-produkcja ")
    assert box.compose_calls()[-1].endswith("exec -T update-server node dist/update-threats.js")


@pytest.mark.parametrize("given", ["", "stage", "prod", "Production", "nexus-one-staging"])
def test_unknown_stage_exits_2_without_docker(box: Sandbox, given: str) -> None:
    result = box.run(given, "up") if given else box.run()
    assert result.returncode == 2
    assert "przedsionek|staging|produkcja|production" in result.stderr
    assert box.calls() == []


def test_unknown_action_exits_2(box: Sandbox) -> None:
    result = box.run("staging", "restart")
    assert result.returncode == 2
    assert os.path.basename(str(STACK)) in result.stderr
