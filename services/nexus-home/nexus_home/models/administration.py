# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/administration.py
# Responsibility:   Implements administration.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dziennik czynności administratora na kontach klientów (``nexus-home-cli konto …``).

Wpis mówi, kto (konto systemowe), kiedy i co zrobił z kontem, razem z podanym powodem. Bez klucza obcego
do ``portal_users``: ślad po czynności zostaje także po usunięciu konta.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, JsonType, UtcDateTime, utcnow


class CzynnoscAdministratora(Base):
    """Jedna czynność administratora na koncie: blokada, odblokowanie, nadanie planu."""

    __tablename__ = "administracja_czynnosci"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    czynnosc: Mapped[str] = mapped_column(String(40))
    wykonawca: Mapped[str] = mapped_column(String(80), default="")
    szczegoly: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
