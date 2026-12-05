# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/reservations_names.py
# Responsibility:   Implements reservations_names.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rezerwacje nazw adresów w rejestracji (``nexus_accounts.mailboxes``, ADR-0010).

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

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
