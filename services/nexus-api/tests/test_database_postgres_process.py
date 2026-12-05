# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_database_postgres_process.py
# Responsibility:   Implements test_database_postgres_process.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Testy trybu PostgreSQL w pytest-xdist: każdy proces na własnej bazie (tests/conftest.py).

CI na main od 02.10.2026: procesy xdist na jednej bazie ``nexus_test`` kasowały sobie tabele
(``drop_all`` w fiksturach), 76 testów czerwonych przy zielonym kodzie.
"""

from __future__ import annotations

import os

import pytest
from conftest import adres_bazy_procesu
from sqlalchemy.engine import make_url


def test_adres_bazy_procesu_dokleja_identyfikator_procesu() -> None:
    adres, nazwa = adres_bazy_procesu("postgresql+asyncpg://postgres:ci@localhost:5432/nexus_test", "gw3")
    assert nazwa == "nexus_test_gw3"
    assert adres == "postgresql+asyncpg://postgres:ci@localhost:5432/nexus_test_gw3"


def test_adres_bazy_procesu_zachowuje_gniazdo_i_port() -> None:
    adres, nazwa = adres_bazy_procesu(
        "postgresql+asyncpg://danaco-nexus@/nexus_test?host=/run/opt/test-sockets/nexus-1.0&port=5433",
        "gw0",
    )
    url = make_url(adres)
    assert nazwa == url.database == "nexus_test_gw0"
    assert dict(url.query) == {"host": "/run/opt/test-sockets/nexus-1.0", "port": "5433"}
    assert url.username == "danaco-nexus" and url.drivername == "postgresql+asyncpg"


@pytest.mark.skipif(
    not (os.environ.get("DANACO_NEXUS_1_TEST_POSTGRES_URL") and os.environ.get("PYTEST_XDIST_WORKER")),
    reason="tylko przebieg PostgreSQL w pytest-xdist",
)
def test_proces_xdist_pracuje_na_wlasnej_bazie() -> None:
    proces = os.environ["PYTEST_XDIST_WORKER"]
    assert os.environ["DANACO_NEXUS_1_TEST_POSTGRES_URL"].split("?")[0].endswith(f"_{proces}")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
