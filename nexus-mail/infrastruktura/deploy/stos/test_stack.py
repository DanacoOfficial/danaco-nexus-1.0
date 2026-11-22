# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Tests of stack.sh (project names of the stage, migration of the former Polish-named project).

stack.sh runs from a copy in a temporary directory, and a stub `docker` first in PATH records every call
in a log file: the real docker is never called. uprawnienia-sekretow.sh is replaced by a no-op, so the
secrets of a real stage are never touched. Run: `pytest -q test_stack.py` in this directory.
"""

from __future__ import annotations

import shutil
import stat
import subprocess
from pathlib import Path

import pytest

STACK = Path(__file__).with_name("stack.sh")

# Records the call; `ps` answers from FAKE_ALL (project names with containers); `compose ... down` fails
# when FAKE_DOWN_FAILS is set; any other docker command is a test failure.
DOCKER_STUB = """\
#!/usr/bin/env bash
echo "$*" >>"$DOCKER_LOG"
case "$1" in
  ps)
    for arg in "$@"; do
      project="${arg#label=com.docker.compose.project=}"
      [ "$project" = "$arg" ] && continue
      for name in $FAKE_ALL; do [ "$name" = "$project" ] && echo "id-$project"; done
    done
    ;;
  compose)
    case " $* " in *" down "*) [ -z "${FAKE_DOWN_FAILS:-}" ] || exit 1 ;; esac
    ;;
  *) echo "unexpected docker command: $*" >&2; exit 99 ;;
esac
exit 0
"""

# (argument, Polish stage, English stage, overlay)
STAGES = [
    ("przedsionek", "przedsionek", "staging", "compose.host-staging.yaml"),
    ("staging", "przedsionek", "staging", "compose.host-staging.yaml"),
    ("produkcja", "produkcja", "production", "compose.host-mail.yaml"),
    ("production", "produkcja", "production", "compose.host-mail.yaml"),
]


class Sandbox:
    def __init__(self, root: Path) -> None:
        self.root = root
        # stack.sh reads the Compose files from ../../compose relative to its own directory.
        self.stack_dir = root / "deploy" / "stack"
        self.stack_dir.mkdir(parents=True)
        (root / "compose").mkdir()
        shutil.copy(STACK, self.stack_dir / "stack.sh")
        (self.stack_dir / "obrazy.env").write_text("", encoding="utf-8")
        (self.stack_dir / "uprawnienia-sekretow.sh").write_text("exit 0\n", encoding="utf-8")
        (root / "secrets").mkdir()
        for stage in ("staging", "production"):
            (self.stack_dir / f"{stage}.env").write_text(f"SECRETS_DIR={root}/secrets\n", encoding="utf-8")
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
            "FAKE_ALL": "",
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


@pytest.mark.parametrize(("given", "polish", "english", "overlay"), STAGES)
def test_project_name_for_both_spellings(box: Sandbox, given: str, polish: str, english: str, overlay: str) -> None:
    result = box.run(given, "config")
    assert result.returncode == 0, result.stderr
    (call,) = box.compose_calls()
    assert call.startswith(f"compose -p nexus-mail-{english} ")
    assert f"nexus-mail-{polish}" not in call
    assert f"{box.root}/compose/{overlay}" in call
    assert f"--env-file {box.stack_dir}/{english}.env" in call


@pytest.mark.parametrize(("given", "polish", "english", "overlay"), STAGES)
def test_settings_file_falls_back_to_the_former_name(
    box: Sandbox, given: str, polish: str, english: str, overlay: str
) -> None:
    (box.stack_dir / f"{english}.env").unlink()
    (box.stack_dir / f"{polish}.env").write_text(f"SECRETS_DIR={box.root}/secrets\n", encoding="utf-8")
    result = box.run(given, "config")
    assert result.returncode == 0, result.stderr
    (call,) = box.compose_calls()
    assert f"--env-file {box.stack_dir}/{polish}.env" in call


@pytest.mark.parametrize(("stage", "overlays"), [
    ("staging", ["compose.host-assistant.yaml"]),
    ("production", ["compose.host-assistant.yaml", "compose.host-mail-assistant.yaml"]),
])
def test_assistant_overlays_follow_the_stage(box: Sandbox, stage: str, overlays: list[str]) -> None:
    (box.stack_dir / f"{stage}.env").write_text(
        f"SECRETS_DIR={box.root}/secrets\nNEXUS_API_URL=https://nexus.example\n", encoding="utf-8"
    )
    result = box.run(stage, "config")
    assert result.returncode == 0, result.stderr
    (call,) = box.compose_calls()
    files = [token.rsplit("/", 1)[-1] for token in call.split() if token.endswith(".yaml")]
    assert files[-len(overlays):] == overlays
    assert ("compose.host-mail-assistant.yaml" in files) == (stage == "production")


@pytest.mark.parametrize("stage", ["staging", "production"])
def test_shipped_settings_carry_the_canonical_stage(stage: str) -> None:
    lines = (STACK.parent / f"{stage}.env").read_text(encoding="utf-8").splitlines()
    values = dict(line.split("=", 1) for line in lines if line and not line.startswith("#") and "=" in line)
    assert values["ETAP"] == stage


@pytest.mark.parametrize(("given", "polish", "english", "overlay"), STAGES)
def test_up_without_legacy_project_does_not_down(box: Sandbox, given: str, polish: str, english: str, overlay: str) -> None:
    result = box.run(given, "up")
    assert result.returncode == 0, result.stderr
    assert "migrating" not in result.stderr
    (call,) = box.compose_calls()
    assert call.startswith(f"compose -p nexus-mail-{english} ") and " up -d --wait --remove-orphans" in call
    assert not any(" down" in compose_call for compose_call in box.compose_calls())


@pytest.mark.parametrize(("given", "polish", "english", "overlay"), STAGES)
def test_up_with_legacy_project_downs_it_first(box: Sandbox, given: str, polish: str, english: str, overlay: str) -> None:
    legacy = f"nexus-mail-{polish}"
    result = box.run(given, "up", FAKE_ALL=legacy)
    assert result.returncode == 0, result.stderr
    assert f"migrating compose project {legacy} -> nexus-mail-{english}" in result.stderr.splitlines()
    first, second = box.compose_calls()
    assert first == f"compose -p {legacy} down --remove-orphans"
    assert second.startswith(f"compose -p nexus-mail-{english} ") and " up -d --wait" in second


def test_legacy_project_of_the_other_stage_is_ignored(box: Sandbox) -> None:
    result = box.run("produkcja", "up", FAKE_ALL="nexus-mail-przedsionek")
    assert result.returncode == 0, result.stderr
    assert not any(" down" in call for call in box.compose_calls())


def test_failed_migration_stops_before_up(box: Sandbox) -> None:
    result = box.run("produkcja", "up", FAKE_ALL="nexus-mail-produkcja", FAKE_DOWN_FAILS="1")
    assert result.returncode != 0
    assert not any(" up " in call for call in box.compose_calls())


def test_stop_handles_legacy_only_when_it_has_containers(box: Sandbox) -> None:
    assert box.run("staging", "stop").returncode == 0
    assert [call.split()[2] for call in box.compose_calls()] == ["nexus-mail-staging"]
    box.log.unlink()
    assert box.run("staging", "stop", FAKE_ALL="nexus-mail-przedsionek").returncode == 0
    assert [call.split()[2] for call in box.compose_calls()] == ["nexus-mail-przedsionek", "nexus-mail-staging"]
    assert all(call.endswith(" stop") for call in box.compose_calls())


def test_down_removes_both_projects_without_volumes(box: Sandbox) -> None:
    assert box.run("production", "down", FAKE_ALL="nexus-mail-produkcja").returncode == 0
    legacy, current = box.compose_calls()
    assert legacy == "compose -p nexus-mail-produkcja down --remove-orphans"
    assert current.startswith("compose -p nexus-mail-production ") and current.endswith(" down")


def test_ps_uses_the_new_project(box: Sandbox) -> None:
    assert box.run("przedsionek", "ps", FAKE_ALL="nexus-mail-przedsionek").returncode == 0
    (call,) = box.compose_calls()
    assert call.startswith("compose -p nexus-mail-staging ") and call.endswith(" ps")


@pytest.mark.parametrize("given", ["", "stage", "prod", "Production", "nexus-mail-staging"])
def test_unknown_stage_exits_2_without_docker(box: Sandbox, given: str) -> None:
    result = box.run(given, "up") if given else box.run()
    assert result.returncode == 2
    assert "przedsionek|staging|produkcja|production" in result.stderr
    assert box.calls() == []


def test_unknown_action_exits_2(box: Sandbox) -> None:
    assert box.run("staging", "restart").returncode == 2
