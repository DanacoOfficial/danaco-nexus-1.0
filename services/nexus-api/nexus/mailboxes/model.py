# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/mailboxes/model.py
# Responsibility:   Implements model.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele modułu skrzynek (rejestruje je ``nexus/models/mailboxes.py``; tabele zakłada rewizja Alembic).

Baza Nexusa nie trzyma treści poczty (serwer poczty jest gospodarzem korespondencji): tabela skrzynek zna
adres, stan, identyfikator konta na serwerze poczty i zmierzoną zajętość — nic więcej.
Hasło skrzynki leży tam, gdzie hasła pozostałych kont pocztowych konta: w pliku kont
modułu Poczta (``nexus.mail``, prawa 600). Tabele są nowe, więc starsza wersja aplikacji
działa na tym schemacie bez zmian (cofanie wersji).
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, Boolean, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, UtcDateTime, utcnow

#: Skrzynka założona w bazie, na serwerze poczty jeszcze nie (albo nie wiadomo, czy jest).
STAN_ZAKLADANA = "zakladana"
STAN_CZYNNA = "czynna"
#: Bez nadawania i bez przyjmowania poczty; treść do odczytu i eksportu do końca karencji.
STAN_WSTRZYMANA = "wstrzymana"
#: Usuwanie trwa (albo czeka na serwer poczty) — skrzynka nie wraca już do użytku.
STAN_USUWANA = "usuwana"
STANY = (STAN_ZAKLADANA, STAN_CZYNNA, STAN_WSTRZYMANA, STAN_USUWANA)


class Skrzynka(Base):
    """Skrzynka w domenie Nexusa należąca do konta (``owner_id`` jak w plikach i rozmowach)."""

    __tablename__ = "poczta_skrzynki"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    adres: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    stan: Mapped[str] = mapped_column(String(20), default=STAN_ZAKLADANA, index=True)
    # Identyfikator obiektu ``x:Account`` na serwerze poczty (pusty, dopóki go nie założono).
    stalwart_id: Mapped[str] = mapped_column(String(64), default="")
    limit_bajtow: Mapped[int] = mapped_column(BigInteger, default=0)
    uzyte_bajty: Mapped[int] = mapped_column(BigInteger, default=0)
    pomiar_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    utworzona_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    aktywna_od: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    wstrzymana_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Czy adres jest na liście ``nowe-skrzynki`` Stalwarta (niższy próg wysyłki przez 72 h).
    na_liscie_nowych: Mapped[bool] = mapped_column(Boolean, default=False)
    # Eksport korespondencji do plików konta: zlecony (przez użytkownika albo przed
    # skasowaniem), ostatni udany i jego plik.
    eksport_zlecony_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    eksport_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    eksport_plik_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    # Ostatni błąd uzgodnienia z serwerem poczty — dla diagnostyki, nie dla użytkownika.
    blad: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class HasloAplikacji(Base):
    """Hasło aplikacji skrzynki (program pocztowy, telefon) — tylko opis, bez treści hasła.

    Treść zna wyłącznie serwer poczty i użytkownik, któremu pokazano ją raz przy założeniu.
    """

    __tablename__ = "poczta_skrzynki_hasla"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    skrzynka_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    # Identyfikator obiektu ``x:AppPassword`` na serwerze poczty.
    stalwart_id: Mapped[str] = mapped_column(String(64))
    etykieta: Mapped[str] = mapped_column(String(100), default="")
    utworzone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class NagrobekAdresu(Base):
    """Adres skrzynki, która kiedyś istniała — nie wraca do puli nazw.

    Wydanie zwolnionego adresu innej osobie oznaczałoby doręczanie jej cudzej korespondencji,
    w tym wiadomości resetujących hasła. Tabela trzyma wyłącznie skrót SHA-256 adresu: to
    wystarcza, żeby odmówić ponownego wydania, i nie przechowuje adresu usuniętego konta.
    """

    __tablename__ = "poczta_skrzynki_nagrobki"

    skrot: Mapped[str] = mapped_column(String(64), primary_key=True)
    usunieta_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
