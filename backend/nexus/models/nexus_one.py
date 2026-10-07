"""Nexus One po stronie Nexusa: kolejka usunięć danych serwera Sync i hasła WebDAV urządzeń."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, UtcDateTime, utcnow


class UsuniecieSync(Base):
    """Konto usunięte w Nexusie, którego dane w serwerze Sync czekają na skasowanie."""

    __tablename__ = "nexus_one_usuniecia_sync"

    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    nastepna_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)


#: ``widziane_at`` doszło po wdrożeniu tabeli haseł (``create_all`` nie dopisuje kolumn).
COLUMNS: list[tuple[str, str, str, str]] = [
    ("oidc_hasla_chmury", "widziane_at", "TIMESTAMPTZ", "TIMESTAMP"),
]


class OidcHasloChmury(Base):
    """Hasło aplikacji Nextcloud wydane urządzeniu Nexus One (WebDAV); samo hasło zna tylko urządzenie.

    Urządzenie to rodzina tokenów Nexus Home (``sid``); ``urzadzenie_id`` i ``rodzina_id`` są jej
    identyfikatorem. Wpis żyje, dopóki hasło nie zostanie usunięte w Nextcloud.
    """

    __tablename__ = "oidc_hasla_chmury"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    urzadzenie_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    rodzina_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    uid: Mapped[str] = mapped_column(String(80))
    token_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    nazwa: Mapped[str] = mapped_column(String(120))
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    widziane_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    cofniecie_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True, index=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")
