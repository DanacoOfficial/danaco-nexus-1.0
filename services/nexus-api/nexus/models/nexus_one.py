# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/models/nexus_one.py
# Responsibility:   Implements nexus_one.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Nexus One po stronie Nexusa: hasła WebDAV urządzeń."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, UtcDateTime, utcnow


class OidcHasloChmury(Base):
    """Hasło aplikacji Nextcloud wydane urządzeniu Nexus One (WebDAV); samo hasło zna tylko urządzenie.

    Urządzenie to rodzina tokenów Nexus Home (``sid``); ``urzadzenie_id`` i ``rodzina_id`` są jej
    identyfikatorem. Wpis żyje, dopóki hasło nie zostanie usunięte w Nextcloud.
    """

    __tablename__ = "oidc_hasla_chmury"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    urzadzenie_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    rodzina_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    uid: Mapped[str] = mapped_column(String(80))
    token_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    nazwa: Mapped[str] = mapped_column(String(120))
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    widziane_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    cofniecie_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True, index=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
