# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_session_without_accounts.py
# Responsibility:   Implements test_session_without_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Sesja okna albo klucz urządzenia konta, którego Nexus Home już nie zna, nie dostaje żadnych danych."""

from __future__ import annotations

import asyncio
import uuid
from datetime import timedelta

from fastapi.testclient import TestClient
from home_mock import AtrapaHome
from test_api import client, przygotuj_baze, settings  # noqa: F401

from nexus.api.auth import token_hash
from nexus.config import Settings
from nexus.db import Database, DeviceToken, UserSession, utcnow


def test_sesja_i_klucz_konta_bez_rekordu_dostaja_401(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    przygotuj_baze(settings)
    usuniete_konto = home.konto(istnieje=False).sub
    token = uuid.uuid4().hex
    klucz = f"nxd_{uuid.uuid4().hex}"

    async def zaloz() -> None:
        baza = Database(settings.database_url)
        async with baza.session() as sesja:
            sesja.add(
                UserSession(
                    token_hash=token_hash(token),
                    owner_id=usuniete_konto,
                    expires_at=utcnow() + timedelta(days=1),
                )
            )
            sesja.add(
                DeviceToken(
                    token_hash=token_hash(klucz), owner_id=usuniete_konto, name="Chrome", kind="rozszerzenie"
                )
            )
        await baza.close()

    asyncio.run(zaloz())
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {klucz}"}).status_code == 401
    client.cookies.set(settings.cookie_name, token)
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/account").status_code == 401

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
