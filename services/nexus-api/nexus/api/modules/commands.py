# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/commands.py
# Responsibility:   Implements commands.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Polecenia „/” dostępne w rozmowie z agentem — lista dla menu w polu wiadomości.

Źródło jest jedno: ``nexus.agent.commands`` (ta sama lista decyduje w runnerze, co trafia do CLI).
Menu dostaje polecenia dozwolone i te, które Nexus wykonuje sam; zablokowanych nie pokazuje.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Query

from nexus.agent import commands as polecenia
from nexus.api.auth import require_session

router = APIRouter(prefix="/api/polecenia", tags=["polecenia"], dependencies=[Depends(require_session)])


@router.get("")
async def lista_polecen(tryb: str | None = Query(default=None, max_length=20)) -> dict[str, Any]:
    """Polecenia do menu (z grupami i opisami po polsku); ``tryb`` zawęża do poleceń tego trybu."""
    return {
        "grupy": [{"id": klucz, "nazwa": nazwa} for klucz, nazwa in polecenia.GRUPY.items()],
        "polecenia": polecenia.dla_menu(tryb),
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
