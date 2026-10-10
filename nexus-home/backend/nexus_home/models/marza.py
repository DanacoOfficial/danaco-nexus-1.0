"""Parametry raportu marży planów (``nexus-home-cli marza --ustaw nazwa=wartość``)."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow


class ParametrMarzy(Base):
    """Wartość parametru modelu kosztu (kurs, prowizja Stripe, opłaty kont silnika)."""

    __tablename__ = "platnosci_parametry_marzy"

    nazwa: Mapped[str] = mapped_column(String(60), primary_key=True)
    wartosc: Mapped[str] = mapped_column(String(40))
    zmieniono_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
