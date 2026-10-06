"""Tabele pomiaru lejka sprzedażowego (plan lejka S17): konta testowe, źródło wejścia, zdarzenia,
parametry raportu marży (S36).

Tabele są nowe i wyłącznie dodające (``create_all``), więc cofnięcie wydania ich nie potrzebuje.
Nie niosą treści pracy ani adresów: konto to identyfikator, zdarzenie to nazwa z zamkniętej
listy (``nexus.lejek.zdarzenia``), a źródło wejścia to parametry kampanii, ścieżka strony
wejścia i sama domena odsyłająca. Widoki do zestawień zakłada polecenie operatora
(``nexus-cli lejek widoki``, ``nexus.lejek.widoki``).
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import Base, IdType, JsonType, UtcDateTime, utcnow


class KontoTestowe(Base):
    """Konto testowe albo wewnętrzne — wykluczane z każdego zestawienia lejka."""

    __tablename__ = "lejek_konta_testowe"

    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    #: Skąd wiadomo, że to test: „konto-testowe” (polecenie), „adres-wewnetrzny”, „recznie”.
    powod: Mapped[str] = mapped_column(String(40), default="")
    oznaczone_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class ZrodloWejscia(Base):
    """Źródło pierwszego wejścia konta: kampania, strona wejścia, domena odsyłająca.

    Jeden wiersz na konto — pierwsze wejście, później nie nadpisywane. Zapis tylko przy
    włączonym ``NEXUS_LEJEK_ZRODLO_WEJSCIA`` (po wejściu w życie polityki prywatności 1.4).
    """

    __tablename__ = "lejek_zrodla_wejscia"

    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    utm_source: Mapped[str] = mapped_column(String(100), default="")
    utm_medium: Mapped[str] = mapped_column(String(100), default="")
    utm_campaign: Mapped[str] = mapped_column(String(100), default="")
    utm_content: Mapped[str] = mapped_column(String(100), default="")
    utm_term: Mapped[str] = mapped_column(String(100), default="")
    #: Ścieżka strony, na którą ktoś wszedł (bez zapytania), np. „/wyprobuj”.
    strona_wejscia: Mapped[str] = mapped_column(String(200), default="")
    #: Sama domena odsyłająca, bez ścieżki i zapytania; wejścia z własnej witryny są puste.
    domena_odsylajaca: Mapped[str] = mapped_column(String(253), default="")
    #: Znacznik wezwania do działania z odsyłacza (parametr „z”), np. „cennik-pro”.
    wezwanie: Mapped[str] = mapped_column(String(60), default="")
    zapisane_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class ParametrMarzy(Base):
    """Parametr raportu marży planów (plan lejka S36): kurs, VAT, prowizja Stripe, koszt kont silnika.

    Wartość to liczba dziesiętna zapisana tekstem (widok rzutuje ją na NUMERIC). Lista nazw i ich
    znaczenie: ``nexus.lejek.marza.PARAMETRY``; ustawia je operator (``nexus-cli lejek marza``).
    """

    __tablename__ = "lejek_parametry_marzy"

    nazwa: Mapped[str] = mapped_column(String(40), primary_key=True)
    wartosc: Mapped[str] = mapped_column(String(40))
    zmieniono_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class ZdarzenieLejka(Base):
    """Zdarzenie lejka zapisywane w chwili, gdy zachodzi (reszta wynika z danych, zob. widoki)."""

    __tablename__ = "lejek_zdarzenia"
    __table_args__ = (Index("ix_lejek_zdarzenia_konto_zdarzenie", "konto_id", "zdarzenie"),)

    id: Mapped[int] = mapped_column(IdType, primary_key=True, autoincrement=True)
    konto_id: Mapped[uuid.UUID] = mapped_column(Uuid)
    zdarzenie: Mapped[str] = mapped_column(String(40))
    chwila: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    #: Wyłącznie pola z listy ``nexus.lejek.zdarzenia.SZCZEGOLY`` (plan, okres, kwota).
    szczegoly: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
