# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/models/accounts_home.py
# Responsibility:   Implements accounts_home.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele kont Nexus Home w Nexusie: pamięć odpowiedzi Home o koncie, logowania w toku, obciążenia.

``konta_home`` nie jest kontem: to ostatnia odpowiedź Home o koncie (nazwa do nagłówka, grupa do sumy
zadań naraz, stan aktywności) z czasem sprawdzenia. Źródłem prawdy jest Home.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, JsonType, UtcDateTime, utcnow


class KontoHome(Base):
    __tablename__ = "konta_home"

    sub: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    email: Mapped[str] = mapped_column(String(320), default="")
    nazwa: Mapped[str] = mapped_column(String(200), default="")
    plan: Mapped[str] = mapped_column(String(40), default="")
    aktywne: Mapped[bool] = mapped_column(Boolean, default=True)
    grupa_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    rola: Mapped[str] = mapped_column(String(20), default="")
    # Usługi planu i krotność pracy agenta (``nexus_uslugi``, ``nexus_krotnosc_agenta``); ``None`` —
    # Home ich nie podał, a to znaczy brak asystenta (``nexus.home.assistant``).
    uslugi: Mapped[list[str] | None] = mapped_column(JsonType, nullable=True)
    krotnosc_agenta: Mapped[int | None] = mapped_column(Integer, nullable=True)
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    sprawdzono_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    # Kiedy Nexus usunął dane funkcji płatnych tego konta (zdarzenie Home po 30 dniach bez opłaty); konto
    # zostaje.
    dane_platne_usuniete_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


class LogowanieHome(Base):
    """Logowanie w toku: ``stan`` z przekierowania wiąże powrót z weryfikatorem PKCE i ``nonce``."""

    __tablename__ = "logowania_home"

    stan_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    weryfikator: Mapped[str] = mapped_column(Text)
    nonce: Mapped[str] = mapped_column(String(100))
    dalej: Mapped[str] = mapped_column(String(500), default="/")
    wygasa_at: Mapped[datetime] = mapped_column(UtcDateTime(), index=True)


class ObciazenieHome(Base):
    """Obciążenie kredytów zgłoszone do Home; ``zaksiegowane_at`` puste — czeka na ponowienie.

    Klucz jest kluczem idempotencji w Home, więc ponowienie po zerwanym połączeniu nie liczy pracy drugi raz.
    """

    __tablename__ = "obciazenia_home"

    klucz: Mapped[str] = mapped_column(String(120), primary_key=True)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    kredyty: Mapped[int] = mapped_column(Integer)
    opis: Mapped[str] = mapped_column(String(200))
    run_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    narzedzia_do: Mapped[int | None] = mapped_column(Integer, nullable=True)
    szczegoly: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    zaksiegowane_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True, index=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    nastepna_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
