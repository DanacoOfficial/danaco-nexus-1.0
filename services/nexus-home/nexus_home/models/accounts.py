# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/accounts.py
# Responsibility:   Implements accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele kont: konta klientów, sesje w przeglądarce, tokeny odzyskiwania hasła i potwierdzenia adresu.

Nazwy tabel (``portal_*``) są te same co w bazie Nexusa, z której przenoszone są konta
(``nexus_accounts.account_migration``).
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
    # Dawny plan konta przeniesionego z Nexusa; wykorzystuje go wyłącznie przeniesienie planów.
    # Obowiązujący plan wynika z subskrypcji (``platnosci.uprawnienia.limity_uzytkownika``).
    plan: Mapped[str] = mapped_column(String(20), default="start")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Pusta wartość znaczy „adres niepotwierdzony”. Potwierdzenie niczego nie blokuje – konto
    # działa od razu, bo wysyłka poczty bywa nieskonfigurowana i klient nie dostałby odsyłacza.
    email_confirmed_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    last_login_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Dane nabywcy na fakturze: NIP (same cyfry) i adres. Puste, dopóki klient ich nie poda.
    nip: Mapped[str] = mapped_column(String(10), default="")
    adres_linia: Mapped[str] = mapped_column(String(200), default="")
    adres_kod_pocztowy: Mapped[str] = mapped_column(String(10), default="")
    adres_miasto: Mapped[str] = mapped_column(String(100), default="")
    # Adres kontaktowy poza skrzynką konta: na niego wychodzą wiadomości systemowe konta, gdy adres konta
    # (login) jest skrzynką ``@nexus.mail.pl`` albo gdy użytkownik chce innej skrzynki. Pusty — wiadomości
    # idą na adres konta. Adres kontaktowy nie służy do logowania.
    adres_kontaktowy: Mapped[str] = mapped_column(String(320), default="")
    # Konto startowe (``nexus-home-cli konta-startowe``) ma losowe hasło początkowe: do czasu ustawienia
    # własnego hasła API konta odpowiada 403 poza zmianą hasła (``konta.wymagaj_konta``).
    haslo_do_zmiany: Mapped[bool] = mapped_column(Boolean, default=False)
    # Chwila pierwszego zalogowania do aplikacji platformy tym kontem (pierwsza wymiana kodu OIDC): aktywacja
    # konta w zestawieniu lejka. Puste, dopóki konto nie weszło do żadnej aplikacji.
    aktywowane_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


#: Kolumny dopisane do istniejącej tabeli kont — ``create_all`` ich nie doda (``Database.create_schema``).
COLUMNS: list[tuple[str, str, str, str]] = [
    ("portal_users", "nip", "VARCHAR(10) NOT NULL DEFAULT ''", "VARCHAR(10) NOT NULL DEFAULT ''"),
    ("portal_users", "adres_linia", "VARCHAR(200) NOT NULL DEFAULT ''", "VARCHAR(200) NOT NULL DEFAULT ''"),
    (
        "portal_users",
        "adres_kod_pocztowy",
        "VARCHAR(10) NOT NULL DEFAULT ''",
        "VARCHAR(10) NOT NULL DEFAULT ''",
    ),
    ("portal_users", "adres_miasto", "VARCHAR(100) NOT NULL DEFAULT ''", "VARCHAR(100) NOT NULL DEFAULT ''"),
    ("portal_users", "haslo_do_zmiany", "BOOLEAN NOT NULL DEFAULT FALSE", "BOOLEAN NOT NULL DEFAULT 0"),
    ("portal_users", "aktywowane_at", "TIMESTAMP WITH TIME ZONE", "DATETIME"),
    (
        "portal_users",
        "adres_kontaktowy",
        "VARCHAR(320) NOT NULL DEFAULT ''",
        "VARCHAR(320) NOT NULL DEFAULT ''",
    ),
]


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
    # Sposoby uwierzytelnienia tej sesji (``amr``, RFC 8176) rozdzielone spacją; kolumnę dopisuje
    # ``models.logowanie_dwuetapowe.COLUMNS``.
    amr: Mapped[str] = mapped_column(String(60), default="pwd")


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


class PortalZmianaAdresu(Base):
    """Prośba o zmianę adresu e-mail konta: token na nowy adres (w bazie wyłącznie skrót SHA-256)."""

    __tablename__ = "portal_zmiany_adresu"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("portal_users.id", ondelete="CASCADE"), index=True
    )
    nowy_email: Mapped[str] = mapped_column(String(320))
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime())
    used_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
