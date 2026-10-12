"""Plany nadawane ręcznie przez administratora: przydziały kredytów bez faktur (ADR-0015).

Plan ``bez_limitu`` (właściciel instalacji) dostaje jeden duży przydział przy nadaniu. Plan ``pro_goscinny``
ma limity i uprawnienia planu Professional, ale nie ma subskrypcji, więc nie ma faktur, z których
odnawiają się kredyty. Tę rolę przejmuje ``odnow_przydzialy``: co miesiąc kalendarzowy dopisuje kontom z planem
gościnnym przydział planu Professional (jeden wpis na konto i miesiąc, drugi o tym samym kluczu nic nie zmienia).
Pętla usługi woła ją razem z przeglądem zachowania danych (``zachowanie_danych.petla``), a ręcznie —
``nexus-home-cli konta-startowe`` i ``nexus-home-cli zachowanie-danych wykonaj``.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import select

from nexus_home.db import Database, utcnow
from nexus_home.platnosci import kredyty
from nexus_home.platnosci.model import STATUS_AKTYWNA, Subskrypcja
from nexus_home.platnosci.plany import PLAN_BEZ_LIMITU, PLAN_PRO_GOSCINNY, PlanKatalogu


def okres_miesiaca(teraz: datetime | None = None) -> str:
    """Miesiąc kalendarzowy przydziału, ``RRRR-MM``."""
    return (teraz or utcnow()).strftime("%Y-%m")


def klucz_przydzialu(plan: str, konto: uuid.UUID, teraz: datetime | None = None) -> str:
    """Klucz idempotencji przydziału: właściciel — raz na konto, plan gościnny — raz na konto i miesiąc."""
    if plan == PLAN_BEZ_LIMITU.kod:
        return f"wlasciciel:{konto}"
    return f"{plan}:{konto}:{okres_miesiaca(teraz)}"


async def przydziel(
    database: Database, konto: uuid.UUID, pozycja: PlanKatalogu, teraz: datetime | None = None
) -> int:
    """Dopisuje przydział planu ręcznego na bieżący okres; zwraca saldo po operacji."""
    klucz = klucz_przydzialu(pozycja.kod, konto, teraz)
    if pozycja.kod == PLAN_BEZ_LIMITU.kod:
        return await kredyty.przydziel(
            database, konto, pozycja.kredyty_okresowo, "plan", f"Plan {pozycja.nazwa}", klucz_stripe=klucz
        )
    return await kredyty.przydziel_okres_planu(
        database, konto, pozycja.nazwa, pozycja.kredyty_okresowo, klucz, okres_miesiaca(teraz)
    )


async def odnow_przydzialy(database: Database, teraz: datetime | None = None) -> int:
    """Dopisuje przydział miesiąca kontom z planem gościnnym; zwraca liczbę sprawdzonych kont."""
    async with database.session() as session:
        wlasciciele = list(
            (
                await session.scalars(
                    select(Subskrypcja.uzytkownik).where(
                        Subskrypcja.plan_kod == PLAN_PRO_GOSCINNY.kod, Subskrypcja.status == STATUS_AKTYWNA
                    )
                )
            ).all()
        )
    sprawdzone = 0
    for uzytkownik in wlasciciele:
        try:
            konto = uuid.UUID(uzytkownik)
        except ValueError:
            continue
        await przydziel(database, konto, PLAN_PRO_GOSCINNY, teraz)
        sprawdzone += 1
    return sprawdzone
