# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/api/internal.py
# Responsibility:   Implements internal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wewnętrzne API Nexus Home dla programu kont (``nexus_accounts.home_link`` w osobnych programach).

Trasy ``/internal/home/…`` wykonują obsługi ``nexus_home.account_events`` zarejestrowane przez płatności
i rodziny w procesie Home; wymagają podpisu kluczem usługi (``nexus_home.service_auth``).
"""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, Field

from nexus_home import account_events
from nexus_home.service_auth import require_signature

router = APIRouter(prefix="/internal/home", dependencies=[Depends(require_signature)])


class Rejestracja(BaseModel):
    plan: str = Field(default="", max_length=64)


def _database(request: Request) -> Any:
    return request.app.state.database


@router.post("/accounts/{konto_id}/before-deletion")
async def before_delete(request: Request, konto_id: uuid.UUID) -> dict[str, bool]:
    try:
        await account_events.konto_przed_usunieciem(request, konto_id)
    except account_events.UsuniecieWstrzymane as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(error)) from error
    return {"ok": True}


@router.post("/accounts/{konto_id}/deleted")
async def deleted(request: Request, konto_id: uuid.UUID) -> dict[str, bool]:
    async with _database(request).session() as session:
        await account_events.konto_usuwane(session, konto_id)
    return {"ok": True}


@router.get("/accounts/{konto_id}/profile")
async def profile_fields(request: Request, konto_id: uuid.UUID) -> dict[str, Any]:
    return jsonable_encoder(await account_events.profil_uzupelnij(_database(request), konto_id, {}))


@router.get("/accounts/{konto_id}/summary")
async def summary(request: Request, konto_id: uuid.UUID) -> dict[str, list[str]]:
    return {"wiersze": await account_events.podsumowanie(_database(request), konto_id)}


@router.get("/accounts/{konto_id}/export")
async def export_sections(request: Request, konto_id: uuid.UUID) -> dict[str, Any]:
    return jsonable_encoder(await account_events.sekcje_eksportu(_database(request), konto_id))


@router.post("/registration")
async def registered(request: Request, dane: Rejestracja) -> dict[str, bool]:
    async with _database(request).session() as session:
        account_events.konto_zarejestrowane(session, dane.plan)
    return {"ok": True}


@router.post("/activation")
async def activated(request: Request) -> dict[str, bool]:
    async with _database(request).session() as session:
        account_events.konto_aktywowane(session)
    return {"ok": True}


@router.get("/plan-do-purchase")
async def plan_choice(kod: str = "", okres: str = "") -> dict[str, Any]:
    try:
        return {"plan": await account_events.plan_do_zakupu(kod, okres)}
    except account_events.BladPlanu as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(error)) from error


@router.post("/accounts/{konto_id}/data-changed")
async def data_changed(request: Request, konto_id: uuid.UUID) -> dict[str, bool]:
    await account_events.dane_konta_zmienione(request, konto_id)
    return {"ok": True}


@router.get("/accounts/{konto_id}/organization")
async def organization(request: Request, konto_id: uuid.UUID, email: str, nazwa: str = "") -> dict[str, Any]:
    try:
        wynik = await account_events.organizacja_konta(
            request.app.state.settings,
            konto_id,
            email,
            nazwa,
            getattr(request.app.state, "nexus_transport", None),
        )
    except account_events.UslugaNiedostepna as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error
    if wynik is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Konto nie należy do organizacji.")
    return jsonable_encoder(wynik)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
