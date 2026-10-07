"""Tabele korespondencji stałej: kolejka wysyłki i znane urządzenia logowania.

Kolejka niesie wiadomości o wycofaniu publikacji, zgłoszeniach z formularza i poleceniach administracyjnych.
Klucz jednoznaczności (``klucz``) sprawia, że dwa różne zdarzenia o tym samym fakcie dają jedną
wiadomość. Zmienne wiadomości znikają z wiersza po wysyłce albo po ostatniej nieudanej próbie —
zostaje kod, odbiorca i stan, bez treści (a więc i bez odsyłacza zaproszenia z tokenem).

Znane urządzenie to skrót (SHA-256) rodziny przeglądarki, systemu i sieci /24 — bez adresu IP
i bez pełnego nagłówka User-Agent. Wpis starszy niż 90 dni przestaje się liczyć i jest kasowany.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import Index, Integer, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, JsonType, UtcDateTime, utcnow

STAN_CZEKA = "czeka"
STAN_WYSYLANA = "wysylana"
STAN_WYSLANA = "wyslana"
#: Poczta nieskonfigurowana: wiadomość trafiła do dziennika aplikacji (odbiorca, kod i temat).
STAN_DZIENNIK = "dziennik"
STAN_BLAD = "blad"
STANY_KONCOWE = (STAN_WYSLANA, STAN_DZIENNIK, STAN_BLAD)
#: Obsłużone wiersze (już bez treści) pilnują klucza jednoznaczności przez rok z zapasem.
PRZECHOWYWANIE_KOLEJKI = timedelta(days=400)
#: Urządzenie nieużywane dłużej przestaje być znane.
ZNANE_URZADZENIE = timedelta(days=90)


class WiadomoscWKolejce(Base):
    """Wiadomość czekająca na wysyłkę przez proces roboczy (albo już obsłużona)."""

    __tablename__ = "poczta_kolejka"
    __table_args__ = (Index("ix_poczta_kolejka_stan_termin", "stan", "nastepna_proba_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    klucz: Mapped[str] = mapped_column(String(200), unique=True)
    kod: Mapped[str] = mapped_column(String(60))
    odbiorca: Mapped[str] = mapped_column(String(320))
    # Konto, którego dotyczy wiadomość — wiersze znikają razem z kontem.
    konto: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    zmienne: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    stan: Mapped[str] = mapped_column(String(20), default=STAN_CZEKA)
    proby: Mapped[int] = mapped_column(Integer, default=0)
    nastepna_proba_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    podjeta_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    wyslana_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    blad: Mapped[str] = mapped_column(Text, default="")
    utworzona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)


class UrzadzenieLogowania(Base):
    """Urządzenie, z którego konto się logowało (skrót przeglądarki, systemu i sieci)."""

    __tablename__ = "logowania_urzadzenia"
    __table_args__ = (UniqueConstraint("owner_id", "odcisk", name="uq_logowania_urzadzenia_odcisk"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    odcisk: Mapped[str] = mapped_column(String(64))
    pierwsze_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    ostatnie_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
