# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_nexus_accounts.py
# Responsibility:   Implements test_nexus_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Program kont ``nexus_accounts``: trasy, granica z planami i płatnościami, konto i sesja, polecenie CLI."""

from __future__ import annotations

import subprocess
import sys
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from nexus_accounts import cli
from nexus_accounts.app import ROUTERY, create_app
from nexus_home.config import Settings

HASLO = "Bardzo-dlugie-haslo-konta-1"
HEADERS = {"X-Nexus-Request": "1"}
BACKEND = Path(__file__).resolve().parents[1]
MODULY_HOME = ("nexus_home.payments", "nexus_home.funnel", "nexus_home.plans_manual", "nexus_home.access")


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        yield test_client


def test_trasy_programu_kont(client: TestClient) -> None:
    sciezki = {trasa.path for router in ROUTERY for trasa in router.routes}
    assert {
        "/api/account/registration",
        "/api/account/login",
        "/api/account/me",
        "/api/account/sessions",
    } <= sciezki
    assert {"/oauth/authorize", "/oauth/token", "/.well-known/openid-configuration"} <= sciezki
    assert not {
        s
        for s in sciezki
        if s.startswith(("/api/access", "/api/account/payments", "/api/account/administration"))
    }
    assert client.get("/api/account/payments/plans").status_code == 404


def test_program_kont_nie_laduje_planow_ani_platnosci() -> None:
    kod = (
        "import sys, nexus_accounts.app, nexus_accounts.cli; "
        f"print(sorted(m for m in sys.modules if m.startswith({MODULY_HOME!r})))"
    )
    wynik = subprocess.run(
        [sys.executable, "-c", kod], cwd=BACKEND, capture_output=True, text=True, check=True
    )
    assert wynik.stdout.strip() == "[]"


def test_rejestracja_logowanie_i_sesje(client: TestClient) -> None:
    rejestracja = client.post(
        "/api/account/registration",
        json={"email": "klient@example.com", "password": HASLO, "name": "Jan Kowalski", "zgoda": True},
        headers=HEADERS,
    )
    assert rejestracja.status_code == 201, rejestracja.text
    assert client.get("/api/account/me").json()["email"] == "klient@example.com"
    assert len(client.get("/api/account/sessions").json()) == 1
    assert client.post("/api/account/logout", headers=HEADERS).status_code == 200
    assert client.get("/api/account/me").status_code == 401
    logowanie = client.post(
        "/api/account/login", json={"email": "klient@example.com", "password": HASLO}, headers=HEADERS
    )
    assert logowanie.status_code == 200


def test_cli_konto_nieznane(
    client: TestClient,
    settings: Settings,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(cli, "get_accounts_settings", lambda: settings)
    assert cli.main(["konto", "blokuj", "brak@example.com", "--powod", "test"]) == 1
    assert "Nie ma konta" in capsys.readouterr().err
    # Baza testowa SQLite powstaje z create_schema, bez rewizji Alembic: stan wskazuje polecenie migracji.
    assert cli.main(["schemat", "--stan"]) == 1
    assert "Rewizja bazy programu kont: brak schematu" in capsys.readouterr().out

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
