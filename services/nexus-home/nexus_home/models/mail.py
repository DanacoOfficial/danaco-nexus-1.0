# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/mail.py
# Responsibility:   Implements mail.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka wiadomości systemowych kont (``nexus_accounts.mail.queue``).

Wiersz powstaje w transakcji zdarzenia (rejestracja, prośba o odsyłacz, zmiana hasła, usunięcie konta),
więc zdarzenie nie przepadnie bez wiadomości, a żądanie nie czeka na serwer poczty. Bez klucza obcego
do ``portal_users``: wiadomość o usunięciu konta wychodzi już po jego usunięciu. Zmienne (z odsyłaczem
niosącym token) znikają z wiersza, gdy wiadomość wyjdzie albo przepadnie.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, JsonType, UtcDateTime, utcnow

STAN_CZEKA = "czeka"
STAN_WYSLANA = "wyslana"
#: Termin ważności minął przed wysyłką (na przykład odsyłacz odzyskiwania hasła już nie działa).
STAN_PRZETERMINOWANA = "przeterminowana"
#: Wiadomość nie wyszła po ``kolejka.MAKS_PROB`` próbach albo nie daje się złożyć.
STAN_BLAD = "blad"


class WiadomoscPoczty(Base):
    """Wiadomość systemowa do jednego odbiorcy."""

    __tablename__ = "poczta_kolejka"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    kod: Mapped[str] = mapped_column(String(60))
    odbiorca: Mapped[str] = mapped_column(String(320))
    konto_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    zmienne: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    stan: Mapped[str] = mapped_column(String(20), default=STAN_CZEKA, index=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")
    utworzona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    nastepna_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    wazna_do: Mapped[datetime] = mapped_column(UtcDateTime())
    zakonczona_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True, index=True)
    # Klucz zdarzenia (na przykład faktura Stripe); wiadomości bez zdarzenia go nie mają.
    klucz: Mapped[str | None] = mapped_column(String(160), nullable=True)


#: Kolumna doszła po wdrożeniu tabeli — ``create_all`` jej nie dopisze (``Database.create_schema``).
COLUMNS: list[tuple[str, str, str, str]] = [
    ("poczta_kolejka", "klucz", "VARCHAR(160)", "VARCHAR(160)"),
]

#: Indeks częściowy, tworzony po kolumnach (także w tabeli sprzed kolumny).
INDEXES: list[str] = [
    "CREATE UNIQUE INDEX IF NOT EXISTS ux_poczta_kolejka_klucz "
    "ON poczta_kolejka (klucz) WHERE klucz IS NOT NULL",
]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
