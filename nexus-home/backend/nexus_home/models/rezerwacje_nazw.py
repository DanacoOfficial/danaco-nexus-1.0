"""Rezerwacje nazw adresów w rejestracji (``nexus_home.skrzynki_kont``, ADR-0010).

Rejestracja rezerwuje nazwę krótką transakcją (klucz główny rozstrzyga równoległe zgłoszenia tej samej nazwy),
potem woła Nexus Mail bez otwartej transakcji, a konto zapisuje drugą krótką transakcją, która zwalnia
rezerwację. Rezerwacja ma termin ważności, więc przerwany proces nie blokuje nazwy na zawsze.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow


class RezerwacjaNazwy(Base):
    """Nazwa (część adresu przed ``@``) zajęta na czas trwającej rejestracji."""

    __tablename__ = "rezerwacje_nazw"

    nazwa: Mapped[str] = mapped_column(String(64), primary_key=True)
    # ``sub`` przyszłego konta; skrzynka w Nexus Mail jest wiązana właśnie z nim.
    sub: Mapped[uuid.UUID] = mapped_column(Uuid)
    utworzona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    wygasa_at: Mapped[datetime] = mapped_column(UtcDateTime(), index=True)
