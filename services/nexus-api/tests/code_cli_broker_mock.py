# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/code_cli_broker_mock.py
# Responsibility:   Implements code_cli_broker_mock.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Mock brokera Code CLI dla testów funkcji, które uruchamiają profile ``nexus/*``.

Mock słucha na gnieździe UNIX w wątku, sprawdza żądanie tak jak broker (``code_cli_broker.parse_request``)
i zamiast launchera uruchamia wskazany program z argumentami żądania. Program dostaje profil w zmiennej
``DANACO_PROFILE``, a odpowiedź ma postać odpowiedzi brokera.
"""

from __future__ import annotations

import json
import shutil
import socketserver
import subprocess
import sys
import tempfile
import threading
from pathlib import Path
from typing import TYPE_CHECKING

from nexus import code_cli_broker

if TYPE_CHECKING:
    from nexus.config import Settings

SOCKET_NAME = "socket"
_SERVERS: list[socketserver.BaseServer] = []


def _handler(program: str) -> type[socketserver.StreamRequestHandler]:
    class Handler(socketserver.StreamRequestHandler):
        def handle(self) -> None:
            raw = self.rfile.read()
            try:
                profile, arguments, stdin, timeout = code_cli_broker.parse_request(json.loads(raw.decode()))
            except ValueError as error:
                response = {"code": code_cli_broker.EXIT_REFUSED, "stdout": "", "stderr": f"broker: {error}"}
            else:
                result = subprocess.run(
                    [program, *arguments],
                    input=stdin or "",
                    capture_output=True,
                    text=True,
                    env={"PATH": "/usr/bin:/bin", "DANACO_PROFILE": profile},
                    timeout=timeout,
                    check=False,
                )
                response = {"code": result.returncode, "stdout": result.stdout, "stderr": result.stderr}
            self.wfile.write(json.dumps(response).encode())

    return Handler


def start_broker(program: Path | str | None = None) -> Path:
    """Uruchamia mock brokera z ``program`` zamiast launchera i zwraca ścieżkę gniazda.

    Katalog gniazda leży w krótkim katalogu tymczasowym, bo ścieżka gniazda UNIX ma limit 108 bajtów.
    """
    socket_path = Path(tempfile.mkdtemp(prefix="ccb-")) / SOCKET_NAME
    server = socketserver.ThreadingUnixStreamServer(
        str(socket_path), _handler(str(program or sys.executable))
    )
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True).start()
    _SERVERS.append(server)
    return socket_path


def stop_brokers() -> None:
    """Zatrzymuje mocki brokera i usuwa ich gniazda."""
    while _SERVERS:
        server = _SERVERS.pop()
        server.shutdown()
        server.server_close()
        path = Path(str(server.server_address))
        shutil.rmtree(path.parent, ignore_errors=True)


def use_engine_program(settings: Settings, program: Path | str) -> None:
    """Przestawia ``settings`` na mock brokera, który uruchamia ``program`` jako program Claude Code."""
    settings.code_cli_socket = start_broker(program)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
