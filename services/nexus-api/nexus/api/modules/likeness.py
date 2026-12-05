# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/likeness.py
# Responsibility:   Implements likeness.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zgoda na przetwarzanie wizerunku (art. 9 ust. 2 lit. a RODO).

Okno zgody pokazuje interfejs przed pierwszym użyciem programów do twarzy (agent odmawia bez zgody, patrz
``nexus.likeness``), a w Ustawieniach użytkownik ją wycofuje. Zgoda trafia do rejestru zgód (kto, kiedy,
wersja treści), a wycofanie blokuje programy do twarzy i usuwa dane biometryczne konta.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from nexus import likeness as wizerunek
from nexus.api.auth import require_session
from nexus.db import UserSession

router = APIRouter(prefix="/api/likeness", tags=["wizerunek"], dependencies=[Depends(require_session)])


class ZgodaWejscie(BaseModel):
    wersja: str = Field(max_length=40, description="Wersja treści, którą użytkownik zobaczył w oknie.")


async def _stan(request: Request, sesja: UserSession) -> dict[str, Any]:
    zgoda = await wizerunek.stan(request.app.state.database, sesja.owner_id)
    return {
        **wizerunek.dane_okna(),
        "udzielona": zgoda.udzielona,
        "wersja_zgody": zgoda.wersja_zgody,
        "udzielona_at": zgoda.udzielona_at,
        "wycofana_at": zgoda.wycofana_at,
    }


@router.get("")
async def stan_zgody(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Treść okna zgody i stan zgody konta."""
    return await _stan(request, sesja)


@router.post("/consent")
async def udziel_zgody(
    request: Request, dane: ZgodaWejscie, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    """Zapisuje zgodę na aktualną wersję treści."""
    try:
        await wizerunek.udziel(request.app.state.database, sesja.owner_id, dane.wersja)
    except ValueError as blad:
        raise HTTPException(status.HTTP_409_CONFLICT, str(blad)) from None
    return await _stan(request, sesja)


@router.delete("/consent")
async def wycofaj_zgode(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Wycofuje zgodę, blokuje programy do twarzy i usuwa dane biometryczne konta."""
    usuniete = await wizerunek.wycofaj(request.app.state.settings, request.app.state.database, sesja.owner_id)
    return {**await _stan(request, sesja), "usuniete_pliki": usuniete}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
