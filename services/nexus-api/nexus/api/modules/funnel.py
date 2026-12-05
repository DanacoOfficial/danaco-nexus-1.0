# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/funnel.py
# Responsibility:   Implements funnel.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pomiar lejka: ``POST /api/funnel/source`` — źródło pierwszego wejścia konta.

Interfejs wysyła je po pierwszym logowaniu. Przy wyłączonym
``DANACO_NEXUS_1_FUNNEL_SOURCE_INPUTS`` odpowiada ``zapisane: false`` i niczego nie zapisuje.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from nexus.api.auth import require_session
from nexus.db import Database
from nexus.funnel.source import zapisz_zrodlo

router = APIRouter(prefix="/api/funnel", tags=["lejek"])


class ZrodloWejscia(BaseModel):
    utm_source: str = Field("", max_length=200)
    utm_medium: str = Field("", max_length=200)
    utm_campaign: str = Field("", max_length=200)
    utm_content: str = Field("", max_length=200)
    utm_term: str = Field("", max_length=200)
    strona: str = Field("", max_length=400)
    odsylajacy: str = Field("", max_length=2000)
    z: str = Field("", max_length=120)


@router.post("/source")
async def zapisz_zrodlo_wejscia(payload: ZrodloWejscia, request: Request) -> dict[str, Any]:
    konto = (await require_session(request)).owner_id
    database: Database = request.app.state.database
    return {"zapisane": await zapisz_zrodlo(database, konto, payload.model_dump())}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
