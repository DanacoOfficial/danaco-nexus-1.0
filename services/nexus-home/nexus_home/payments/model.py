# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/model.py
# Responsibility:   Implements model.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tabele modułu płatności: plany, subskrypcje, faktury, kupony i dziennik zdarzeń Stripe.

Tabele rejestrują się na ``nexus_home.db.Base`` przy imporcie modułu (``nexus_home.models.payments``),
czyli przed wywołaniem ``create_schema``.
Kwoty są zapisane w groszach (liczby całkowite), nigdy jako liczby zmiennoprzecinkowe.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, JsonType, UtcDateTime, utcnow

# Stany subskrypcji w Nexusie (wartości kolumny ``status``).
STATUS_BRAK = "brak"
STATUS_AKTYWNA = "aktywna"
STATUS_ZALEGLA = "zalegla"
STATUS_ANULOWANA = "anulowana"
STATUS_NIEPELNA = "niepelna"
# Zaległa płatność to okres łaski Stripe — plan nadal działa.
STATUSY_UPRAWNIAJACE = frozenset({STATUS_AKTYWNA, STATUS_ZALEGLA})


class Plan(Base):
    """Plan sprzedażowy: nazwa, opis, ceny w groszach i limity egzekwowane przez serwer.

    Zawartość tabeli, z kwotami netto, pochodzi z katalogu planów w kodzie
    (``nexus_home.payments.plans``); klient nigdy nie ustala ceny.
    """

    __tablename__ = "platnosci_plany"

    kod: Mapped[str] = mapped_column(String(30), primary_key=True)
    nazwa: Mapped[str] = mapped_column(String(60))
    opis: Mapped[str] = mapped_column(Text, default="")
    cena_miesiac_gr: Mapped[int] = mapped_column(Integer, default=0)
    cena_rok_gr: Mapped[int] = mapped_column(Integer, default=0)
    # Limity planu, na przykład {"zadania_rownolegle": 4, "automatyzacje": 20, "skrzynki": 1}.
    limity: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    kolejnosc: Mapped[int] = mapped_column(Integer, default=0)
    aktywny: Mapped[bool] = mapped_column(Boolean, default=True)
    # Identyfikatory cen Stripe poznane po kluczu wyszukiwania (kasa, zdarzenia subskrypcji). Pozycja
    # faktury w nowszym API Stripe niesie sam identyfikator ceny, bez klucza wyszukiwania.
    stripe_cena_miesiac: Mapped[str | None] = mapped_column(String(64), nullable=True)
    stripe_cena_rok: Mapped[str | None] = mapped_column(String(64), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


#: Kolumny dopisane do istniejącej tabeli planów — ``create_all`` ich nie doda (``Database.create_schema``).
COLUMNS: list[tuple[str, str, str, str]] = [
    ("platnosci_plany", "stripe_cena_miesiac", "VARCHAR(64)", "VARCHAR(64)"),
    ("platnosci_plany", "stripe_cena_rok", "VARCHAR(64)", "VARCHAR(64)"),
    ("platnosci_subskrypcje", "wygasla_at", "TIMESTAMP WITH TIME ZONE", "DATETIME"),
    ("platnosci_subskrypcje", "dane_usuniete_at", "TIMESTAMP WITH TIME ZONE", "DATETIME"),
]


class Subskrypcja(Base):
    """Subskrypcja użytkownika: plan, okres rozliczeniowy, stan i powiązania ze Stripe."""

    __tablename__ = "platnosci_subskrypcje"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    uzytkownik: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    plan_kod: Mapped[str] = mapped_column(String(30), default="")
    status: Mapped[str] = mapped_column(String(20), default=STATUS_BRAK, index=True)
    # miesiac albo rok (pusty, dopóki nie ma płatnej subskrypcji).
    okres: Mapped[str] = mapped_column(String(10), default="")
    stripe_customer_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    stripe_subscription_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    okres_od: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    okres_do: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    anuluj_na_koniec: Mapped[bool] = mapped_column(Boolean, default=False)
    kupon: Mapped[str] = mapped_column(String(64), default="")
    # Czas utworzenia (w Stripe) ostatniego zastosowanego zdarzenia ``customer.subscription.*``.
    # Zdarzenie starsze — ponowione po błędzie albo doręczone z opóźnieniem — nie cofa stanu.
    zdarzenie_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Brak opłaty: chwila, w której Home zauważył utratę płatnego planu — od niej liczy się
    # okres zachowania danych (``zachowanie_danych``); puste, gdy plan jest opłacony albo go nie było.
    wygasla_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Chwila zgłoszenia aplikacjom usunięcia danych ponad plan bezpłatny; puste, dopóki nie zgłoszono.
    dane_usuniete_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class Faktura(Base):
    """Faktura Stripe: kwota, stan zapłaty i adresy do pobrania dokumentu."""

    __tablename__ = "platnosci_faktury"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    stripe_invoice_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    uzytkownik: Mapped[str] = mapped_column(String(100), default="", index=True)
    numer: Mapped[str] = mapped_column(String(60), default="")
    kwota_gr: Mapped[int] = mapped_column(Integer, default=0)
    waluta: Mapped[str] = mapped_column(String(3), default="pln")
    # open | paid | uncollectible | void | draft – stan nadany przez Stripe.
    status: Mapped[str] = mapped_column(String(20), default="")
    pdf_url: Mapped[str] = mapped_column(Text, default="")
    strona_url: Mapped[str] = mapped_column(Text, default="")
    wystawiona_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    oplacona_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class Kupon(Base):
    """Kod rabatowy Stripe (kod promocyjny) sprawdzony przed zakupem."""

    __tablename__ = "platnosci_kupony"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    kod: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    stripe_promotion_id: Mapped[str] = mapped_column(String(64), default="")
    stripe_coupon_id: Mapped[str] = mapped_column(String(64), default="")
    rabat_procent: Mapped[int] = mapped_column(Integer, default=0)
    rabat_gr: Mapped[int] = mapped_column(Integer, default=0)
    waluta: Mapped[str] = mapped_column(String(3), default="pln")
    opis: Mapped[str] = mapped_column(String(200), default="")
    aktywny: Mapped[bool] = mapped_column(Boolean, default=True)
    wygasa_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    sprawdzony_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class ZdarzenieStripe(Base):
    """Dziennik zdarzeń webhooka. Klucz główny to identyfikator zdarzenia Stripe.

    Zapis powstaje przed jakąkolwiek zmianą stanu, więc powtórzone doręczenie tego
    samego zdarzenia jest rozpoznawane po kluczu głównym. Zdarzenie przetworzone albo
    pominięte zostaje pominięte; zdarzenie z błędem albo osierocone (proces przerwany
    w trakcie) przejmuje ponowne doręczenie albo pętla procesu roboczego — skutki są
    idempotentne (przydział kredytów po obiekcie Stripe, stan subskrypcji po czasie zdarzenia).
    """

    __tablename__ = "platnosci_zdarzenia"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    typ: Mapped[str] = mapped_column(String(60), index=True)
    # przyjete | w_toku | przetworzone | pominiete | blad | porzucone
    status: Mapped[str] = mapped_column(String(20), default="przyjete", index=True)
    blad: Mapped[str] = mapped_column(Text, default="")
    ladunek: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    otrzymane_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)
    przetworzone_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Ile razy zdarzenie zaczęto przetwarzać i kiedy ostatnio (przejęcie po błędzie albo osieroceniu).
    proby: Mapped[int] = mapped_column(Integer, default=0)
    podjete_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), nullable=True)
    # Stan subskrypcji sprzed pierwszej próby: ponowienie po częściowym skutku wysyła tę samą
    # wiadomość, co pierwsza próba (porównanie „przed” i „po”), zamiast żadnej.
    stan_przed: Mapped[dict[str, Any] | None] = mapped_column(JsonType, nullable=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
