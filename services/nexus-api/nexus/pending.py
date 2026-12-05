# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/pending.py
# Responsibility:   Implements pending.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Działania czekające na zatwierdzenie użytkownika (wysłanie e-maila, usunięcie wydarzenia).

Narzędzia agenta tylko zapisują propozycję; wykonuje ją API po kliknięciu
użytkownika w module Poczta albo Kalendarz.
"""

from __future__ import annotations

import asyncio
import uuid
from typing import Any

from sqlalchemy import select

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.models.office import PendingAction

KINDS = frozenset({"mail", "kalendarz_usun"})


def payload(record: PendingAction) -> dict[str, Any]:
    """Opis działania dla interfejsu."""
    return {
        "id": str(record.id),
        "kind": record.kind,
        "status": record.status,
        "summary": record.summary,
        "payload": record.payload or {},
        "run_id": str(record.run_id) if record.run_id else None,
        "error": record.error,
        "created_at": record.created_at.isoformat(),
        "updated_at": record.updated_at.isoformat(),
    }


async def create(
    database: Database,
    kind: str,
    summary: str,
    data: dict[str, Any],
    run_id: uuid.UUID | None = None,
    *,
    owner: uuid.UUID,
) -> PendingAction:
    """Zapisuje nowe działanie oczekujące konta ``owner``."""
    if kind not in KINDS:
        raise ValueError(f"Nieznany rodzaj działania: {kind}")
    record = PendingAction(kind=kind, summary=summary[:300], payload=data, run_id=run_id, owner_id=owner)
    async with database.session() as session:
        session.add(record)
    return record


async def list_pending(
    database: Database,
    kind: str,
    owner: uuid.UUID,
    include_finished: bool = False,
    statusy: tuple[str, ...] = ("pending",),
) -> list[PendingAction]:
    """Działania danego rodzaju i konta, od najnowszego (najwyżej 200).

    Bez ``include_finished`` zwraca tylko działania o stanach ``statusy`` (domyślnie oczekujące);
    filtr jest w zapytaniu, żeby limit nie obcinał oczekujących na rzecz zakończonych.
    """
    query = select(PendingAction).where(PendingAction.kind == kind, PendingAction.owner_id == owner)
    if not include_finished:
        query = query.where(PendingAction.status.in_(statusy))
    async with database.session() as session:
        return list((await session.scalars(query.order_by(PendingAction.created_at.desc()).limit(200))).all())


async def get(database: Database, action_id: uuid.UUID, kind: str, owner: uuid.UUID) -> PendingAction | None:
    """Działanie o podanym identyfikatorze — tylko wskazanego rodzaju i konta."""
    async with database.session() as session:
        record = await session.get(PendingAction, action_id)
    return record if record is not None and record.kind == kind and record.owner_id == owner else None


async def update(
    database: Database, action_id: uuid.UUID, tylko_ze_stanu: str | None = None, **values: Any
) -> PendingAction | None:
    """Zmienia pola działania; zwraca rekord po zmianie.

    ``tylko_ze_stanu`` sprawdza stan pod blokadą wiersza: poprawka albo odrzucenie nie trafi do
    działania, które ``claim`` w międzyczasie przejęło do wykonania (wtedy ``None``).
    """
    async with database.session() as session:
        record = await session.get(PendingAction, action_id, with_for_update=tylko_ze_stanu is not None)
        if record is None or (tylko_ze_stanu is not None and record.status != tylko_ze_stanu):
            return None
        for key, value in values.items():
            setattr(record, key, value)
        record.updated_at = utcnow()
    return record


async def claim(
    database: Database, action_id: uuid.UUID, kind: str, owner: uuid.UUID
) -> PendingAction | None:
    """Oznacza oczekujące działanie konta jako wykonywane (chroni przed podwójnym wysłaniem)."""
    async with database.session() as session:
        record = await session.get(PendingAction, action_id, with_for_update=True)
        if record is None or record.kind != kind or record.status != "pending" or record.owner_id != owner:
            return None
        record.status = "running"
        record.updated_at = utcnow()
    return record


def create_sync(
    settings: Settings, kind: str, summary: str, data: dict[str, Any], run_id: uuid.UUID, owner: uuid.UUID
) -> str:
    """Wersja dla narzędzi agenta (wątek puli, bez pętli zdarzeń); zwraca identyfikator."""

    async def run() -> str:
        database = Database(settings.database_url)
        try:
            record = await create(database, kind, summary, data, run_id, owner=owner)
            return str(record.id)
        finally:
            await database.close()

    return asyncio.run(run())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
