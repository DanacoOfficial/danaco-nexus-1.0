# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_extension.py
# Responsibility:   Implements test_extension.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Testy modułu API rozszerzenia przeglądarki."""

from __future__ import annotations

import asyncio
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from session_help import zaloguj_administratora

from nexus import __version__
from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Database

HEADERS = {"X-Nexus-Request": "1"}


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        rozszerzenie_wersja_minimalna="0.1.0",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client


def _device_token(client: TestClient, settings: Settings) -> str:
    async def run() -> None:
        database = Database(settings.database_url)
        await database.close()

    asyncio.run(run())
    zaloguj_administratora(client)
    created = client.post(
        "/api/urzadzenia", json={"name": "Chrome – biuro", "kind": "rozszerzenie"}, headers=HEADERS
    )
    assert created.status_code == 201
    client.cookies.clear()
    return created.json()["token"]


def test_configuration_requires_key(client: TestClient) -> None:
    assert client.get("/api/rozszerzenie/konfiguracja").status_code == 401
    bad = client.get("/api/rozszerzenie/konfiguracja", headers={"Authorization": "Bearer nxd_zly"})
    assert bad.status_code == 401


def test_configuration_with_device_key(client: TestClient, settings: Settings) -> None:
    token = _device_token(client, settings)
    response = client.get("/api/rozszerzenie/konfiguracja", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert data["wersja"] == __version__
    assert data["panel"] == "/?widok=panel"
    assert data["urzadzenie"]["name"] == "Chrome – biuro"
    assert data["urzadzenie"]["kind"] == "rozszerzenie"
    assert data["rozszerzenie"] == {"wersja_minimalna": "0.1.0"}
    # CORS pozostaje zamknięty – rozszerzenie korzysta z uprawnień hosta, nie z nagłówków CORS.
    preflight = client.get(
        "/api/rozszerzenie/konfiguracja",
        headers={"Authorization": f"Bearer {token}", "Origin": "chrome-extension://abcdefghijklmnop"},
    )
    assert "access-control-allow-origin" not in preflight.headers

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
