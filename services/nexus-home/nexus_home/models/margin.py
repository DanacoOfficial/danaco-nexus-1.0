# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/margin.py
# Responsibility:   Implements margin.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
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

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
