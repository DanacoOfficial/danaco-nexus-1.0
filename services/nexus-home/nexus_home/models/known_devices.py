# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/known_devices.py
# Responsibility:   Implements known_devices.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Odciski przeglądarek i sieci, z których konto się logowało (wiadomość „nowe logowanie”).

Tabela jest zapisywana, dopóki ``DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL`` jest włączone (domyślnie).
Odcisk to skrót SHA-256 nazwy przeglądarki z systemem i sieci adresu IP (IPv6 do /64), więc nie przechowuje
adresu ani nagłówka.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow


class ZnaneUrzadzenie(Base):
    __tablename__ = "portal_znane_urzadzenia"
    __table_args__ = (UniqueConstraint("user_id", "odcisk", name="uq_portal_znane_urzadzenia"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("portal_users.id", ondelete="CASCADE"), index=True
    )
    odcisk: Mapped[str] = mapped_column(String(64))
    pierwsze_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    ostatnie_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
