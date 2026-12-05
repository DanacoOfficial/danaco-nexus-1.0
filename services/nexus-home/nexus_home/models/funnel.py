# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/funnel.py
# Responsibility:   Implements funnel.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zdarzenia lejka konta: rejestracja, aktywacja, zakup planu, zmiana planu, rezygnacja i koniec planu.

Tabela zasila zestawienie w administracji Home (``nexus_home.funnel``, panel ``/administration``,
``nexus-home-cli lejek``). Wiersz nie niesie identyfikatora konta, adresu ani innych danych osoby: tylko
rodzaj zdarzenia, plan, okres rozliczeniowy i czas. Dzięki temu usunięcie konta niczego tu nie zostawia,
a zestawienie pozostaje anonimową statystyką (polityka prywatności, rozdz. 4 i 8).
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow


class ZdarzenieLejka(Base):
    """Jedno zdarzenie lejka bez danych osoby."""

    __tablename__ = "lejek_zdarzenia"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    czas: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    rodzaj: Mapped[str] = mapped_column(String(30), index=True)
    # Plan, z którego konto przechodzi (``free`` przy zakupie), i plan docelowy; puste, gdy nie dotyczy.
    plan_z: Mapped[str] = mapped_column(String(30), default="")
    plan_do: Mapped[str] = mapped_column(String(30), default="")
    # ``miesiac`` albo ``rok``; puste, gdy zdarzenie nie dotyczy płatnego planu.
    okres: Mapped[str] = mapped_column(String(10), default="")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
