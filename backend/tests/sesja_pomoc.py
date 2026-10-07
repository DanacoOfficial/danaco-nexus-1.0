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
    client.cookies.set(settings.cookie_name, token)
    return token


def zaloguj_administratora(client: Any) -> str:
    """Sesja właściciela instalacji (konto Home ``NEXUS_ADMIN_SUB`` loguje się do przestrzeni ``ADMIN_OWNER``)."""
    return zaloguj(client, ADMIN_OWNER)
