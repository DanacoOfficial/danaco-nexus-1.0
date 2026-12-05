# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/log_security.py
# Responsibility:   Implements log_security.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dziennik bezpieczeństwa konta: logowania, zmiany hasła, adresu, drugiego składnika i sesji.

Wpis mówi, co się stało na koncie, kiedy i skąd (adres IP, przeglądarka). Bez klucza obcego
do ``portal_users``,
żeby moduł dziennika nie zależał od modeli kont; wpisy konta znikają razem z nim (``konta.usun_konto``),
a najstarsze sprząta ``dziennik_bezpieczenstwa.usun_stare``.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, JsonType, UtcDateTime, utcnow


class WpisDziennikaBezpieczenstwa(Base):
    """Jedno zdarzenie bezpieczeństwa konta."""

    __tablename__ = "dziennik_bezpieczenstwa"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    zdarzenie: Mapped[str] = mapped_column(String(40))
    adres_ip: Mapped[str] = mapped_column(String(64), default="")
    urzadzenie: Mapped[str] = mapped_column(String(120), default="")
    szczegoly: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
