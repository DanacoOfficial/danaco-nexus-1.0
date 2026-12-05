# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/runs.py
# Responsibility:   Implements runs.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""API zadań agenta: stan, anulowanie, strumień zdarzeń (Server-Sent Events)."""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from collections.abc import AsyncIterator
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select, update

from nexus import metrics as metryki
from nexus import queue_tasks as kolejka_zadan
from nexus.agent.runner import conversation_mode
from nexus.api.auth import oidc_zakres, require_session, wlasciciel
from nexus.db import Conversation, Database, Run, RunEvent, utcnow
from nexus.events import EventBus, channel
from nexus.events_sse import ZDARZENIA_KONCOWE
from nexus.home import assistant as asystent
from nexus.home.service import wymagaj_uslugi
from nexus.limit_streams import LimitStrumieni

router = APIRouter(
    prefix="/api/runs",
    tags=["runs"],
    dependencies=[
        Depends(oidc_zakres("nexus.assistant")),
        Depends(require_session),
        Depends(wymagaj_uslugi),
        Depends(asystent.wymagaj_asystenta),
    ],
)

FINAL_EVENTS = ZDARZENIA_KONCOWE
# Z Redisem strumień czeka na powiadomienie; baza jest i tak odczytywana co kilka sekund.
WAIT_SECONDS = 5.0
KEEPALIVE_SECONDS = 15.0


async def _run(request: Request, run_id: uuid.UUID, owner: uuid.UUID) -> Run:
    """Przebieg z rozmowy należącej do ``owner``; cudzy daje 404 jak nieistniejący."""
    database: Database = request.app.state.database
    async with database.session() as session:
        run = await session.get(Run, run_id)
        if run is not None:
            rozmowa = await session.get(Conversation, run.conversation_id)
    if run is None or rozmowa is None or rozmowa.owner_id != owner:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono zadania.")
    return run


@router.get("/{run_id}")
async def get_run(
    run_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Stan zadania; oczekujące podaje miejsce w kolejce, rozpoczęte — czas oczekiwania na start."""
    run = await _run(request, run_id, owner)
    return {
        "id": str(run.id),
        "status": run.status,
        "error": run.error,
        "usage": run.usage,
        "conversation_id": str(run.conversation_id),
        "pozycja": await kolejka_zadan.pozycja(
            request.app.state.database, run, request.app.state.settings.kolejka_waga_priorytetu_s
        ),
        "oczekiwanie_s": kolejka_zadan.oczekiwanie_s(run),
    }


@router.post("/{run_id}/cancel")
async def cancel_run(
    run_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, str]:
    """Zgłasza anulowanie zadania (oczekujące jest anulowane od razu)."""
    await _run(request, run_id, owner)
    database: Database = request.app.state.database
    async with database.session() as session:
        await session.execute(
            update(Run)
            .where(Run.id == run_id, Run.status == "queued")
            .values(status="cancelled", error="Zadanie anulowane.")
        )
        await session.execute(update(Run).where(Run.id == run_id).values(cancel_requested=True))
        current = await session.scalar(select(Run.status).where(Run.id == run_id))
        if current == "cancelled":
            session.add(RunEvent(run_id=run_id, type="run.cancelled", data={"error": "Zadanie anulowane."}))
    if current == "cancelled":
        await request.app.state.events.notify(run_id)
    return {"status": current or "unknown"}


def _sse(event_id: int, event_type: str, data: dict[str, Any]) -> str:
    payload = json.dumps(data, ensure_ascii=False, default=str)
    return f"id: {event_id}\nevent: {event_type}\ndata: {payload}\n\n"


@router.get("/{run_id}/events")
async def run_events(
    run_id: uuid.UUID,
    request: Request,
    after: int = 0,
    last_event_id: str | None = Header(None),
    owner: uuid.UUID = Depends(wlasciciel),
) -> StreamingResponse:
    """Strumień zdarzeń zadania; wznowienie od ``Last-Event-ID`` lub parametru ``after``."""
    run = await _run(request, run_id, owner)
    database: Database = request.app.state.database
    async with database.session() as session:
        rozmowa = await session.get(Conversation, run.conversation_id)
    tryb = conversation_mode(rozmowa.meta if rozmowa is not None else None)
    bus: EventBus = request.app.state.events
    start = max(after, int(last_event_id) if last_event_id and last_event_id.isdigit() else 0)
    limit: LimitStrumieni = request.app.state.limit_strumieni
    strumien = uuid.uuid4().hex
    zamykanie: asyncio.Event = getattr(request.app.state, "zamykanie", None) or asyncio.Event()
    if not await limit.zajmij(owner, strumien):
        metryki.ODRZUCONE_STRUMIENIE.inc()
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Masz otwartych zbyt wiele strumieni zadań naraz. Zamknij nieużywane karty i spróbuj za chwilę.",
            headers={"Retry-After": "5"},
        )

    async def stream() -> AsyncIterator[str]:
        cursor = start
        last_sent = time.monotonic()
        ostatnie_odnowienie = time.monotonic()
        doszedl_do_konca = False
        # Pomiar tylko dla zdarzeń na żywo: pierwsza paczka po wznowieniu to zaległości z bazy.
        pierwsza_paczka = True
        pierwszy_znak_zmierzony = start > 0
        metryki.STRUMIENIE_OTWARTE.inc()
        try:
            yield "retry: 2000\n\n"
            # Subskrypcja przed pierwszym odczytem bazy – żadne powiadomienie nie ginie.
            async with bus.listener(channel(run_id)) as wait:
                while True:
                    if await request.is_disconnected():
                        return
                    if time.monotonic() - ostatnie_odnowienie >= limit.odnowienie_co_s:
                        ostatnie_odnowienie = time.monotonic()
                        await limit.zajmij(owner, strumien)
                    async with database.session() as session:
                        events = (
                            await session.scalars(
                                select(RunEvent)
                                .where(RunEvent.run_id == run_id, RunEvent.id > cursor)
                                .order_by(RunEvent.id)
                                .limit(500)
                            )
                        ).all()
                    zaleglosci = pierwsza_paczka and start > 0
                    pierwsza_paczka = False
                    for event in events:
                        cursor = event.id
                        if not zaleglosci:
                            opoznienie = (utcnow() - event.created_at).total_seconds()
                            metryki.OPOZNIENIE_ZDARZENIA.observe(max(opoznienie, 0.0))
                        if event.type == "text.delta" and not pierwszy_znak_zmierzony:
                            pierwszy_znak_zmierzony = True
                            czas_do_znaku = (event.created_at - run.created_at).total_seconds()
                            metryki.PIERWSZY_ZNAK.labels(tryb=tryb).observe(max(czas_do_znaku, 0.0))
                        yield _sse(event.id, event.type, event.data or {})
                        if event.type in FINAL_EVENTS:
                            doszedl_do_konca = True
                            return
                    if events:
                        last_sent = time.monotonic()
                        continue
                    if time.monotonic() - last_sent > KEEPALIVE_SECONDS:
                        last_sent = time.monotonic()
                        yield ": keepalive\n\n"
                    await wait(WAIT_SECONDS)
                    if zamykanie.is_set():
                        # Replika dostała SIGTERM: strumień kończy się komentarzem SSE, a klient wznawia
                        # od ``Last-Event-ID`` na drugiej replice (``retry: 2000``).
                        yield ": zamykanie\n\n"
                        return
        finally:
            await limit.zwolnij(owner, strumien)
            metryki.STRUMIENIE_OTWARTE.dec()
            if not doszedl_do_konca:
                metryki.ROZLACZENIA_STRUMIENI.inc()

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
