# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Oświadczenia o koncie w ``id_token`` i ``userinfo``: wyłącznie tożsamość konta.

Token uwierzytelnia konto i nie niesie planu, usług ani dostępu do aplikacji. Plan, limity i dostęp
aplikacja odczytuje z ``/api/dostep`` po identyfikatorze konta (``sub``), decyzja Danaco Official
z 15.11.2026.
"""

from __future__ import annotations

import uuid
from typing import Any

from nexus_home.db import Database
from nexus_home.models.konta import PortalUser


async def roszczenia_konta(database: Database, owner: uuid.UUID, zakresy: set[str]) -> dict[str, Any]:
    """Oświadczenia konta według zakresów: ``sub`` zawsze, adres przy ``email``, nazwa przy ``profile``."""
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
    wynik: dict[str, Any] = {"sub": str(owner)}
    email = konto.email if konto else ""
    nazwa = (konto.name or konto.email) if konto else ""
    if "email" in zakresy and email:
        wynik |= {"email": email, "email_verified": bool(konto and konto.email_confirmed_at)}
    if "profile" in zakresy:
        wynik |= {"name": nazwa, "locale": "pl"}
    return wynik
