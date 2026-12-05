# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_code_cli_profile.py
# Responsibility:   Implements test_code_cli_profile.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Profile Code CLI funkcji pomocniczych: broker (``nexus.code_cli_broker``) i jego klient w aplikacji."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest
from code_cli_broker_mock import start_broker, use_engine_program

from nexus import code_cli_broker, code_cli_profile, doctor
from nexus import model_short as model_krotki
from nexus.checks import code_cli_profiles
from nexus.code_cli_profile import ProfileError
from nexus.config import Settings

ECHO_PROGRAM = f"""#!{sys.executable}
import json, os, sys
data = {{"argv": sys.argv[1:], "profile": os.environ.get("DANACO_PROFILE"), "stdin": sys.stdin.read()}}
print(json.dumps({{"type": "result", "is_error": False, "result": json.dumps(data)}}))
"""


def echo_program(directory: Path) -> Path:
    program = directory / "engine-echo"
    program.write_text(ECHO_PROGRAM, encoding="utf-8")
    program.chmod(0o755)
    return program


def settings_for(tmp_path: Path, program: Path | None = None) -> Settings:
    settings = Settings(data_dir=tmp_path / "data", work_dir=tmp_path / "work")
    if program is not None:
        use_engine_program(settings, program)
    return settings


# --- broker -----------------------------------------------------------------------------------


def test_request_accepts_listed_profile() -> None:
    request = {"profile": "nexus/translator", "arguments": ["--", "x"], "stdin": "tekst", "timeout_s": 30}
    assert code_cli_broker.parse_request(request) == ("nexus/translator", ["--", "x"], "tekst", 30)


@pytest.mark.parametrize(
    ("request_data", "fragment"),
    [
        ([], "obiektem"),
        ({"profile": "operator-account/operator-account"}, "nie jest dozwolony"),
        ({"profile": "nexus/agent"}, "nie jest dozwolony"),
        ({"profile": "nexus/translator", "arguments": "--help"}, "listą tekstów"),
        ({"profile": "nexus/translator", "arguments": ["a\0b"]}, "NUL"),
        ({"profile": "nexus/translator", "arguments": ["a"] * 65}, "limit"),
        ({"profile": "nexus/translator", "stdin": 5}, "wejście"),
        ({"profile": "nexus/translator", "timeout_s": 0}, "limit czasu"),
        ({"profile": "nexus/translator", "timeout_s": True}, "limit czasu"),
        ({"profile": "nexus/translator", "timeout_s": 901}, "limit czasu"),
    ],
)
def test_request_is_refused(request_data: object, fragment: str) -> None:
    with pytest.raises(code_cli_broker.RequestError, match=fragment):
        code_cli_broker.parse_request(request_data)


def test_handle_refuses_invalid_json() -> None:
    response = code_cli_broker.handle(b"{nie json")
    assert response["code"] == code_cli_broker.EXIT_REFUSED and response["stdout"] == ""


def test_broker_runs_launcher_with_profile_and_minimal_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[dict[str, object]] = []

    def fake_run(command: list[str], **kwargs: object) -> subprocess.CompletedProcess[str]:
        calls.append({"command": command, **kwargs})
        return subprocess.CompletedProcess(command, 0, '{"result": "OK"}', "ostrzeżenie\n")

    monkeypatch.setattr(code_cli_broker.subprocess, "run", fake_run)
    raw = json.dumps(
        {"profile": "nexus/quick-question", "arguments": ["--", "pytanie"], "stdin": "x"}
    ).encode()
    response = code_cli_broker.handle(raw)
    assert response == {"code": 0, "stdout": '{"result": "OK"}', "stderr": "ostrzeżenie\n"}
    [call] = calls
    assert call["command"] == [
        code_cli_broker.LAUNCHER,
        "--profile",
        "nexus/quick-question",
        "--",
        "--",
        "pytanie",
    ]
    assert call["input"] == "x" and call["env"] == {"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8"}


def test_client_returns_engine_output_and_exit_code(tmp_path: Path) -> None:
    program = tmp_path / "engine-fail"
    program.write_text(
        f"#!{sys.executable}\nimport sys\nprint('wynik')\nsys.stderr.write('powód')\nsys.exit(3)\n"
    )
    program.chmod(0o755)
    socket_path = start_broker(program)
    result = subprocess.run(
        [sys.executable, "-I", str(code_cli_profile.BROKER_SCRIPT), "client", "nexus/translator", "--x"],
        input="",
        capture_output=True,
        text=True,
        env={"PATH": "/usr/bin:/bin", code_cli_broker.SOCKET_VARIABLE: str(socket_path)},
        check=False,
    )
    assert (result.returncode, result.stdout, result.stderr) == (3, "wynik\n", "powód")


def test_client_without_socket_reports_unavailable_broker(tmp_path: Path) -> None:
    missing = tmp_path / "missing-socket"
    result = subprocess.run(
        [sys.executable, "-I", str(code_cli_profile.BROKER_SCRIPT), "client", "nexus/translator"],
        input="",
        capture_output=True,
        text=True,
        env={"PATH": "/usr/bin:/bin", code_cli_broker.SOCKET_VARIABLE: str(missing)},
        check=False,
    )
    assert result.returncode == code_cli_broker.EXIT_UNAVAILABLE and "niedostępny" in result.stderr


# --- polecenie profilu ------------------------------------------------------------------------


def test_load_builds_broker_client_command(tmp_path: Path) -> None:
    socket_path = start_broker()
    command = code_cli_profile.load(str(socket_path), "nexus/account-checks")
    assert command.command("--", "x") == [
        sys.executable,
        "-I",
        str(code_cli_profile.BROKER_SCRIPT),
        "client",
        "nexus/account-checks",
        "--",
        "x",
    ]


def test_load_refuses_unknown_profile_and_missing_socket(tmp_path: Path) -> None:
    with pytest.raises(ProfileError, match="nie jest obsługiwany"):
        code_cli_profile.load(str(start_broker()), "nexus/nieznany")
    with pytest.raises(ProfileError, match="brak gniazda"):
        code_cli_profile.load(str(tmp_path / "missing"), "nexus/translator")


def test_environment_has_socket_and_no_token(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "klucz")
    monkeypatch.setenv("CLAUDE_CODE_OAUTH_TOKEN", "token")
    settings = settings_for(tmp_path)
    env = code_cli_profile.environment(settings, tmp_path / "work")
    assert env[code_cli_broker.SOCKET_VARIABLE] == str(settings.code_cli_socket)
    assert env["TMPDIR"] == str(tmp_path / "work")
    assert not {"ANTHROPIC_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CONFIG_DIR"} & set(env)


# --- funkcje ----------------------------------------------------------------------------------


def test_quick_question_runs_profile_through_broker(tmp_path: Path) -> None:
    settings = settings_for(tmp_path, echo_program(tmp_path))
    answer = json.loads(model_krotki.zapytaj(settings, "--help", tmp_path / "work"))
    assert answer["profile"] == "nexus/quick-question"
    assert answer["argv"] == ["--", "--help"]


def test_quick_question_without_broker_does_not_leak_paths(tmp_path: Path) -> None:
    settings = settings_for(tmp_path)
    settings.code_cli_socket = tmp_path / "missing-socket"

    def runner(*_: object) -> str:
        raise AssertionError("program Claude nie powinien wystartować")

    with pytest.raises(model_krotki.BladModelu) as error:
        model_krotki.zapytaj(settings, "pytanie", tmp_path / "work", runner)
    assert "missing-socket" not in str(error.value)


def test_doctor_online_check_uses_account_checks_profile(tmp_path: Path) -> None:
    settings = settings_for(tmp_path, echo_program(tmp_path))
    [check] = doctor.check_claude_online(settings)
    assert (check.name, check.ok) == ("claude online", True)
    assert "nexus/account-checks" in check.detail


def test_doctor_online_check_reports_missing_broker(tmp_path: Path) -> None:
    settings = settings_for(tmp_path)
    settings.code_cli_socket = tmp_path / "missing"
    [check] = doctor.check_claude_online(settings)
    assert not check.ok and "brak gniazda" in check.detail


def test_profiles_check_reports_each_profile(tmp_path: Path) -> None:
    settings = settings_for(tmp_path)
    assert [c.ok for c in code_cli_profiles.check_profiles(settings)] == [True, True, True]
    settings.code_cli_socket = tmp_path / "missing"
    results = code_cli_profiles.check_profiles(settings)
    assert [c.ok for c in results] == [False, False, False]
    assert {c.name for c in results} == {
        "profil Code CLI nexus/quick-question",
        "profil Code CLI nexus/translator",
        "profil Code CLI nexus/account-checks",
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
