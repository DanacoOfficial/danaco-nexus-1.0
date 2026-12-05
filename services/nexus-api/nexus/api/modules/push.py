# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/push.py
# Responsibility:   Implements push.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Powiadomienia Web Push: klucz publiczny VAPID, subskrypcje przeglądarek, powiadomienie próbne.

Przy starcie API (lifespan routera) powstaje klucz VAPID. Powiadomienia o zakończonych zadaniach
rozsyła osobny proces (``nexus.process_notifications``), więc API nie słucha żadnego kanału.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select

from nexus.api.auth import require_session
from nexus.db import Database
from nexus.models.push import PushSubscription
from nexus.push_service import (
    adres_publiczny,
    endpoint_hash,
    ensure_vapid_key,
    pywebpush_sender,
    send_to_owner,
)

logger = logging.getLogger(__name__)
PUSH_DISABLED = "Powiadomienia push są wyłączone na serwerze."


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = app.state.settings
    app.state.push_public_key = ""
    if settings.push_enabled:
        try:
            app.state.push_public_key = ensure_vapid_key(settings.vapid_file)
        except (OSError, ValueError) as error:
            logger.warning("Powiadomienia push niedostępne – klucz VAPID: %s", error)
        if app.state.push_public_key and getattr(app.state, "push_sender", None) is None:
            try:
                app.state.push_sender = pywebpush_sender(settings)
            except ImportError:
                logger.warning("Brak biblioteki pywebpush – powiadomienia push są wyłączone.")
    yield


router = APIRouter(
    prefix="/api/push", tags=["push"], dependencies=[Depends(require_session)], lifespan=lifespan
)


class SubscriptionKeys(BaseModel):
    p256dh: str = Field(min_length=20, max_length=200)
    auth: str = Field(min_length=8, max_length=100)


class NewSubscription(BaseModel):
    endpoint: str = Field(min_length=10, max_length=2000, pattern=r"^https://")
    keys: SubscriptionKeys
    name: str = Field("", max_length=100)


class RemoveSubscription(BaseModel):
    endpoint: str = Field(min_length=10, max_length=2000)


def _available(request: Request) -> bool:
    return bool(getattr(request.app.state, "push_public_key", "")) and (
        getattr(request.app.state, "push_sender", None) is not None
    )


@router.get("/key")
async def public_key(request: Request) -> dict[str, Any]:
    """Klucz publiczny VAPID (``applicationServerKey``) i liczba zapisanych subskrypcji."""
    database: Database = request.app.state.database
    owner = (await require_session(request)).owner_id
    async with database.session() as session:
        count = await session.scalar(
            select(func.count()).select_from(PushSubscription).where(PushSubscription.owner_id == owner)
        )
    return {
        "available": _available(request),
        "public_key": getattr(request.app.state, "push_public_key", ""),
        "subscriptions": count or 0,
    }


@router.post("/subscriptions", status_code=status.HTTP_201_CREATED)
async def subscribe(payload: NewSubscription, request: Request) -> dict[str, Any]:
    """Zapisuje (albo odświeża) subskrypcję przeglądarki."""
    if not _available(request):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, PUSH_DISABLED)
    if not await asyncio.to_thread(adres_publiczny, payload.endpoint):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Adres subskrypcji musi wskazywać publiczny serwer powiadomień."
        )
    database: Database = request.app.state.database
    owner = (await require_session(request)).owner_id
    key = endpoint_hash(payload.endpoint)
    async with database.session() as session:
        record = await session.scalar(select(PushSubscription).where(PushSubscription.endpoint_hash == key))
        if record is None:
            record = PushSubscription(endpoint_hash=key, endpoint=payload.endpoint)
            session.add(record)
        # Ta sama przeglądarka po przelogowaniu na inne konto przechodzi na nie.
        record.owner_id = owner
        record.p256dh = payload.keys.p256dh
        record.auth = payload.keys.auth
        record.name = payload.name.strip()
        record.user_agent = request.headers.get("user-agent", "")[:300]
        record.failures = 0
    return {"ok": True}


@router.post("/unsubscribe")
async def unsubscribe(payload: RemoveSubscription, request: Request) -> dict[str, bool]:
    """Usuwa subskrypcję (wyłączenie powiadomień na tym urządzeniu)."""
    database: Database = request.app.state.database
    owner = (await require_session(request)).owner_id
    async with database.session() as session:
        await session.execute(
            delete(PushSubscription).where(
                PushSubscription.endpoint_hash == endpoint_hash(payload.endpoint),
                PushSubscription.owner_id == owner,
            )
        )
    return {"ok": True}


@router.post("/test")
async def test_notification(request: Request) -> dict[str, int]:
    """Wysyła powiadomienie próbne na urządzenia konta, które o nie prosi."""
    if not _available(request):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, PUSH_DISABLED)
    report = await send_to_owner(
        request.app.state.database,
        request.app.state.push_sender,
        {"title": "Danaco Nexus", "body": "Powiadomienia działają.", "url": "/czat", "tag": "nexus-test"},
        (await require_session(request)).owner_id,
    )
    return {"sent": report.sent, "removed": report.removed, "failed": report.failed}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
