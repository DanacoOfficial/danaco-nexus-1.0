"""Pomiar lejka: ``POST /api/lejek/zrodlo`` — źródło pierwszego wejścia konta.

Interfejs wysyła je zaraz po założeniu konta próbnego (sesja aplikacji) i po rejestracji
(sesja portalu), dlatego punkt przyjmuje obie sesje. Przy wyłączonym
``NEXUS_LEJEK_ZRODLO_WEJSCIA`` odpowiada ``zapisane: false`` i niczego nie zapisuje.
"""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, Field

from nexus.api.auth import require_session
from nexus.db import Database
from nexus.lejek.zrodlo import zapisz_zrodlo

router = APIRouter(prefix="/api/lejek", tags=["lejek"])


class ZrodloWejscia(BaseModel):
    utm_source: str = Field("", max_length=200)
    utm_medium: str = Field("", max_length=200)
    utm_campaign: str = Field("", max_length=200)
    utm_content: str = Field("", max_length=200)
    utm_term: str = Field("", max_length=200)
    strona: str = Field("", max_length=400)
    odsylajacy: str = Field("", max_length=2000)
    z: str = Field("", max_length=120)


async def _konto(request: Request) -> uuid.UUID:
    """Konto z sesji aplikacji albo — gdy jej nie ma — z sesji portalu (rejestracja)."""
    try:
        return (await require_session(request)).owner_id
    except HTTPException as blad:
        if blad.status_code != status.HTTP_401_UNAUTHORIZED:
            raise
    from nexus.portal import konta

    return (await konta.wymagaj_konta(request)).id


@router.post("/zrodlo")
async def zapisz_zrodlo_wejscia(payload: ZrodloWejscia, request: Request) -> dict[str, Any]:
    konto = await _konto(request)
    database: Database = request.app.state.database
    return {"zapisane": await zapisz_zrodlo(database, konto, payload.model_dump())}
