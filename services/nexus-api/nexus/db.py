# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/db.py
# Responsibility:   Implements db.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Model danych i dostęp do bazy PostgreSQL (SQLAlchemy, asyncio).

Przechowywane są rozmowy, wiadomości w formacie Messages API, pliki,
zadania agenta (przebiegi), zdarzenia strumieniowane do interfejsu
oraz wywołania narzędzi.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    TypeDecorator,
    Uuid,
    event,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

JsonType = JSON().with_variant(JSONB(), "postgresql")
IdType = BigInteger().with_variant(Integer(), "sqlite")
_ADMIN_OWNER_TEXT = "00000000-0000-0000-0000-0000000000a1"


def _sqlite_pragmas(connection: Any, _record: Any) -> None:
    cursor = connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA busy_timeout=30000")
    cursor.close()


def utcnow() -> datetime:
    """Bieżący czas UTC ze strefą."""
    return datetime.now(UTC)


class UtcDateTime(TypeDecorator[datetime]):
    """Znacznik czasu zawsze ze strefą UTC (SQLite zwraca wartości bez strefy)."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_result_value(self, value: datetime | None, dialect: Any) -> datetime | None:
        if value is not None and value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value


class Base(DeclarativeBase):
    """Klasa bazowa modeli."""


# Konto administratora serwera. Stały identyfikator, bo administrator nie ma wpisu
# w ``portal_users``, a jego rozmowy i pliki muszą mieć właściciela jak każde inne.
ADMIN_OWNER = uuid.UUID(_ADMIN_OWNER_TEXT)


class Setting(Base):
    """Ustawienie klucz–wartość (na przykład skrót hasła administratora)."""

    __tablename__ = "settings"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    value: Mapped[str] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class UserSession(Base):
    """Sesja zalogowanego administratora (przechowywany skrót tokenu)."""

    __tablename__ = "sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    # Konto sesji (``ADMIN_OWNER`` dla administratora): rozmowy, pliki i przebiegi widzi tylko właściciel.
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, default=lambda: ADMIN_OWNER, index=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime())
    last_seen_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    ip_address: Mapped[str] = mapped_column(String(64), default="")
    user_agent: Mapped[str] = mapped_column(String(300), default="")
    home_refresh: Mapped[str] = mapped_column(Text, default="")
    home_id_token: Mapped[str] = mapped_column(Text, default="")
    home_sprawdzono_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    home_odswiezanie_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


class DeviceToken(Base):
    """Klucz urządzenia (aplikacja Android, Nexus Desktop, rozszerzenie przeglądarki).

    Urządzenie wysyła ``Authorization: Bearer nxd_…``; w bazie jest tylko skrót klucza.
    """

    __tablename__ = "device_tokens"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    kind: Mapped[str] = mapped_column(String(20), default="inne")
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, default=lambda: ADMIN_OWNER, index=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    last_used_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    # Sesja okna aplikacji, która założyła klucz dla siebie; cofnięcie klucza kończy też tę sesję,
    # inaczej zgubiony telefon zakładałby sobie nowy klucz. Pusta dla kluczy innych urządzeń.
    sesja_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    # Termin ważności klucza; po nim klucz jest odrzucany (401). Pusty tylko wtedy, gdy instalacja
    # wydaje klucze bez terminu (``DANACO_NEXUS_1_KEY_DEVICES_VALIDITY_DAYS=0``).
    expires_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Zakresy klucza oddzielone spacją (``nexus.api.scopes``); ustalane przy wydaniu z rodzaju urządzenia.
    scope: Mapped[str] = mapped_column(String(200), default="")
    # Klucz istniejący przed wprowadzeniem terminu i zakresu: przy ``DANACO_NEXUS_1_KEYS_WARN=1``
    # przekroczenie
    # terminu
    # albo zakresu zostaje zapisane w audycie zamiast odrzucone (rewizja 0006).
    tryb_ostrzegawczy: Mapped[bool] = mapped_column(Boolean, default=False)


class Conversation(Base):
    """Rozmowa z asystentem."""

    __tablename__ = "conversations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, default=lambda: ADMIN_OWNER, index=True)
    title: Mapped[str] = mapped_column(String(200), default="Nowa rozmowa")
    claude_session_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    # Ustawienia rozmowy zależne od modułu, na przykład {"mode": "code", "workspace": "sklep"}.
    meta: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    #: Rozmowa incognito: poza listą, eksportem i bazą wiedzy; znika z plikami (``nexus.incognito``).
    incognito: Mapped[bool] = mapped_column(Boolean, default=False)
    #: Pula procesów roboczych z zapisem sesji CLI rozmowy; puste: bez powinowactwa.
    pula: Mapped[str] = mapped_column(String(40), default="")
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class Message(Base):
    """Wiadomość w formacie Messages API (lista bloków treści).

    ``kind`` rozróżnia wiadomość użytkownika (``user``), odpowiedź asystenta
    (``assistant``) i wyniki narzędzi (``tool_results``, rola ``user``).
    Historia jest wyłącznie dopisywana – wcześniejsze tury nie są zmieniane.
    """

    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(IdType, primary_key=True, autoincrement=True)
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("conversations.id", ondelete="CASCADE"), index=True
    )
    run_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    role: Mapped[str] = mapped_column(String(20))
    kind: Mapped[str] = mapped_column(String(20))
    content: Mapped[list[dict[str, Any]]] = mapped_column(JsonType)
    meta: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class StoredFile(Base):
    """Plik przesłany przez użytkownika albo wytworzony przez narzędzie."""

    __tablename__ = "files"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    conversation_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("conversations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    run_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, default=lambda: ADMIN_OWNER, index=True)
    origin: Mapped[str] = mapped_column(String(20))
    name: Mapped[str] = mapped_column(String(300))
    mime: Mapped[str] = mapped_column(String(150))
    size: Mapped[int] = mapped_column(BigInteger)
    sha256: Mapped[str] = mapped_column(String(64))
    storage_path: Mapped[str] = mapped_column(String(300))
    # Katalog w przestrzeni plików konta (nexus/models/files.py) i własna nazwa nadana
    # przez użytkownika. Puste znaczy „nieuporządkowany” — plik i tak jest widoczny.
    katalog_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    tytul: Mapped[str] = mapped_column(String(300), default="")
    meta: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    indexed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class Run(Base):
    """Przebieg agenta obsługujący jedną wiadomość użytkownika (zadanie w kolejce)."""

    __tablename__ = "runs"
    __table_args__ = (Index("ix_runs_kolejka", "status", "priorytet", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("conversations.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[str] = mapped_column(String(20), default="queued", index=True)
    cancel_requested: Mapped[bool] = mapped_column(Boolean, default=False)
    worker_id: Mapped[str] = mapped_column(String(100), default="")
    error: Mapped[str] = mapped_column(Text, default="")
    usage: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    started_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    heartbeat_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    #: Zakończenie przez serwer: „kredyty” (saldo wyczerpane) albo „bezczynnosc” (agent nic
    #: nie robił). Po sprzątaniu stanu pracy: „kredyty_sesja_usunieta” albo „kredyty_doladowane”.
    powod_konca: Mapped[str | None] = mapped_column(String(30), nullable=True)
    #: Ile razy przebieg wrócił do kolejki po restarcie procesu roboczego (wznowienie sesji).
    wznowienia: Mapped[int] = mapped_column(Integer, default=0)
    utrata_sesji: Mapped[bool] = mapped_column(Boolean, default=False)
    #: Zakresy klucza urządzenia, którym zlecono przebieg (oddzielone spacją); narzędzia agenta są
    # ograniczone do nich.
    #: Puste: zlecenie z sesji przeglądarki albo tokenu aplikacji — bez ograniczenia (``nexus.api.scopes``).
    zakresy_klucza: Mapped[str | None] = mapped_column(String(200), nullable=True)
    #: Większy priorytet jest podejmowany wcześniej (``nexus.queue_tasks``).
    priorytet: Mapped[int] = mapped_column(Integer, default=0)
    #: Liczba powrotów do kolejki po błędzie przejściowym.
    proby: Mapped[int] = mapped_column(Integer, default=0)
    #: Najwcześniejsze podjęcie po błędzie przejściowym.
    nastepna_proba_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    #: Rodzaj błędu: przejsciowy, model, zlecenie, wewnetrzny.
    rodzaj_bledu: Mapped[str | None] = mapped_column(String(20), nullable=True)
    #: Chwila trafienia do kolejki zadań martwych.
    martwe_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)


class RunEvent(Base):
    """Zdarzenie przebiegu przekazywane do interfejsu (strumień SSE)."""

    __tablename__ = "run_events"
    __table_args__ = (Index("ix_run_events_run_seq", "run_id", "id"),)

    id: Mapped[int] = mapped_column(IdType, primary_key=True, autoincrement=True)
    run_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("runs.id", ondelete="CASCADE"))
    type: Mapped[str] = mapped_column(String(40))
    data: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class ToolCall(Base):
    """Wywołanie narzędzia przez agenta (historia zadań)."""

    __tablename__ = "tool_calls"

    id: Mapped[int] = mapped_column(IdType, primary_key=True, autoincrement=True)
    run_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("runs.id", ondelete="CASCADE"), index=True)
    tool_use_id: Mapped[str] = mapped_column(String(100), index=True)
    name: Mapped[str] = mapped_column(String(100))
    input: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    status: Mapped[str] = mapped_column(String(20), default="running")
    summary: Mapped[str] = mapped_column(Text, default="")
    output_file_ids: Mapped[list[str]] = mapped_column(JsonType, default=list)
    started_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    duration_ms: Mapped[int] = mapped_column(Integer, default=0)


class Database:
    """Silnik i fabryka sesji bazy danych."""

    def __init__(self, url: str, *, pula: int | None = None, nadmiar: int | None = None) -> None:
        sqlite = url.startswith("sqlite")
        # Rozmiar puli PostgreSQL liczy ``nexus.pool_connections``; bez wartości obowiązują domyślne
        # SQLAlchemy.
        rozmiar: dict[str, int] = {}
        if not sqlite and pula is not None:
            rozmiar["pool_size"] = pula
        if not sqlite and nadmiar is not None:
            rozmiar["max_overflow"] = nadmiar
        # SQLite (testy, rozwój): kilka procesów pisze naraz – czekanie na blokadę i dziennik WAL.
        self.engine: AsyncEngine = create_async_engine(
            url, pool_pre_ping=True, connect_args={"timeout": 30} if sqlite else {}, **rozmiar
        )
        if sqlite:
            event.listen(self.engine.sync_engine, "connect", _sqlite_pragmas)
        self.sessions = async_sessionmaker(self.engine, expire_on_commit=False)

    async def create_schema(self) -> None:
        """Zakłada tabele z modeli w pustej bazie testów i rozwoju; PostgreSQL zmieniają tylko migracje."""
        from nexus.models import zaladuj_modele

        zaladuj_modele()
        async with self.engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    async def wymagaj_aktualnego_schematu(self) -> None:
        """PostgreSQL na rewizji kodu (inaczej ``SchematNieaktualny``); SQLite dostaje tabele z modeli."""
        from nexus import migrations as migracje

        await migracje.wymagaj_aktualnego(self)

    @asynccontextmanager
    async def session(self) -> AsyncIterator[AsyncSession]:
        """Sesja z automatycznym zatwierdzeniem albo wycofaniem."""
        async with self.sessions() as session:
            try:
                yield session
                await session.commit()
            except BaseException:
                await session.rollback()
                raise

    async def close(self) -> None:
        """Zamyka pulę połączeń."""
        await self.engine.dispose()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
