# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/contract/accounts/test_schemathesis.py
# Responsibility:   Implements test_schemathesis.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Schemathesis na działającym Home: odpowiedzi na wygenerowane żądania zgodne z umową.

Home startuje jako osobny proces (uvicorn) na tymczasowej bazie. Sprawdzane są status, typ treści,
nagłówki i schemat odpowiedzi oraz brak błędów 500. Kontroli, czy serwer przyjmuje dokładnie to, co
dopuszcza schemat, nie włączamy: Home sprawdza semantykę (kod, PKCE, zakresy) ostrzej niż schemat.
"""

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import time
from collections.abc import Iterator
from pathlib import Path

import httpx
import pytest
from nexus_home import access as dostep

from conftest import KLUCZ_APLIKACJI, SPECYFIKACJA

KONTROLE = (
    "not_a_server_error,status_code_conformance,content_type_conformance,"
    "response_headers_conformance,response_schema_conformance"
)
#: Odbiór asercji SAML (``x-stan: zaproponowane``) zawsze odpowiada 503, więc kontrola 5xx go pomija.
WYLACZONE_OPERACJE = ("odbiorAsercjiSaml",)
#: Program schemathesis obok interpretera (zależność umowy konta); bez niego test jest pomijany,
#: zanim fixture uruchomi serwer Home.
SCHEMATHESIS = Path(sys.executable).with_name("schemathesis")
pytestmark = pytest.mark.skipif(
    not SCHEMATHESIS.is_file(),
    reason=f"brak programu schemathesis ({SCHEMATHESIS}); zainstaluj zależności umowy konta",
)


def _wolny_port() -> int:
    with socket.socket() as gniazdo:
        gniazdo.bind(("127.0.0.1", 0))
        return gniazdo.getsockname()[1]


@pytest.fixture
def adres_home(tmp_path: Path) -> Iterator[str]:
    port = _wolny_port()
    adres = f"http://127.0.0.1:{port}"
    srodowisko = {
        **os.environ,
        "DANACO_NEXUS_1_HOME_DATA_DIR": str(tmp_path / "dane"),
        "DANACO_NEXUS_1_HOME_DATABASE_URL": f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}",
        "DANACO_NEXUS_1_HOME_PUBLIC_URL": adres,
        "DANACO_NEXUS_1_HOME_COOKIE_SECURE": "false",
        "DANACO_NEXUS_1_HOME_KEYS_APP": json.dumps({"nexus": dostep.skrot_klucza(KLUCZ_APLIKACJI)}),
    }
    serwer = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "nexus_home.api.app:create_app",
            "--factory",
            "--port",
            str(port),
            "--log-level",
            "warning",
        ],
        env=srodowisko,
        cwd=tmp_path,
    )
    try:
        for _ in range(100):
            try:
                if httpx.get(f"{adres}/.well-known/openid-configuration", timeout=1).status_code == 200:
                    break
            except httpx.TransportError:
                time.sleep(0.1)
        else:
            raise RuntimeError("Home nie wystartował w 10 s")
        yield adres
    finally:
        serwer.terminate()
        serwer.wait(timeout=10)


def test_odpowiedzi_home_zgodne_z_umowa_dla_wygenerowanych_zadan(adres_home: str, tmp_path: Path) -> None:
    wynik = subprocess.run(
        [
            str(SCHEMATHESIS),
            "run",
            str(SPECYFIKACJA),
            "--url",
            adres_home,
            "--checks",
            KONTROLE,
            "--max-examples",
            "40",
            "--seed",
            "20261006",
            "-H",
            f"Authorization: Bearer {KLUCZ_APLIKACJI}",
            *(argument for nazwa in WYLACZONE_OPERACJE for argument in ("--exclude-operation-id", nazwa)),
        ],
        capture_output=True,
        text=True,
        timeout=600,
        cwd=tmp_path,
    )
    assert wynik.returncode == 0, wynik.stdout[-4000:] + wynik.stderr[-1000:]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
