# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""API listy poleceń „/” dla menu w polu wiadomości (``GET /api/polecenia``)."""

from __future__ import annotations

from fastapi.testclient import TestClient
from test_api import client, login, przygotuj_baze, settings  # noqa: F401 - fikstury pytest

from nexus.agent import commands as polecenia
from nexus.config import Settings


def test_api_polecen_dla_menu(client: TestClient, settings: Settings) -> None:  # noqa: F811
    assert client.get("/api/polecenia").status_code == 401
    przygotuj_baze(settings)
    login(client)
    dane = client.get("/api/polecenia").json()
    nazwy = {p["nazwa"] for p in dane["polecenia"]}
    assert {"compact", "simplify", "help"} <= nazwy and "config" not in nazwy
    assert [g["id"] for g in dane["grupy"]] == list(polecenia.GRUPY)
    czat = {p["nazwa"] for p in client.get("/api/polecenia", params={"tryb": "chat"}).json()["polecenia"]}
    assert "simplify" not in czat and "compact" in czat
