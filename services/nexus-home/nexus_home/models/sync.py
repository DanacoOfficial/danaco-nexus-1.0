# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/sync.py
# Responsibility:   Implements sync.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka usunięć danych kont w serwerze Sync Nexus One (``nexus_accounts.sync_deletion``).

Wpis powstaje w tej samej transakcji co usunięcie konta (``konta.usun_konto``), więc usunięte konto
nie może zniknąć bez wpisu. Wiersz nie ma klucza obcego do ``portal_users``: konta już nie ma,
a ``sub`` jest potrzebny dopiero serwerowi Sync.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow


class UsuniecieSync(Base):
    """Usunięcie danych Sync jednego konta: oczekujące (``wykonane_at`` puste) albo wykonane."""

    __tablename__ = "sync_usuniecia_kont"

    # ``sub`` konta w tokenach Home i w powiązaniach serwera Sync.
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    nastepna_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")
    wykonane_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True, index=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
