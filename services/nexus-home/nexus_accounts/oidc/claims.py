# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/oidc/claims.py
# Responsibility:   Implements claims.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Oświadczenia o koncie w ``id_token`` i ``userinfo``: wyłącznie tożsamość konta.

Token uwierzytelnia konto i nie niesie planu, usług ani dostępu do aplikacji. Plan, limity i dostęp
aplikacja odczytuje z ``/api/dostep`` po identyfikatorze konta (``sub``), decyzja Danaco Official
z 15.11.2026.
"""

from __future__ import annotations

import uuid
from typing import Any

from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser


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

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
