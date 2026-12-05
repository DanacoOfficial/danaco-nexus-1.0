# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/code_cli_broker.py
# Responsibility:   Implements code_cli_broker.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Broker Code CLI: funkcje pomocnicze modelu Nexusa uruchamiane przez launcher poza jednostkami usług.

Usługi Nexusa mają ``NoNewPrivileges=true``, a launcher Code CLI przechodzi do fazy roota przez sudo, więc
proces usługi nie uruchomi go sam. Środowisko (aktywacja gniazda, ``Accept=yes``) uruchamia ten plik w
trybie ``serve`` dla każdego
połączenia; tryb ``client`` aplikacja wywołuje zamiast programu Claude Code:

    python3 -I code_cli_broker.py client <profil> [argumenty Code CLI…]

Klient przekazuje argumenty i standardowe wejście do brokera, a stdout, stderr i kod wyjścia launchera
oddaje jak własne. Broker przyjmuje wyłącznie profile z ``PROFILES`` i woła launcher
``--profile <profil> -- <argumenty>``. Plik używa tylko biblioteki standardowej, bo broker startuje
interpreterem systemowym bez środowiska aplikacji.
"""

from __future__ import annotations

import contextlib
import json
import os
import socket
import subprocess
import sys
import threading
from typing import Any

LAUNCHER = os.environ.get("DANACO_NEXUS_1_CODE_CLI_LAUNCHER", "")
SOCKET_PATH = os.path.join(os.environ.get("DANACO_NEXUS_1_RUNTIME_DIR", "/nonexistent"), "code-cli.sock")
SOCKET_VARIABLE = "DANACO_NEXUS_1_CODE_CLI_SOCKET"
PROFILES = frozenset({"nexus/quick-question", "nexus/translator", "nexus/account-checks"})
MAX_REQUEST_BYTES = 8 * 1024 * 1024
MAX_ARGUMENTS = 64
TIMEOUT_S = 900
EXIT_REFUSED = 2
EXIT_UNAVAILABLE = 70
#: Strumień agenta Nexusa (``serve-stream``): osobne gniazdo jednostki ``danaco-nexus-agent-cli``.
STREAM_SOCKET_PATH = os.path.join(
    os.environ.get("DANACO_NEXUS_1_RUNTIME_DIR", "/nonexistent"), "agent-cli.sock"
)
STREAM_SOCKET_VARIABLE = "DANACO_NEXUS_1_AGENT_CLI_SOCKET"
STREAM_PROFILES = frozenset({"nexus/agent"})
STREAM_ROOTS = tuple(
    root for root in os.environ.get("DANACO_NEXUS_1_AGENT_STREAM_ROOTS", "").split(os.pathsep) if root
)
STREAM_TRAILER_TYPE = "danaco_broker_exit"
MAX_STREAM_ARGUMENTS = 256


class RequestError(ValueError):
    """Żądanie klienta nie spełnia warunków brokera."""


def parse_request(data: Any) -> tuple[str, list[str], str | None, int]:
    """Zwraca profil, argumenty, wejście i limit czasu z żądania albo zgłasza ``RequestError``."""
    if not isinstance(data, dict):
        raise RequestError("żądanie nie jest obiektem JSON")
    profile = data.get("profile")
    if profile not in PROFILES:
        raise RequestError(f"profil {profile!r} nie jest dozwolony")
    arguments = data.get("arguments", [])
    if not isinstance(arguments, list) or not all(isinstance(a, str) for a in arguments):
        raise RequestError("argumenty nie są listą tekstów")
    if len(arguments) > MAX_ARGUMENTS or any("\0" in a for a in arguments):
        raise RequestError("argumenty przekraczają limit albo zawierają znak NUL")
    stdin = data.get("stdin")
    if stdin is not None and not isinstance(stdin, str):
        raise RequestError("wejście nie jest tekstem")
    timeout = data.get("timeout_s", TIMEOUT_S)
    if not isinstance(timeout, int) or isinstance(timeout, bool) or not 1 <= timeout <= TIMEOUT_S:
        raise RequestError(f"limit czasu musi być liczbą od 1 do {TIMEOUT_S}")
    return profile, arguments, stdin, timeout


def run_profile(profile: str, arguments: list[str], stdin: str | None, timeout: int) -> dict[str, Any]:
    """Uruchamia launcher z profilem i zwraca odpowiedź brokera."""
    try:
        result = subprocess.run(
            [LAUNCHER, "--profile", profile, "--", *arguments],
            input=stdin if stdin is not None else "",
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            env={"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8"},
            cwd="/",
            timeout=timeout,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return {"code": 124, "stdout": "", "stderr": f"broker: przekroczony czas {timeout} s"}
    except OSError as error:
        return {
            "code": EXIT_UNAVAILABLE,
            "stdout": "",
            "stderr": f"broker: launcher niedostępny: {error.strerror}",
        }
    return {"code": result.returncode, "stdout": result.stdout, "stderr": result.stderr[-4000:]}


def handle(raw: bytes) -> dict[str, Any]:
    """Odpowiedź na jedno żądanie w postaci bajtów JSON."""
    try:
        profile, arguments, stdin, timeout = parse_request(json.loads(raw.decode("utf-8")))
    except (ValueError, UnicodeDecodeError) as error:
        return {"code": EXIT_REFUSED, "stdout": "", "stderr": f"broker: {error}"}
    return run_profile(profile, arguments, stdin, timeout)


def serve() -> int:
    """Tryb jednostki: żądanie na standardowym wejściu (gniazdo), odpowiedź JSON na standardowe wyjście."""
    raw = sys.stdin.buffer.read(MAX_REQUEST_BYTES + 1)
    response = (
        {"code": EXIT_REFUSED, "stdout": "", "stderr": "broker: żądanie przekracza limit rozmiaru"}
        if len(raw) > MAX_REQUEST_BYTES
        else handle(raw)
    )
    sys.stdout.buffer.write(json.dumps(response, ensure_ascii=False).encode("utf-8"))
    sys.stdout.buffer.flush()
    return 0


def client(profile: str, arguments: list[str], socket_path: str) -> int:
    """Tryb aplikacji: wysyła żądanie do gniazda i oddaje wynik launchera jako własny."""
    stdin = None if sys.stdin is None or sys.stdin.isatty() else sys.stdin.read()
    request = {"profile": profile, "arguments": arguments, "stdin": stdin, "timeout_s": TIMEOUT_S}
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
        print(f"broker Code CLI {socket_path} niedostępny: {error}", file=sys.stderr)
        return EXIT_UNAVAILABLE
    sys.stdout.write(str(response.get("stdout", "")))
    sys.stderr.write(str(response.get("stderr", "")))
    code = response.get("code")
    return code if isinstance(code, int) else EXIT_UNAVAILABLE


def parse_stream_header(data: Any) -> tuple[str, list[str], str]:
    """Zwraca profil, argumenty i katalog roboczy nagłówka strumienia albo zgłasza ``RequestError``."""
    if not isinstance(data, dict):
        raise RequestError("nagłówek nie jest obiektem JSON")
    profile = data.get("profile")
    if profile not in STREAM_PROFILES:
        raise RequestError(f"profil {profile!r} nie jest dozwolony w strumieniu")
    arguments = data.get("arguments", [])
    if not isinstance(arguments, list) or not all(isinstance(a, str) for a in arguments):
        raise RequestError("argumenty nie są listą tekstów")
    if len(arguments) > MAX_STREAM_ARGUMENTS or any("\0" in a for a in arguments):
        raise RequestError("argumenty przekraczają limit albo zawierają znak NUL")
    cwd = data.get("cwd")
    if not isinstance(cwd, str) or not os.path.isabs(cwd):
        raise RequestError("katalog roboczy musi być ścieżką bezwzględną")
    real = os.path.realpath(cwd)
    if not any(real == root or real.startswith(root + "/") for root in STREAM_ROOTS):
        raise RequestError(f"katalog roboczy {cwd} leży poza katalogami danych Nexusa")
    return profile, arguments, real


def _read_header(fd: int) -> bytes:
    """Pierwszy wiersz strumienia czytany bajt po bajcie, żeby reszta wejścia trafiła do launchera."""
    header = bytearray()
    while len(header) <= MAX_REQUEST_BYTES:
        byte = os.read(fd, 1)
        if not byte or byte == b"\n":
            return bytes(header)
        header += byte
    raise RequestError("nagłówek przekracza limit rozmiaru")


def _trailer(code: int, message: str = "") -> bytes:
    return (json.dumps({"type": STREAM_TRAILER_TYPE, "code": code, "message": message}) + "\n").encode()


def serve_stream() -> int:
    """Tryb jednostki strumienia: nagłówek JSON w pierwszym wierszu, dalej wejście i wyjście launchera wprost.

    Po końcu launchera broker dopisuje wiersz ``danaco_broker_exit`` z kodem wyjścia (klient go pomija).
    """
    try:
        profile, arguments, cwd = parse_stream_header(json.loads(_read_header(0).decode("utf-8")))
    except (ValueError, UnicodeDecodeError) as error:
        os.write(1, _trailer(EXIT_REFUSED, f"broker: {error}"))
        return 0
    try:
        code = subprocess.run(
            [LAUNCHER, "--profile", profile, "--", *arguments],
            stdin=0,
            stdout=1,
            env={"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8"},
            cwd=cwd,
            check=False,
        ).returncode
    except OSError as error:
        os.write(1, _trailer(EXIT_UNAVAILABLE, f"broker: launcher niedostępny: {error.strerror}"))
        return 0
    os.write(1, _trailer(code))
    return 0


def stream_client(profile: str, cwd: str, arguments: list[str], socket_path: str) -> int:
    """Tryb aplikacji strumienia: wejście do launchera, jego wyjście na stdout aż do wiersza końca."""
    header = json.dumps({"profile": profile, "arguments": arguments, "cwd": cwd}, ensure_ascii=False)
    try:
        connection = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        connection.connect(socket_path)
        connection.sendall(header.encode("utf-8") + b"\n")
    except OSError as error:
        print(f"broker Code CLI {socket_path} niedostępny: {error}", file=sys.stderr)
        return EXIT_UNAVAILABLE

    def forward_input() -> None:
        try:
            while chunk := os.read(0, 65536):
                connection.sendall(chunk)
        except OSError:
            pass
        with contextlib.suppress(OSError):
            connection.shutdown(socket.SHUT_WR)

    threading.Thread(target=forward_input, daemon=True).start()
    code = EXIT_UNAVAILABLE
    prefix = json.dumps({"type": STREAM_TRAILER_TYPE})[:-1].encode()
    with connection, connection.makefile("rb") as output:
        for line in output:
            if line.startswith(prefix):
                trailer = json.loads(line)
                code = trailer.get("code") if isinstance(trailer.get("code"), int) else EXIT_UNAVAILABLE
                if trailer.get("message"):
                    print(trailer["message"], file=sys.stderr)
                break
            sys.stdout.buffer.write(line)
            sys.stdout.buffer.flush()
    return code


def main(argv: list[str]) -> int:
    if argv[1:2] == ["serve"]:
        return serve()
    if argv[1:2] == ["serve-stream"]:
        return serve_stream()
    if argv[1:2] == ["client"] and len(argv) >= 3:
        return client(argv[2], argv[3:], os.environ.get(SOCKET_VARIABLE, SOCKET_PATH))
    if argv[1:2] == ["stream-client"] and len(argv) >= 4:
        socket_path = os.environ.get(STREAM_SOCKET_VARIABLE, STREAM_SOCKET_PATH)
        return stream_client(argv[2], argv[3], argv[4:], socket_path)
    print(
        "użycie: code_cli_broker.py serve | serve-stream | client <profil> [argumenty…] "
        "| stream-client <profil> <katalog> [argumenty…]",
        file=sys.stderr,
    )
    return EXIT_REFUSED


if __name__ == "__main__":
    sys.exit(main(sys.argv))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
