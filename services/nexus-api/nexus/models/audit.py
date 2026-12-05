# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/models/audit.py
# Responsibility:   Implements audit.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dziennik audytowy: ślad działań zmieniających stan poza rozmową (tylko dopisywanie)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, IdType, JsonType, UtcDateTime, utcnow


class WpisAudytu(Base):
    """Jedno działanie: kto (podmiot), co (działanie), czego dotyczyło (przedmiot) i z jakim wynikiem.

    Wpisów nie zmienia się ani nie usuwa: na PostgreSQL pilnuje tego wyzwalacz z migracji.
    """

    __tablename__ = "audit_log"
    __table_args__ = (
        Index("ix_audit_log_konto_czas", "owner_id", "czas"),
        Index("ix_audit_log_dzialanie_czas", "dzialanie", "czas"),
    )

    id: Mapped[int] = mapped_column(IdType, primary_key=True, autoincrement=True)
    czas: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    # Rodzaj podmiotu: ``sesja`` (przeglądarka), ``urzadzenie`` (klucz ``nxd_…``), ``aplikacja`` (token
    # Nexus One), ``agent`` (narzędzie w przebiegu rozmowy) albo ``system``.
    podmiot_rodzaj: Mapped[str] = mapped_column(String(20))
    # Identyfikator podmiotu: klucz urządzenia, skrót sesji (początek) albo rodzina tokenów.
    podmiot_id: Mapped[str] = mapped_column(String(64), default="")
    owner_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    dzialanie: Mapped[str] = mapped_column(String(60))
    przedmiot: Mapped[str] = mapped_column(String(300), default="")
    # ``ok``, ``odmowa`` albo ``blad``.
    wynik: Mapped[str] = mapped_column(String(10), default="ok")
    adres: Mapped[str] = mapped_column(String(64), default="")
    run_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    szczegoly: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
