# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/occ_broker.py
# Responsibility:   Implements occ_broker.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Broker ``occ`` Nextcloud: polecenia kont chmury z usług Nexusa bez sudo.

Usługi Nexusa działają na koncie agenta z ``NoNewPrivileges=true``, a ``occ`` musi działać jako konto
danych Nextcloud (``occ.sh`` przechodzi na nie przez sudo). Jednostka ``danaco-nexus-occ-<etap>@.service``
(gniazdo ``danaco-nexus-occ-<etap>.socket``, ``Accept=yes``) działa na koncie danych z katalogiem etapu
ustawionym w jednostce i uruchamia ten plik w trybie ``serve`` dla każdego połączenia. Broker przyjmuje
wyłącznie polecenia z ``COMMANDS`` i zmienną ``OC_PASS``. Plik używa tylko biblioteki standardowej.
"""

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
from typing import Any

COMMANDS = frozenset(
    {
        "user:add",
        "user:delete",
        "user:resetpassword",
        "user:setting",
        "user:auth-tokens:add",
        "user:auth-tokens:list",
        "user:auth-tokens:delete",
    }
)
ENVIRONMENT = frozenset({"OC_PASS"})
STAGE_VARIABLES = (
    "DANACO_NEXUS_1_CLOUD_ACCOUNT",
    "DANACO_NEXUS_1_CLOUD_DIRECTORY",
    "DANACO_NEXUS_1_CLOUD_PHP_INI",
    "DANACO_NEXUS_1_CLOUD_TMP",
    "DANACO_NEXUS_1_FRANKENPHP",
)
MAX_REQUEST_BYTES = 64 * 1024
MAX_ARGUMENTS = 16
TIMEOUT_S = 120
EXIT_REFUSED = 2
EXIT_UNAVAILABLE = 70


class RequestError(ValueError):
    """Żądanie klienta nie spełnia warunków brokera."""


def parse_request(data: Any) -> tuple[list[str], dict[str, str]]:
    """Zwraca argumenty i zmienne ``occ`` z żądania albo zgłasza ``RequestError``."""
    if not isinstance(data, dict):
        raise RequestError("żądanie nie jest obiektem JSON")
    arguments = data.get("arguments")
    if not isinstance(arguments, list) or not arguments or not all(isinstance(a, str) for a in arguments):
        raise RequestError("argumenty nie są niepustą listą tekstów")
    if arguments[0] not in COMMANDS:
        raise RequestError(f"polecenie occ {arguments[0]!r} nie jest dozwolone")
    if len(arguments) > MAX_ARGUMENTS or any("\0" in a for a in arguments):
        raise RequestError("argumenty przekraczają limit albo zawierają znak NUL")
    environment = data.get("environment", {})
    if not isinstance(environment, dict) or not all(
        k in ENVIRONMENT and isinstance(v, str) and "\0" not in v for k, v in environment.items()
    ):
        raise RequestError("zmienne środowiska spoza listy dozwolonych")
    return arguments, environment


def run_occ(script: str, arguments: list[str], environment: dict[str, str]) -> dict[str, Any]:
    """Uruchamia ``occ.sh`` z ustawieniami etapu z jednostki i zwraca kod wyjścia i wyjście."""
    stage = {name: os.environ[name] for name in STAGE_VARIABLES if name in os.environ}
    try:
        result = subprocess.run(
            [script, *arguments],
            env={"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8", **stage, **environment},
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=TIMEOUT_S,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return {"code": 124, "output": f"occ nie odpowiedział w {TIMEOUT_S} s"}
    except OSError as error:
        return {"code": EXIT_UNAVAILABLE, "output": f"broker occ: {script} niedostępny: {error.strerror}"}
    return {"code": result.returncode, "output": result.stdout.decode("utf-8", errors="replace")}


def serve(script: str) -> int:
    """Tryb jednostki: żądanie na standardowym wejściu (gniazdo), odpowiedź JSON na standardowe wyjście."""
    raw = sys.stdin.buffer.read(MAX_REQUEST_BYTES + 1)
    try:
        if len(raw) > MAX_REQUEST_BYTES:
            raise RequestError("żądanie przekracza limit rozmiaru")
        arguments, environment = parse_request(json.loads(raw.decode("utf-8")))
    except (ValueError, UnicodeDecodeError) as error:
        response: dict[str, Any] = {"code": EXIT_REFUSED, "output": f"broker occ: {error}"}
    else:
        response = run_occ(script, arguments, environment)
    sys.stdout.buffer.write(json.dumps(response, ensure_ascii=False).encode("utf-8"))
    sys.stdout.buffer.flush()
    return 0


def call(socket_path: str, arguments: list[str], environment: dict[str, str]) -> tuple[int, str]:
    """Klient: wysyła polecenie do brokera i zwraca kod wyjścia oraz wyjście ``occ``."""
    request = {"arguments": arguments, "environment": environment}
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as connection:
            connection.settimeout(TIMEOUT_S + 30)
            connection.connect(socket_path)
            connection.sendall(json.dumps(request, ensure_ascii=False).encode("utf-8"))
            connection.shutdown(socket.SHUT_WR)
            chunks = []
            while chunk := connection.recv(65536):
                chunks.append(chunk)
        response = json.loads(b"".join(chunks).decode("utf-8"))
    except (OSError, ValueError) as error:
        return EXIT_UNAVAILABLE, f"broker occ {socket_path} niedostępny: {error}"
    code = response.get("code")
    return (code if isinstance(code, int) else EXIT_UNAVAILABLE), str(response.get("output", ""))


def main(argv: list[str]) -> int:
    if len(argv) == 3 and argv[1] == "serve":
        return serve(argv[2])
    print("użycie: occ_broker.py serve <ścieżka occ.sh>", file=sys.stderr)
    return EXIT_REFUSED


if __name__ == "__main__":
    sys.exit(main(sys.argv))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
