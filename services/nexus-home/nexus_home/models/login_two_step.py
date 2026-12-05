# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/login_two_step.py
# Responsibility:   Implements login_two_step.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele drugiego składnika logowania (TOTP z kodami zapasowymi, klucze dostępu WebAuthn), wyzwań logowania
i trwałych liczników nieudanych prób.

Sekret TOTP leży w bazie wyłącznie zaszyfrowany (``nexus_accounts.two_factor.secret``); kody zapasowe i tokeny
wyzwań — jako skróty SHA-256. Sposób uwierzytelnienia sesji (``amr``) przenoszą kolumny z listy ``COLUMNS``.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, Boolean, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow


class PortalTotp(Base):
    """Aplikacja uwierzytelniająca konta; do potwierdzenia pierwszym kodem nie chroni logowania."""

    __tablename__ = "portal_totp"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("portal_users.id", ondelete="CASCADE"), primary_key=True
    )
    sekret_szyfrogram: Mapped[str] = mapped_column(Text)
    potwierdzony_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Ostatni zużyty krok czasu: ten sam kod nie zadziała dwa razy.
    ostatni_krok: Mapped[int] = mapped_column(BigInteger, default=0)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class PortalKodZapasowy(Base):
    """Jednorazowy kod zapasowy (skrót SHA-256)."""

    __tablename__ = "portal_kody_zapasowe"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("portal_users.id", ondelete="CASCADE"), index=True
    )
    kod_hash: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    uzyty_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


class PortalKluczDostepu(Base):
    """Klucz dostępu (passkey) konta: publiczny klucz COSE i licznik podpisów."""

    __tablename__ = "portal_klucze_dostepu"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("portal_users.id", ondelete="CASCADE"), index=True
    )
    # Identyfikator poświadczenia w base64url; unikalny w całej bazie.
    credential_id: Mapped[str] = mapped_column(String(1024), unique=True)
    klucz_publiczny: Mapped[str] = mapped_column(Text)
    licznik: Mapped[int] = mapped_column(BigInteger, default=0)
    nazwa: Mapped[str] = mapped_column(String(80), default="")
    # Klucz synchronizowany między urządzeniami (flaga BE) — w ``amr`` jako ``swk``, inaczej ``hwk``.
    synchronizowany: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    ostatnio_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


class PortalWyzwanieLogowania(Base):
    """Krótkotrwałe wyzwanie: krok drugiego składnika po haśle albo wyzwanie WebAuthn (skrót tokenu)."""

    __tablename__ = "portal_wyzwania_logowania"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    # Puste przy logowaniu samym kluczem dostępu, bez wcześniejszego hasła.
    user_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    # drugi-skladnik | klucz-logowanie | klucz-rejestracja
    rodzaj: Mapped[str] = mapped_column(String(24))
    # Dla WebAuthn: wyzwanie (base64url); dla drugiego składnika: puste.
    wyzwanie: Mapped[str] = mapped_column(String(128), default="")
    next: Mapped[str] = mapped_column(String(500), default="")
    # Pierwszy składnik logowania: pusty — hasło, ``sso`` — konto zewnętrzne (Google, Microsoft).
    zrodlo: Mapped[str] = mapped_column(String(10), default="")
    pozostale_proby: Mapped[int] = mapped_column(Integer, default=5)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime(), index=True)


class PortalProbaLogowania(Base):
    """Nieudana próba w oknie czasu — licznik wspólny dla wszystkich procesów i trwały po restarcie."""

    __tablename__ = "portal_proby_logowania"
    __table_args__ = (Index("ix_portal_proby_logowania_licznik", "licznik", "klucz_hash", "czas"),)

    id: Mapped[int] = mapped_column(
        Integer().with_variant(BigInteger(), "postgresql"), primary_key=True, autoincrement=True
    )
    licznik: Mapped[str] = mapped_column(String(40))
    klucz_hash: Mapped[str] = mapped_column(String(64))
    czas: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)


#: Sposoby uwierzytelnienia sesji i grantów OIDC (``amr``, RFC 8176), rozdzielone spacją.
COLUMNS: list[tuple[str, str, str, str]] = [
    ("portal_sessions", "amr", "VARCHAR(60) NOT NULL DEFAULT 'pwd'", "VARCHAR(60) NOT NULL DEFAULT 'pwd'"),
    ("oidc_kody", "amr", "VARCHAR(60) NOT NULL DEFAULT 'pwd'", "VARCHAR(60) NOT NULL DEFAULT 'pwd'"),
    ("oidc_rodziny", "amr", "VARCHAR(60) NOT NULL DEFAULT 'pwd'", "VARCHAR(60) NOT NULL DEFAULT 'pwd'"),
]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
