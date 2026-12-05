# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/models/creative.py
# Responsibility:   Implements creative.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zadania modułów twórczych (obróbka obrazów, tłumaczenie dokumentów, wycinanie) w bazie.

Zadanie zlecone z API czeka w tabeli ``module_jobs`` na proces ``media`` (``nexus.process_media``).
Stan, postęp i wynik żyją w bazie, więc restart API ani procesu ``media`` nie gubi zleconej pracy.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, Index, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, JsonType, UtcDateTime, utcnow

STAN_OCZEKUJE = "queued"
STAN_WYKONYWANE = "running"
STAN_GOTOWE = "done"
STAN_BLAD = "failed"
STAN_ANULOWANE = "cancelled"
STANY_TRWAJACE = (STAN_OCZEKUJE, STAN_WYKONYWANE)


class ZadanieModulu(Base):
    """Zadanie modułu: narzędzie agenta wywołane bezpośrednio, bez rozmowy i modelu."""

    __tablename__ = "module_jobs"
    __table_args__ = (Index("ix_module_jobs_status_created", "status", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    #: Konto rozliczeniowe (członek grupy pracuje na puli założyciela) i koszt zarezerwowany na nim
    #: do końca zadania — saldo kolejnego zlecenia liczy się razem z kosztem zadań w toku.
    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    koszt: Mapped[int] = mapped_column(Integer, default=0)
    kind: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(20), default=STAN_OCZEKUJE)
    cancel_requested: Mapped[bool] = mapped_column(Boolean, default=False)
    arguments: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    file_ids: Mapped[list[str]] = mapped_column(JsonType, default=list)
    #: Pliki pomocnicze spoza magazynu (maska gumki): ``id``, ``name``, ``mime``, ``size``, ``path``.
    #: Usuwa je proces ``media`` po zadaniu.
    extra_files: Mapped[list[dict[str, Any]]] = mapped_column(JsonType, default=list)
    progress: Mapped[str] = mapped_column(Text, default="")
    result: Mapped[dict[str, Any] | None] = mapped_column(JsonType, nullable=True)
    error: Mapped[str] = mapped_column(Text, default="")
    worker_id: Mapped[str] = mapped_column(String(100), default="")
    #: Ile razy zadanie wróciło do kolejki po restarcie procesu ``media``.
    wznowienia: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    started_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    heartbeat_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
