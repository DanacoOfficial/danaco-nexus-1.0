# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/conftest.py
# Responsibility:   Implements conftest.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wspólne ustawienia testów Nexus Home."""

from __future__ import annotations

import atexit
import contextlib
import getpass
import os
import shutil
import subprocess
import tempfile
import time
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest

# Wiadomości „plan wznowiony” i „nowe logowanie” wychodzą domyślnie. Testy, które nie dotyczą tych
# wiadomości, liczą wiadomości w kolejce i nie zapisują odcisków urządzeń, więc zaczynają od wyłączonego
# przełącznika; test poczty włącza go jawnie (``poczta_wiadomosci_dodatkowe=True``).
os.environ.setdefault("DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL", "false")

# Katalog bazowy pytest (pytest-of-<użytkownik>) zostaje po sesji pusty; po zakończeniu procesu usuwamy go,
# jeśli żaden inny proces (worker xdist) go nie używa.
_BAZA_PYTEST = Path(tempfile.gettempdir()) / f"pytest-of-{getpass.getuser()}"


def _usun_pusta_baze_pytest() -> None:
    with contextlib.suppress(OSError):
        _BAZA_PYTEST.rmdir()


atexit.register(_usun_pusta_baze_pytest)


# Warianty PostgreSQL testów zakładają i usuwają własne bazy na serwerze z adresu w zmiennej
# DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL.
# Gdy zmienna nie jest ustawiona, a Docker jest dostępny, sesja testów uruchamia własny, jednorazowy kontener
# (bez woluminu, port tylko na 127.0.0.1) i usuwa go po zakończeniu sesji; testy nie zostawiają kontenerów.
_ZMIENNA_ADRESU = "DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL"
_ZMIENNA_OBRAZU = "DANACO_NEXUS_1_HOME_TEST_POSTGRES_IMAGE"
_ETYKIETA_KONTENERA = "pl.danaco.nexus-1.test=nexus-home"
_KONTENERY_SESJI: list[str] = []


def _docker(*argumenty: str, limit: int = 60) -> subprocess.CompletedProcess[str]:
    return subprocess.run(["docker", *argumenty], capture_output=True, text=True, timeout=limit, check=False)


def _usun_kontenery_sesji() -> None:
    while _KONTENERY_SESJI:
        with contextlib.suppress(OSError, subprocess.SubprocessError):
            _docker("rm", "-f", "-v", _KONTENERY_SESJI.pop())


def _uruchom_kontener_postgres() -> str:
    """Uruchamia jednorazowy kontener i zwraca adres serwera; pusty tekst, gdy się nie udało."""
    nazwa = f"nexus-home-test-{uuid.uuid4().hex[:12]}"
    obraz = os.environ.get(_ZMIENNA_OBRAZU, "postgres:18-alpine")
    rola = "nexus_home_test"
    uruchomienie = _docker(
        "run", "-d", "--rm", "--name", nazwa, "--label", _ETYKIETA_KONTENERA,
        "--memory", "1g", "--cpus", "2", "--shm-size", "256m",
        "--tmpfs", "/var/lib/postgresql:rw,mode=1777",
        "-p", "127.0.0.1::5432",
        "-e", f"POSTGRES_USER={rola}", "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
        obraz, "-c", "fsync=off", "-c", "synchronous_commit=off", "-c", "full_page_writes=off",
        "-c", "max_connections=120",
    )  # fmt: skip
    if uruchomienie.returncode != 0:
        return ""
    _KONTENERY_SESJI.append(nazwa)
    for _ in range(60):
        if (
            _docker("exec", nazwa, "psql", "-qAt", "-U", rola, "-d", "postgres", "-c", "SELECT 1").returncode
            == 0
        ):
            port = _docker("port", nazwa, "5432/tcp").stdout.split(":")[-1].strip()
            if port.isdigit():
                return f"postgresql+asyncpg://{rola}@127.0.0.1:{port}/postgres"
            break
        time.sleep(1)
    _usun_kontenery_sesji()
    return ""


atexit.register(_usun_kontenery_sesji)


def pytest_configure(config: pytest.Config) -> None:
    """Uruchamia kontener PostgreSQL sesji w procesie głównym; procesy robocze xdist dziedziczą adres."""
    if hasattr(config, "workerinput") or os.environ.get(_ZMIENNA_ADRESU) or shutil.which("docker") is None:
        return
    adres = _uruchom_kontener_postgres()
    if adres:
        os.environ[_ZMIENNA_ADRESU] = adres


def pytest_unconfigure(config: pytest.Config) -> None:
    _usun_kontenery_sesji()


@pytest.fixture(scope="session", autouse=True)
def _katalog_tymczasowy_sesji() -> Iterator[None]:
    """Katalogi z ``tempfile`` (także z kodu produktu) trafiają do krótkiego katalogu usuwanego po sesji.

    Krótka ścieżka jest potrzebna gniazdom uniksowym (limit 107 bajtów); zmienna TMPDIR zostaje bez zmian.
    """
    baza = Path(tempfile.mkdtemp(prefix="nx-", dir="/tmp"))
    poprzedni = tempfile.tempdir
    tempfile.tempdir = str(baza)
    try:
        yield
    finally:
        tempfile.tempdir = poprzedni
        shutil.rmtree(baza, ignore_errors=True)


# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
