"""Tabele dostawcy OIDC (logowanie aplikacji Nexus One): kody, urządzenia, rodziny i refresh tokeny.

Klienci są stałym wykazem w ``nexus/oidc/klienci.py`` (adresy przekierowań zależą od wystawcy
etapu), a klucze podpisu leżą w plikach katalogu konfiguracji (``nexus/oidc/klucze.py``).
W bazie są wyłącznie skróty kodów i tokenów.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, UtcDateTime, utcnow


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
    utworzony_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    wygasa_at: Mapped[datetime] = mapped_column(UtcDateTime(), index=True)
    uzyty_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Rodzina wydana z tego kodu — ponowne użycie kodu ją unieważnia (RFC 6749 §4.1.2).
    rodzina_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)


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
    utworzona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    uniewazniona_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # ponowne_uzycie | kod_ponownie | cofniecie | wylogowanie | haslo | nowe_logowanie
    powod: Mapped[str] = mapped_column(String(30), default="")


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


class OidcHasloChmury(Base):
    """Hasło aplikacji Nextcloud wydane urządzeniu Nexus One (WebDAV); samo hasło zna tylko urządzenie.

    Bez kluczy obcych: wpis przeżywa usunięcie rodziny, urządzenia i konta, dopóki hasło nie zostanie
    usunięte w Nextcloud. ``cofniecie_at`` oznacza hasło do usunięcia; po usunięciu wpis znika.
    """

    __tablename__ = "oidc_hasla_chmury"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    urzadzenie_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    rodzina_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    # Konto Nextcloud, identyfikator tokenu w Nextcloud (``user:auth-tokens:list``) i jego unikalna nazwa.
    uid: Mapped[str] = mapped_column(String(80))
    token_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    nazwa: Mapped[str] = mapped_column(String(120))
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    cofniecie_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True, index=True)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    ostatni_blad: Mapped[str] = mapped_column(String(300), default="")
