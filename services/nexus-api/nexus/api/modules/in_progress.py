# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/in_progress.py
# Responsibility:   Implements in_progress.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zadania w toku: wszystkie rozmowy z oczekującym albo trwającym zadaniem (wiele sesji naraz)."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, select

from nexus.api.auth import require_session, wlasciciel
from nexus.db import Conversation, Database, Run, RunEvent
from nexus.incognito import tytul
from nexus.queue_tasks import migawka_kolejki

router = APIRouter(prefix="/api/w-progress", tags=["w-toku"], dependencies=[Depends(require_session)])

ACTIVE_STATUSES = ("queued", "running")
TOOL_EVENTS = ("tool.started", "tool.pending")


@router.get("/queue")
async def queue_overview(request: Request) -> dict[str, Any]:
    """Stan całej kolejki bez treści zadań: głębokość, wiek najstarszego, podział i zadania martwe.

    Liczby dotyczą całej instalacji (konto widzi, ile pracy czeka przed jego zadaniem), ale nie niosą
    żadnych danych kont.
    """
    return (await migawka_kolejki(request.app.state.database)).jako_slownik()


@router.get("")
async def active_runs(request: Request, owner: uuid.UUID = Depends(wlasciciel)) -> list[dict[str, Any]]:
    """Trwające zadania konta, od najstarszego, z tytułem rozmowy i ostatnio użytym narzędziem.

    Tytuł rozmowy jest treścią użytkownika, więc lista niesie wyłącznie przebiegi z rozmów
    tego konta — sama ważna sesja pokazywała zadania całej instalacji.
    """
    database: Database = request.app.state.database
    async with database.session() as session:
        rows = (
            await session.execute(
                select(Run, Conversation)
                .join(Conversation, Conversation.id == Run.conversation_id)
                .where(Run.status.in_(ACTIVE_STATUSES), Conversation.owner_id == owner)
                .order_by(Run.created_at)
                .limit(100)
            )
        ).all()
        run_ids = [run.id for run, _ in rows]
        tools: dict[Any, str] = {}
        if run_ids:
            latest = (
                select(RunEvent.run_id, func.max(RunEvent.id).label("last_id"))
                .where(RunEvent.run_id.in_(run_ids), RunEvent.type.in_(TOOL_EVENTS))
                .group_by(RunEvent.run_id)
                .subquery()
            )
            for event in (
                await session.scalars(select(RunEvent).join(latest, RunEvent.id == latest.c.last_id))
            ).all():
                tools[event.run_id] = str((event.data or {}).get("name", ""))
    return [
        {
            "run_id": str(run.id),
            "conversation_id": str(conversation.id),
            # Trwające zadanie incognito jest widoczne (zajmuje miejsce w limicie), ale bez treści tytułu.
            "title": tytul(conversation),
            "incognito": bool(conversation.incognito),
            "mode": (conversation.meta or {}).get("mode", "chat"),
            "status": run.status,
            "created_at": run.created_at.isoformat(),
            "started_at": run.started_at.isoformat() if run.started_at else None,
            "tool": tools.get(run.id, ""),
        }
        for run, conversation in rows
    ]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
