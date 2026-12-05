# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/logout_backoffice.py
# Responsibility:   Implements logout_backoffice.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka wywołań wylogowania jednokrotnego (OpenID Connect Back-Channel Logout 1.0).

Wiersz powstaje w transakcji, która unieważnia rodzinę tokenów, a wysyła go proces roboczy
(``nexus_accounts.backchannel_logout``). ``jti`` i ``zdarzenie_at`` są stałe przez wszystkie próby: odbiorca
rozpoznaje powtórzenie po ``jti``, a ``iat`` oznacza chwilę wylogowania, nie chwilę wysyłki.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow

STAN_CZEKA = "czeka"
STAN_WYSLANE = "wyslane"
#: Odbiorca odpowiedział 400: token odrzucony, ponawianie nic nie zmieni.
STAN_ODRZUCONE = "odrzucone"
#: Wyczerpane próby albo token starszy niż przyjmują odbiorcy.
STAN_PORZUCONE = "porzucone"
#: Klient nie ma zarejestrowanego adresu wylogowania zaplecza.
STAN_BEZ_ODBIORCY = "bez_odbiorcy"


class WylogowanieZaplecza(Base):
    """Jedno wywołanie wylogowania do jednego klienta: jedna sesja (``sesja_id``) albo całe konto."""

    __tablename__ = "wylogowania_zaplecza"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    jti: Mapped[str] = mapped_column(String(36), default=lambda: str(uuid.uuid4()))
    klient: Mapped[str] = mapped_column(String(40))
    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    sesja_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    powod: Mapped[str] = mapped_column(String(30), default="")
    zdarzenie_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    stan: Mapped[str] = mapped_column(String(20), default=STAN_CZEKA, index=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    nastepna_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")
    utworzona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    zakonczona_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True, index=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
