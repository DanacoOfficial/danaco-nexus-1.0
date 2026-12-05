# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/session_help.py
# Responsibility:   Implements session_help.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Sesja Nexusa w testach bez przechodzenia logowania w Home: wpis sesji i ciasteczko dla przestrzeni."""

from __future__ import annotations

import asyncio
import secrets
import uuid
from datetime import timedelta
from typing import Any

from nexus.api.auth import token_hash
from nexus.db import ADMIN_OWNER, Database, UserSession, utcnow


def zaloz_sesje(database_url: str, owner: uuid.UUID = ADMIN_OWNER, **pola: Any) -> str:
    """Zapisuje sesję przestrzeni ``owner`` (sprawdzoną w Home teraz) i zwraca token ciasteczka."""
    token = secrets.token_urlsafe(32)

    async def zapisz() -> None:
        baza = Database(database_url)
        await baza.create_schema()
        async with baza.session() as session:
            session.add(
                UserSession(
                    token_hash=token_hash(token),
                    owner_id=owner,
                    expires_at=utcnow() + timedelta(days=1),
                    home_sprawdzono_at=utcnow(),
                    **pola,
                )
            )
        await baza.close()

    asyncio.run(zapisz())
    return token


def zaloguj(client: Any, owner: uuid.UUID = ADMIN_OWNER, **pola: Any) -> str:
    """Loguje klienta testowego do przestrzeni ``owner`` (ciasteczko sesji etapu)."""
    settings = client.app.state.settings
    token = zaloz_sesje(settings.database_url, owner, **pola)
    # Ciasteczko z poprzedniego logowania (ustawione przez serwer dla hosta) wygrałoby z nowym.
    client.cookies.delete(settings.cookie_name)
    client.cookies.set(settings.cookie_name, token)
    return token


def zaloguj_administratora(client: Any) -> str:
    """Sesja właściciela instalacji (konto Home ``DANACO_NEXUS_1_ADMIN_SUB`` pracuje w przestrzeni
    ``ADMIN_OWNER``)."""
    return zaloguj(client, ADMIN_OWNER)


def zaloguj_przez_home(client: Any, home: Any, sub: uuid.UUID | None = None, dalej: str = "/") -> Any:
    """Pełne logowanie kontem Home przez atrapę: ``/home/zaloguj``, kod od Home, ``/home/powrot``.

    Zwraca odpowiedź powrotu (302 z ciasteczkiem sesji). Bez ``public_url`` w ustawieniach przyjmuje
    adres klienta testowego, bo adres powrotu musi być bezwzględny.
    """
    from urllib.parse import parse_qs, urlsplit

    from home_mock import ADRES

    settings = client.app.state.settings
    if not settings.public_url:
        settings.public_url = str(client.base_url)
    wpis = home.konto(sub)
    start = client.get("/api/auth/home/zaloguj", params={"next": dalej}, follow_redirects=False)
    assert start.status_code == 302, start.text
    zapytanie = parse_qs(urlsplit(start.headers["location"]).query)
    parametry = {klucz: wartosci[0] for klucz, wartosci in zapytanie.items()}
    kod = home.wydaj_kod(wpis.sub, parametry["nonce"])
    return client.get(
        "/api/auth/home/powrot",
        params={"code": kod, "state": parametry["state"], "iss": ADRES},
        follow_redirects=False,
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
