# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/plans_manual.py
# Responsibility:   Implements plans_manual.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Plany nadawane ręcznie przez administratora: przydziały kredytów bez faktur (ADR-0015).

Plan ``bez_limitu`` (właściciel instalacji) dostaje jeden duży przydział przy nadaniu. Plan ``pro_goscinny``
ma limity i uprawnienia planu Professional, ale nie ma subskrypcji, więc nie ma faktur, z których
odnawiają się kredyty. Tę rolę przejmuje ``odnow_przydzialy``: co miesiąc kalendarzowy dopisuje kontom
z planem gościnnym przydział planu Professional (jeden wpis na konto i miesiąc; drugi o tym samym
kluczu nic nie zmienia).
Pętla usługi woła ją razem z przeglądem zachowania danych (``zachowanie_danych.petla``), a ręcznie —
``nexus-home-cli konta-startowe`` i ``nexus-home-cli zachowanie-danych wykonaj``.

``nadaj_plan`` (``nexus-home-cli konto plan``, konta startowe) nadaje plan ręczny; konto odczytuje przez
``account_directory``. Plan ręczny nadaje się wyłącznie kontom bez subskrypcji Stripe, bo odnawiana
subskrypcja nadpisałaby go przy kolejnym zdarzeniu.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import select

from nexus_home import account_directory
from nexus_home.admin_actions import BladAdministracji, zapisz_czynnosc
from nexus_home.db import Database, utcnow
from nexus_home.payments import credits as kredyty
from nexus_home.payments.model import STATUS_AKTYWNA, STATUS_BRAK, STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.payments.plans import (
    PLAN_BEZ_LIMITU,
    PLAN_DOMYSLNY,
    PLAN_PRO_GOSCINNY,
    PLANY_RECZNE,
    PlanKatalogu,
)

CZYNNOSC_PLAN = "plan"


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


async def nadaj_plan(database: Database, email: str, *, cofnij: bool, plan: str = PLAN_BEZ_LIMITU.kod) -> str:
    """Nadaje plan ręczny (``bez_limitu`` albo ``pro_goscinny``) kontu o adresie ``email`` albo (``cofnij``)
    przywraca plan bezpłatny."""
    async with database.session() as session:
        konto = await account_directory.konto_po_adresie(session, email)
    if konto is None:
        raise BladAdministracji(f"Nie ma konta o adresie {email.strip().lower()}.")
    return await nadaj_plan_kontu(database, konto.id, cofnij=cofnij, plan=plan)


async def nadaj_plan_kontu(
    database: Database, konto_id: uuid.UUID, *, cofnij: bool, plan: str = PLAN_BEZ_LIMITU.kod
) -> str:
    """Plany ręczne nie mają subskrypcji Stripe ani płatności i nie wygasają."""
    pozycja = PLANY_RECZNE.get(plan)
    if pozycja is None:
        raise BladAdministracji(f"Plan {plan} nie jest planem nadawanym ręcznie: {', '.join(PLANY_RECZNE)}.")
    async with database.session() as session:
        klucz = str(konto_id)
        subskrypcja = await session.scalar(
            select(Subskrypcja).where(Subskrypcja.uzytkownik == klucz).with_for_update()
        )
        if (
            subskrypcja is not None
            and subskrypcja.stripe_subscription_id
            and (subskrypcja.status in STATUSY_UPRAWNIAJACE)
        ):
            raise BladAdministracji(
                "Konto ma subskrypcję Stripe. Najpierw zrezygnuj z niej w rozliczeniach, potem zmień plan."
            )
        if subskrypcja is None:
            subskrypcja = Subskrypcja(uzytkownik=klucz, plan_kod=PLAN_DOMYSLNY, status=STATUS_BRAK)
            session.add(subskrypcja)
        if cofnij:
            if subskrypcja.plan_kod != pozycja.kod:
                raise BladAdministracji(f"Konto nie ma planu {pozycja.kod}.")
            subskrypcja.plan_kod, subskrypcja.status = PLAN_DOMYSLNY, STATUS_BRAK
        else:
            subskrypcja.plan_kod, subskrypcja.status, subskrypcja.okres = (
                pozycja.kod,
                STATUS_AKTYWNA,
                "",
            )
            # Plan ręczny nie kończy się z powodu braku opłaty: odliczanie zachowania danych go nie dotyczy.
            subskrypcja.wygasla_at = subskrypcja.dane_usuniete_at = None
        subskrypcja.updated_at = utcnow()
        zapisz_czynnosc(session, konto_id, CZYNNOSC_PLAN, {"plan": subskrypcja.plan_kod})
    if cofnij:
        return (
            f"Plan {PLAN_DOMYSLNY} przywrócony. Saldo kredytów zostaje bez zmian — jeśli ma zniknąć, "
            "skoryguj je osobno."
        )
    saldo = await przydziel(database, konto_id, pozycja)
    return f"Plan {pozycja.kod} nadany; saldo kredytów: {saldo}."

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
