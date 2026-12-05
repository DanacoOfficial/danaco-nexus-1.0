# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/oidc.py
# Responsibility:   Implements oidc.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele dostawcy OIDC: kody, urządzenia, rodziny i refresh tokeny.

Klienci są stałym wykazem w ``nexus_home/oidc/clients.py`` (adresy przekierowań zależą od wystawcy
etapu), a klucze podpisu leżą w plikach katalogu konfiguracji (``nexus_home/oidc/klucze.py``).
W bazie są wyłącznie skróty kodów i tokenów.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, UtcDateTime, utcnow


class OidcKod(Base):
    """Kod autoryzacji: jednorazowy, ważny krótko, związany z PKCE i adresem przekierowania."""

    __tablename__ = "oidc_kody"

    kod_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    klient: Mapped[str] = mapped_column(String(40))
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    redirect_uri: Mapped[str] = mapped_column(String(300))
    zakres: Mapped[str] = mapped_column(String(300))
    nonce: Mapped[str] = mapped_column(String(200))
    wyzwanie: Mapped[str] = mapped_column(String(128))
    urzadzenie_identyfikator: Mapped[str] = mapped_column(String(64), default="")
    urzadzenie_nazwa: Mapped[str] = mapped_column(String(100), default="")
    auth_time: Mapped[datetime] = mapped_column(UtcDateTime())
    # Sposoby uwierzytelnienia sesji, z której wydano kod (``amr``, RFC 8176), rozdzielone spacją.
    amr: Mapped[str] = mapped_column(String(60), default="pwd")
    utworzony_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    wygasa_at: Mapped[datetime] = mapped_column(UtcDateTime(), index=True)
    uzyty_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Rodzina wydana z tego kodu — ponowne użycie kodu ją unieważnia (RFC 6749 §4.1.2).
    rodzina_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    # Skrót tokenu sesji w przeglądarce, w której wydano kod; pusty dla kodów sprzed tej kolumny.
    sesja_hash: Mapped[str] = mapped_column(String(64), default="")


class OidcUrzadzenie(Base):
    """Instalacja aplikacji zalogowana kontem; widoczna na liście urządzeń konta."""

    __tablename__ = "oidc_urzadzenia"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    klient: Mapped[str] = mapped_column(String(40))
    # Identyfikator instalacji nadany przez aplikację; ponowne logowanie zastępuje jej rodzinę.
    identyfikator: Mapped[str] = mapped_column(String(64), default="")
    nazwa: Mapped[str] = mapped_column(String(100))
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    ostatnio_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    cofniete_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


class OidcRodzina(Base):
    """Rodzina refresh tokenów jednego logowania; unieważnienie odcina wszystkie jej tokeny."""

    __tablename__ = "oidc_rodziny"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    urzadzenie_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("oidc_urzadzenia.id", ondelete="CASCADE"), index=True
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    klient: Mapped[str] = mapped_column(String(40))
    zakres: Mapped[str] = mapped_column(String(300))
    auth_time: Mapped[datetime] = mapped_column(UtcDateTime())
    amr: Mapped[str] = mapped_column(String(60), default="pwd")
    utworzona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    uniewazniona_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # ponowne_uzycie | kod_ponownie | cofniecie | wylogowanie | haslo | nowe_logowanie | sesja | blokada |
    # zmiana_adresu | usuniecie
    powod: Mapped[str] = mapped_column(String(30), default="")
    # Sesja w przeglądarce, z której logowania pochodzi rodzina: jej zakończenie kończy też rodzinę.
    sesja_hash: Mapped[str] = mapped_column(String(64), default="")


class OidcRefresh(Base):
    """Refresh token (skrót). Każde odświeżenie zużywa token i wydaje następny w tej samej rodzinie."""

    __tablename__ = "oidc_refresh"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    rodzina_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("oidc_rodziny.id", ondelete="CASCADE"), index=True
    )
    utworzony_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    wygasa_at: Mapped[datetime] = mapped_column(UtcDateTime(), index=True)
    uzyty_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


#: Kolumny dopisane do istniejących tabel — ``create_all`` ich nie doda (``Database.create_schema``).
COLUMNS: list[tuple[str, str, str, str]] = [
    ("oidc_kody", "sesja_hash", "VARCHAR(64) NOT NULL DEFAULT ''", "VARCHAR(64) NOT NULL DEFAULT ''"),
    ("oidc_rodziny", "sesja_hash", "VARCHAR(64) NOT NULL DEFAULT ''", "VARCHAR(64) NOT NULL DEFAULT ''"),
]

INDEXES: list[str] = [
    "CREATE INDEX IF NOT EXISTS ix_oidc_rodziny_sesja_hash ON oidc_rodziny (sesja_hash)",
]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
