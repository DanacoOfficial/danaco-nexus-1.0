"""Kolejka usunięć danych synchronizacji Nexus One, które serwer Sync jeszcze nie potwierdził."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, UtcDateTime, utcnow


class UsuniecieSync(Base):
    """Konto usunięte w Nexusie, którego dane w serwerze Sync czekają na skasowanie."""

    __tablename__ = "nexus_one_usuniecia_sync"

    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    nastepna_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
