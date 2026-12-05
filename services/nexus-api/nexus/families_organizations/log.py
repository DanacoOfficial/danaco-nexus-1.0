# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/families_organizations/log.py
# Responsibility:   Implements log.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dziennik zmian rodzin i organizacji."""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import delete, or_
from sqlalchemy.ext.asyncio import AsyncSession

from nexus.models.families_organizations import ZdarzenieNadzoru


def zapisz(
    session: AsyncSession,
    grupa: uuid.UUID,
    konto: uuid.UUID,
    rodzaj: str,
    cel: uuid.UUID | None = None,
    **szczegoly: Any,
) -> None:
    session.add(
        ZdarzenieNadzoru(grupa_id=grupa, konto_id=konto, cel_id=cel, rodzaj=rodzaj, szczegoly=szczegoly)
    )


async def usun_konto(session: AsyncSession, konto: uuid.UUID) -> None:
    """Zdarzenia, w których konto było sprawcą albo celem (usunięcie konta, RODO art. 17)."""
    await session.execute(
        delete(ZdarzenieNadzoru).where(
            or_(ZdarzenieNadzoru.konto_id == konto, ZdarzenieNadzoru.cel_id == konto)
        )
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
