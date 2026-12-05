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
import tempfile
from collections.abc import Iterator
from pathlib import Path

import pytest

# Wiadomości „plan wznowiony” i „nowe logowanie” wychodzą domyślnie. Testy, które nie dotyczą tych
# wiadomości, liczą wiadomości w kolejce i nie zapisują odcisków urządzeń, więc zaczynają od wyłączonego
# przełącznika; test poczty włącza go jawnie (``poczta_wiadomosci_dodatkowe=True``).
os.environ.setdefault("NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE", "false")

# Katalog bazowy pytest (pytest-of-<użytkownik>) zostaje po sesji pusty; po zakończeniu procesu usuwamy go,
# jeśli żaden inny proces (worker xdist) go nie używa.
_BAZA_PYTEST = Path(tempfile.gettempdir()) / f"pytest-of-{getpass.getuser()}"


def _usun_pusta_baze_pytest() -> None:
    with contextlib.suppress(OSError):
        _BAZA_PYTEST.rmdir()


atexit.register(_usun_pusta_baze_pytest)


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
