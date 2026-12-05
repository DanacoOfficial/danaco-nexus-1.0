# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/models/funnel.py
# Responsibility:   Implements funnel.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele pomiaru lejka sprzedażowego po stronie Nexusa: źródło wejścia i zdarzenia.

Tabele są nowe i wyłącznie dodające (rewizja Alembic), więc cofnięcie wydania ich nie potrzebuje.
Nie niosą treści pracy ani adresów: konto to identyfikator, zdarzenie to nazwa z zamkniętej
listy (``nexus.funnel.events``), a źródło wejścia to parametry kampanii, ścieżka strony
wejścia i sama domena odsyłająca. Zestawienia z kontami i płatnościami należą do Nexus Home.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, IdType, JsonType, UtcDateTime, utcnow


class ZrodloWejscia(Base):
    """Źródło pierwszego wejścia konta: kampania, strona wejścia, domena odsyłająca.

    Jeden wiersz na konto — pierwsze wejście, później nie nadpisywane. Zapis tylko przy
    włączonym ``DANACO_NEXUS_1_FUNNEL_SOURCE_INPUTS`` (po wejściu w życie polityki prywatności 1.4).
    """

    __tablename__ = "lejek_zrodla_wejscia"

    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    utm_source: Mapped[str] = mapped_column(String(100), default="")
    utm_medium: Mapped[str] = mapped_column(String(100), default="")
    utm_campaign: Mapped[str] = mapped_column(String(100), default="")
    utm_content: Mapped[str] = mapped_column(String(100), default="")
    utm_term: Mapped[str] = mapped_column(String(100), default="")
    #: Ścieżka strony, na którą ktoś wszedł (bez zapytania), na przykład „/wyprobuj”.
    strona_wejscia: Mapped[str] = mapped_column(String(200), default="")
    #: Sama domena odsyłająca, bez ścieżki i zapytania; wejścia z własnej witryny są puste.
    domena_odsylajaca: Mapped[str] = mapped_column(String(253), default="")
    #: Znacznik wezwania do działania z odsyłacza (parametr „z”), na przykład „cennik-pro”.
    wezwanie: Mapped[str] = mapped_column(String(60), default="")
    zapisane_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class ZdarzenieLejka(Base):
    """Zdarzenie lejka zapisywane w chwili, gdy zachodzi w Nexusie."""

    __tablename__ = "lejek_zdarzenia"
    __table_args__ = (Index("ix_lejek_zdarzenia_konto_zdarzenie", "konto_id", "zdarzenie"),)

    id: Mapped[int] = mapped_column(IdType, primary_key=True, autoincrement=True)
    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid)
    zdarzenie: Mapped[str] = mapped_column(String(40))
    chwila: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    #: Wyłącznie pola z listy ``nexus.funnel.events.SZCZEGOLY`` (plan, okres, kwota).
    szczegoly: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
