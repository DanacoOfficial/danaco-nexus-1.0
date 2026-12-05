# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_occ_broker.py
# Responsibility:   Implements test_occ_broker.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Broker occ Nextcloud (``nexus.occ_broker``) i jego użycie w ``chmura_konta.occ_uslugi``."""

from __future__ import annotations

import asyncio
import io
import json
import shutil
import socketserver
import sys
import tempfile
import threading
from collections.abc import Iterator
from pathlib import Path

import pytest

from nexus import cloud_accounts as chmura_konta
from nexus import occ_broker
from nexus.config import Settings

OCC_SCRIPT = f"""#!{sys.executable}
import json, os, sys
e = os.environ
print(
    json.dumps(
        {{"argv": sys.argv[1:], "pass": e.get("OC_PASS"), "dir": e.get("DANACO_NEXUS_1_CLOUD_DIRECTORY")}}
    )
)
"""


def occ_script(directory: Path) -> Path:
    script = directory / "occ.sh"
    script.write_text(OCC_SCRIPT, encoding="utf-8")
    script.chmod(0o755)
    return script


@pytest.fixture
def socket_directory() -> Iterator[Path]:
    # Krótka ścieżka z mkdtemp: gniazdo uniksowe ma limit 107 bajtów (tmp_path bywa za długi).
    directory = Path(tempfile.mkdtemp(prefix="occ-"))
    yield directory
    shutil.rmtree(directory, ignore_errors=True)


def start_occ_broker(script: Path, monkeypatch: pytest.MonkeyPatch, directory: Path) -> Path:
    """Serwer gniazda, który dla każdego połączenia wywołuje ``occ_broker.serve`` jak jednostka systemd."""
    monkeypatch.setenv("DANACO_NEXUS_1_CLOUD_DIRECTORY", "/etap/nextcloud")

    class Handler(socketserver.StreamRequestHandler):
        def handle(self) -> None:
            raw = self.rfile.read()
            stdin, stdout = io.TextIOWrapper(io.BytesIO(raw)), io.TextIOWrapper(io.BytesIO())
            with monkeypatch.context() as patch:
                patch.setattr(sys, "stdin", stdin)
                patch.setattr(sys, "stdout", stdout)
                occ_broker.serve(str(script))
                stdout.flush()
                self.wfile.write(stdout.buffer.getvalue())

    socket_path = directory / "socket"
    server = socketserver.ThreadingUnixStreamServer(str(socket_path), Handler)
    threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True).start()
    return socket_path


def test_request_accepts_listed_command_and_password() -> None:
    request = {"arguments": ["user:add", "--password-from-env", "k1"], "environment": {"OC_PASS": "x"}}
    assert occ_broker.parse_request(request) == (["user:add", "--password-from-env", "k1"], {"OC_PASS": "x"})


@pytest.mark.parametrize(
    ("request_data", "fragment"),
    [
        ([], "obiektem"),
        ({"arguments": []}, "niepustą"),
        ({"arguments": ["maintenance:mode", "--on"]}, "nie jest dozwolone"),
        ({"arguments": ["config:system:set", "x"]}, "nie jest dozwolone"),
        ({"arguments": ["user:add", "a\0b"]}, "NUL"),
        ({"arguments": ["user:add"] * 17}, "limit"),
        ({"arguments": ["user:add"], "environment": {"LD_PRELOAD": "/x.so"}}, "spoza listy"),
        ({"arguments": ["user:add"], "environment": {"OC_PASS": 1}}, "spoza listy"),
    ],
)
def test_request_is_refused(request_data: object, fragment: str) -> None:
    with pytest.raises(occ_broker.RequestError, match=fragment):
        occ_broker.parse_request(request_data)


def test_call_runs_occ_with_stage_settings(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, socket_directory: Path
) -> None:
    socket_path = start_occ_broker(occ_script(tmp_path), monkeypatch, socket_directory)
    code, output = occ_broker.call(str(socket_path), ["user:auth-tokens:list", "k1"], {"OC_PASS": "tajne"})
    assert code == 0
    assert json.loads(output) == {
        "argv": ["user:auth-tokens:list", "k1"],
        "pass": "tajne",
        "dir": "/etap/nextcloud",
    }


def test_call_refuses_command_outside_list(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, socket_directory: Path
) -> None:
    socket_path = start_occ_broker(occ_script(tmp_path), monkeypatch, socket_directory)
    code, output = occ_broker.call(str(socket_path), ["app:disable", "files"], {})
    assert code == occ_broker.EXIT_REFUSED and "nie jest dozwolone" in output


def test_call_without_socket_reports_unavailable_broker(tmp_path: Path) -> None:
    code, output = occ_broker.call(str(tmp_path / "missing"), ["user:add", "k1"], {})
    assert code == occ_broker.EXIT_UNAVAILABLE and "niedostępny" in output


def test_service_occ_uses_broker_socket(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, socket_directory: Path
) -> None:
    socket_path = start_occ_broker(occ_script(tmp_path), monkeypatch, socket_directory)
    settings = Settings(data_dir=tmp_path / "data", chmura_occ_socket=socket_path)
    code, output = asyncio.run(chmura_konta.occ_uslugi(settings)(["user:setting", "k1"], {}))
    assert code == 0 and json.loads(output)["argv"] == ["user:setting", "k1"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
