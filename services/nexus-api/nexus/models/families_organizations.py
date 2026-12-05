# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/models/families_organizations.py
# Responsibility:   Implements families_organizations.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rodziny i organizacje: członkostwo, zaproszenia i zasady profilu przeglądarki Nexus One.

Konta prowadzi Nexus Home; tu leży wyłącznie przynależność konta (``sub``) do rodziny albo organizacji
i ustawienia, z których ``nexus.nexus_one.rules`` składa zasady Chromium. Konto należy do najwyżej jednej
rodziny i najwyżej jednej organizacji. Tabele zakłada rewizja ``0004``; żadna istniejąca tabela się nie
zmienia.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, IdType, JsonType, UtcDateTime, utcnow


class Rodzina(Base):
    __tablename__ = "rodziny"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    nazwa: Mapped[str] = mapped_column(String(120))
    utworzona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class CzlonekRodziny(Base):
    """Konto w rodzinie jako ``rodzic`` albo ``dziecko``; e-mail i nazwa pochodzą z ostatniego wywołania."""

    __tablename__ = "rodziny_czlonkowie"

    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    rodzina_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("rodziny.id", ondelete="CASCADE"), index=True
    )
    rola: Mapped[str] = mapped_column(String(20))
    email: Mapped[str] = mapped_column(String(320), default="")
    nazwa: Mapped[str] = mapped_column(String(200), default="")
    dolaczyl_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class ZaproszenieDoRodziny(Base):
    """Jednorazowy kod; w bazie leży tylko jego skrót SHA-256."""

    __tablename__ = "rodziny_zaproszenia"

    kod_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    rodzina_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("rodziny.id", ondelete="CASCADE"), index=True
    )
    rola: Mapped[str] = mapped_column(String(20))
    utworzyl_konto: Mapped[uuid.UUID] = mapped_column(Uuid)
    wygasa_at: Mapped[datetime] = mapped_column(UtcDateTime(), index=True)


class ZasadyDziecka(Base):
    """Ustawienia rodzica dla konta dziecka; z nich powstają zasady Chromium profilu dziecka."""

    __tablename__ = "rodziny_zasady_dzieci"

    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    rodzina_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("rodziny.id", ondelete="CASCADE"), index=True
    )
    tryb_filtra: Mapped[str] = mapped_column(String(20), default="blocklist")
    hosty_dozwolone: Mapped[list[str]] = mapped_column(JsonType, default=list)
    hosty_blokowane: Mapped[list[str]] = mapped_column(JsonType, default=list)
    bezpieczne_wyszukiwanie: Mapped[bool] = mapped_column(Boolean, default=True)
    blokada_incognito: Mapped[bool] = mapped_column(Boolean, default=True)
    # Godziny dostępu dziecka (ADR-0060 Nexus One): lista okien
    # ``{"days": [1..7], "from": "HH:MM", "to": "HH:MM"}`` w czasie lokalnym przeglądarki; ``None`` — bez
    # limitu.
    godziny_dostepu: Mapped[list[dict[str, Any]] | None] = mapped_column(JsonType, nullable=True)
    zmieniono_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    zmienil_konto: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)


class Organizacja(Base):
    __tablename__ = "organizacje"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    nazwa: Mapped[str] = mapped_column(String(120))
    utworzona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class CzlonekOrganizacji(Base):
    """Konto w organizacji jako ``administrator`` albo ``czlonek``."""

    __tablename__ = "organizacje_czlonkowie"

    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    organizacja_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("organizacje.id", ondelete="CASCADE"), index=True
    )
    rola: Mapped[str] = mapped_column(String(20))
    email: Mapped[str] = mapped_column(String(320), default="")
    nazwa: Mapped[str] = mapped_column(String(200), default="")
    dolaczyl_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class ZaproszenieDoOrganizacji(Base):
    __tablename__ = "organizacje_zaproszenia"

    kod_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    organizacja_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("organizacje.id", ondelete="CASCADE"), index=True
    )
    rola: Mapped[str] = mapped_column(String(20))
    utworzyl_konto: Mapped[uuid.UUID] = mapped_column(Uuid)
    wygasa_at: Mapped[datetime] = mapped_column(UtcDateTime(), index=True)


class ZasadyOrganizacji(Base):
    """Zasady Chromium organizacji pod własnymi nazwami (``URLBlocklist``…), sprawdzone z katalogiem zasad."""

    __tablename__ = "organizacje_zasady"

    organizacja_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("organizacje.id", ondelete="CASCADE"), primary_key=True
    )
    zasady: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    zmieniono_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    zmienil_konto: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)


class ZdarzenieNadzoru(Base):
    """Dziennik zmian rodzin i organizacji: kto, co i wobec kogo (bez treści zasad)."""

    __tablename__ = "nadzor_zdarzenia"

    id: Mapped[int] = mapped_column(IdType, primary_key=True, autoincrement=True)
    grupa_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    cel_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    rodzaj: Mapped[str] = mapped_column(String(50))
    szczegoly: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
