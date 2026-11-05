"""Broker Code CLI: funkcje pomocnicze modelu Nexusa uruchamiane przez launcher poza jednostkami usług.

Usługi Nexusa mają ``NoNewPrivileges=true``, a launcher Code CLI przechodzi do fazy roota przez sudo, więc
proces usługi nie uruchomi go sam. Jednostka ``danaco-nexus-code-cli@.service`` (gniazdo
``danaco-nexus-code-cli.socket``, ``Accept=yes``) uruchamia ten plik w trybie ``serve`` dla każdego
połączenia; tryb ``client`` aplikacja wywołuje zamiast programu Claude Code:

    python3 -I code_cli_broker.py client <profil> [argumenty Code CLI…]

Klient przekazuje argumenty i standardowe wejście do brokera, a stdout, stderr i kod wyjścia launchera
oddaje jak własne. Broker przyjmuje wyłącznie profile z ``PROFILES`` i woła launcher
``--profile <profil> -- <argumenty>``. Plik używa tylko biblioteki standardowej, bo broker startuje
interpreterem systemowym bez środowiska aplikacji.
"""

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
from typing import Any

LAUNCHER = "/danaco-nexus/danaco-services/danaco-code-cli/bin/danaco-code-cli-launcher"
SOCKET_PATH = "/run/danaco-nexus-code-cli/socket"
SOCKET_VARIABLE = "NEXUS_CODE_CLI_SOCKET"
PROFILES = frozenset({"nexus/quick-question", "nexus/translator", "nexus/account-checks"})
MAX_REQUEST_BYTES = 8 * 1024 * 1024
MAX_ARGUMENTS = 64
TIMEOUT_S = 900
EXIT_REFUSED = 2
EXIT_UNAVAILABLE = 70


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


def main(argv: list[str]) -> int:
    if argv[1:2] == ["serve"]:
        return serve()
    if argv[1:2] == ["client"] and len(argv) >= 3:
        return client(argv[2], argv[3:], os.environ.get(SOCKET_VARIABLE, SOCKET_PATH))
    print("użycie: code_cli_broker.py serve | client <profil> [argumenty…]", file=sys.stderr)
    return EXIT_REFUSED


if __name__ == "__main__":
    sys.exit(main(sys.argv))
