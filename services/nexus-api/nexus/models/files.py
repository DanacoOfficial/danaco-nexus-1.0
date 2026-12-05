# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/models/files.py
# Responsibility:   Implements files.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Przestrzeń plików konta: katalogi zakładane przez użytkownika.

Użytkownik ma jedną przestrzeń na pliki — te, które sam wgrał, i te, które wytworzył dla
niego agent. Nie ma tu dwóch osobnych światów „chmura” i „baza wiedzy”: to sąsiednie
grupy w jednym miejscu, a układ wyznacza sam użytkownik, zakładając katalogi i projekty
po swojemu.

Katalog jest wyłącznie etykietą porządkującą. Plik bez katalogu jest widoczny w widoku
„Wszystkie” — nic nie ginie przez to, że użytkownik niczego nie poukładał.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, ForeignKey, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import ADMIN_OWNER, Base, UtcDateTime, utcnow

# Katalog o tym rodzaju grupuje pracę nad jednym tematem; „katalog” jest zwykłym folderem.
RODZAJE = ("katalog", "projekt")


class KatalogPlikow(Base):
    """Katalog albo projekt w przestrzeni plików konta."""

    __tablename__ = "pliki_katalogi"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, default=lambda: ADMIN_OWNER, index=True)
    # Katalog nadrzędny; brak oznacza katalog na najwyższym poziomie.
    parent_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("pliki_katalogi.id", ondelete="CASCADE"), nullable=True, index=True
    )
    nazwa: Mapped[str] = mapped_column(String(160))
    opis: Mapped[str] = mapped_column(Text, default="")
    rodzaj: Mapped[str] = mapped_column(String(20), default="katalog")
    # Kolor kropki przy nazwie — drobiazg, ale to po nim ludzie rozpoznają swoje katalogi.
    kolor: Mapped[str] = mapped_column(String(20), default="")
    przypiety: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
