# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/sso.py
# Responsibility:   Implements sso.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele logowania zewnętrznego: powiązania kont z tożsamościami Google i Microsoft, przebiegi logowania
oraz konfiguracja dostawcy tożsamości SAML organizacji."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, JsonType, UtcDateTime, utcnow


class PowiazanieSso(Base):
    """Tożsamość u zewnętrznego dostawcy (``podmiot`` = ``sub``) połączona z kontem Nexus Home."""

    __tablename__ = "sso_powiazania"
    __table_args__ = (UniqueConstraint("dostawca", "podmiot", name="ux_sso_powiazania_podmiot"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    dostawca: Mapped[str] = mapped_column(String(20))
    podmiot: Mapped[str] = mapped_column(String(255))
    email: Mapped[str] = mapped_column(String(320), default="")
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    ostatnie_logowanie_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


class PrzebiegSso(Base):
    """Rozpoczęte logowanie zewnętrzne: stan, nonce i weryfikator PKCE leżą po stronie serwera.

    Powiązanie z przeglądarką (skrót ciasteczka) chroni przed podsunięciem cudzego powrotu.
    """

    __tablename__ = "sso_przebiegi"

    stan_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    dostawca: Mapped[str] = mapped_column(String(20))
    nonce: Mapped[str] = mapped_column(String(64))
    weryfikator: Mapped[str] = mapped_column(String(128))
    przegladarka_hash: Mapped[str] = mapped_column(String(64))
    # logowanie | rejestracja | polaczenie
    cel: Mapped[str] = mapped_column(String(20))
    konto_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    zgoda: Mapped[bool] = mapped_column(Boolean, default=False)
    nastepny: Mapped[str] = mapped_column(String(500), default="")
    wygasa_at: Mapped[datetime] = mapped_column(UtcDateTime(), index=True)


class OrganizacjaSaml(Base):
    """Dostawca tożsamości SAML 2.0 organizacji (organizacja żyje w Nexusie, klucz to jej identyfikator)."""

    __tablename__ = "sso_saml_organizacje"

    organizacja_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    idp_entity_id: Mapped[str] = mapped_column(String(500))
    idp_sso_url: Mapped[str] = mapped_column(String(500))
    # Certyfikaty podpisu dostawcy w PEM (kilka, na czas rotacji).
    idp_certyfikaty: Mapped[list[Any]] = mapped_column(JsonType, default=list)
    # Domeny adresów e-mail członków, dla których organizacja prowadzi logowanie.
    domeny: Mapped[list[Any]] = mapped_column(JsonType, default=list)
    wlaczone: Mapped[bool] = mapped_column(Boolean, default=False)
    zmienil_konto: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
