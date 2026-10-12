"""Rejestr zgód użytkownika w Nexusie: kto, kiedy i na jaką wersję treści wyraził zgodę.

Dziś jeden rodzaj: ``wizerunek`` — wyraźna zgoda na przetwarzanie wizerunku (art. 9 ust. 2 lit. a RODO) przed
pierwszym użyciem programów rozpoznających i przetwarzających twarze (decyzja właściciela 64). Zgoda nie jest
kasowana przy wycofaniu: wiersz dostaje ``wycofana_at``, żeby dało się wykazać, że zgoda była i kiedy ją
cofnięto. Razem z kontem znikają wszystkie wiersze (``nexus.usuwanie_konta``).
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, UtcDateTime, utcnow


class Zgoda(Base):
    __tablename__ = "zgody"
    __table_args__ = (Index("ix_zgody_konto_rodzaj", "owner_id", "rodzaj"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    rodzaj: Mapped[str] = mapped_column(String(40))
    # Wersja treści, którą użytkownik zobaczył w oknie zgody; zmiana treści wymaga nowej zgody.
    wersja_tresci: Mapped[str] = mapped_column(String(40))
    udzielona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    wycofana_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Skąd pochodzi zgoda: sesja przeglądarki, klucz urządzenia.
    zrodlo: Mapped[str] = mapped_column(String(40), default="sesja")
