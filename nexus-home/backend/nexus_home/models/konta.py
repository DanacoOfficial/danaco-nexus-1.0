"""Tabele kont: konta klientów, sesje w przeglądarce, tokeny odzyskiwania hasła i potwierdzenia adresu.

Nazwy tabel (``portal_*``) są te same co w bazie Nexusa, z której przenoszone są konta
(``nexus_home.przeniesienie_kont``).
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, ForeignKey, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow


class PortalUser(Base):
    """Konto klienta portalu (rejestracja własna, hasło haszowane Argon2)."""

    __tablename__ = "portal_users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(Text)
    name: Mapped[str] = mapped_column(String(120), default="")
    company: Mapped[str] = mapped_column(String(200), default="")
    # Plan subskrypcji prezentowany w panelu klienta.
    plan: Mapped[str] = mapped_column(String(20), default="start")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Pusta wartość znaczy „adres niepotwierdzony”. Potwierdzenie niczego nie blokuje – konto
    # działa od razu, bo wysyłka poczty bywa nieskonfigurowana i klient nie dostałby odsyłacza.
    email_confirmed_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    last_login_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


class PortalSession(Base):
    """Sesja klienta portalu – w bazie wyłącznie skrót tokenu z ciasteczka ``HttpOnly``."""

    __tablename__ = "portal_sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("portal_users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime())
    last_seen_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    ip_address: Mapped[str] = mapped_column(String(64), default="")
    user_agent: Mapped[str] = mapped_column(String(300), default="")


class PortalPasswordReset(Base):
    """Token odzyskiwania hasła o krótkim czasie życia (przechowywany jako skrót SHA-256)."""

    __tablename__ = "portal_password_resets"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("portal_users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime())
    used_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


class PortalEmailConfirmation(Base):
    """Token potwierdzenia adresu poczty (w bazie wyłącznie skrót SHA-256)."""

    __tablename__ = "portal_email_confirmations"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("portal_users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime())
    used_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
