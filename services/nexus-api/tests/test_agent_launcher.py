# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_agent_launcher.py
# Responsibility:   Implements test_agent_launcher.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Agent Nexusa przez launcher: strumień brokera (``code_cli_broker``) i wywołanie z runnera."""

from __future__ import annotations

import json
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
from collections.abc import Iterator
from pathlib import Path

import pytest

from nexus import code_cli_broker
from nexus.agent import runner
from nexus.config import Settings

DATA = "/opt/test-project/environments/production/nexus/data"


def test_stream_header_accepts_agent_profile_in_data_directory() -> None:
    header = {"profile": "nexus/agent", "arguments": ["-p"], "cwd": DATA}
    assert code_cli_broker.parse_stream_header(header) == ("nexus/agent", ["-p"], DATA)


@pytest.mark.parametrize(
    ("header", "fragment"),
    [
        ({"profile": "nexus/quick-question", "cwd": DATA}, "nie jest dozwolony"),
        ({"profile": "operator-account/operator-account", "cwd": DATA}, "nie jest dozwolony"),
        ({"profile": "nexus/agent", "cwd": "/root"}, "poza katalogami"),
        ({"profile": "nexus/agent", "cwd": DATA + "/../../../../../../etc"}, "poza katalogami"),
        ({"profile": "nexus/agent", "cwd": "praca"}, "bezwzględną"),
        ({"profile": "nexus/agent", "cwd": DATA, "arguments": ["a\0b"]}, "NUL"),
    ],
)
def test_stream_header_is_refused(header: dict[str, object], fragment: str) -> None:
    with pytest.raises(code_cli_broker.RequestError, match=fragment):
        code_cli_broker.parse_stream_header(header)


@pytest.fixture
def socket_directory() -> Iterator[Path]:
    # Krótka ścieżka z mkdtemp: gniazdo uniksowe ma limit 107 bajtów (tmp_path bywa za długi).
    directory = Path(tempfile.mkdtemp(prefix="acs-"))
    yield directory
    shutil.rmtree(directory, ignore_errors=True)


def fake_stream_broker(lines: list[bytes], code: int, directory: Path) -> tuple[Path, list[bytes]]:
    """Gniazdo, które jak broker czyta nagłówek i wejście, a odsyła wiersze i wiersz końca z kodem."""
    socket_path = directory / "socket"
    server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    server.bind(str(socket_path))
    server.listen(1)
    received: list[bytes] = []

    def serve() -> None:
        connection, _ = server.accept()
        with connection, connection.makefile("rb") as stream:
            received.append(stream.readline())
            received.append(stream.readline())
            for line in lines:
                connection.sendall(line)
            connection.sendall(
                json.dumps({"type": code_cli_broker.STREAM_TRAILER_TYPE, "code": code}).encode() + b"\n"
            )
        server.close()

    threading.Thread(target=serve, daemon=True).start()
    return socket_path, received


def test_stream_client_relays_output_and_returns_launcher_code(socket_directory: Path) -> None:
    socket_path, received = fake_stream_broker([b'{"type":"result","result":"OK"}\n'], 3, socket_directory)
    result = subprocess.run(
        [sys.executable, "-I", code_cli_broker.__file__, "stream-client", "nexus/agent", DATA, "-p"],
        input=b'{"type":"user"}\n',
        capture_output=True,
        env={"PATH": "/usr/bin:/bin", code_cli_broker.STREAM_SOCKET_VARIABLE: str(socket_path)},
        timeout=30,
        check=False,
    )
    assert result.returncode == 3
    assert json.loads(received[0]) == {"profile": "nexus/agent", "arguments": ["-p"], "cwd": DATA}
    assert received[1] == b'{"type":"user"}\n'
    assert result.stdout == b'{"type":"result","result":"OK"}\n'


def test_command_via_launcher_has_no_program_prompt_files_or_tokens(tmp_path: Path) -> None:
    settings = Settings(data_dir=tmp_path / "data", agent_cli_socket=tmp_path / "agent.socket")
    command = [
        settings.claude_bin,
        "-p",
        "--system-prompt-file",
        "/praca/instrukcja.txt",
        "--append-system-prompt-file",
        "/praca/tryb.txt",
        "--mcp-config",
        "/praca/mcp.json",
        "--session-id",
        "s1",
    ]
    wrapped, environment = runner.command_via_launcher(settings, command, Path(DATA))
    assert wrapped[:6] == [
        sys.executable,
        "-I",
        str(Path(code_cli_broker.__file__).resolve()),
        "stream-client",
        "nexus/agent",
        DATA,
    ]
    assert wrapped[6:] == ["-p", "--mcp-config", "/praca/mcp.json", "--session-id", "s1"]
    assert environment[code_cli_broker.STREAM_SOCKET_VARIABLE] == str(tmp_path / "agent.socket")
    assert not {
        "CLAUDE_CODE_OAUTH_TOKEN",
        "ANTHROPIC_API_KEY",
        "ANTHROPIC_AUTH_TOKEN",
        "CLAUDE_CONFIG_DIR",
    } & set(environment)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
