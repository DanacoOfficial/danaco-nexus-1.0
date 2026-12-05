# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/account_events.py
# Responsibility:   Implements account_events.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Obsługa zdarzeń konta po stronie płatności (``nexus_home.account_events``).

Usunięcie konta (rozliczenia, zakończenie subskrypcji Stripe), sekcje eksportu danych (RODO art. 20), plan
w profilu i w podsumowaniu administratora, lejek przy rejestracji i aktywacji, plan płatny wybrany przy
rejestracji, plany kont startowych, synchronizacja nabywcy Stripe po zmianie danych konta.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home import account_events
from nexus_home import funnel as lejek
from nexus_home.db import Database
from nexus_home.payments import credits as kredyty
from nexus_home.payments import sync_buyers as synchronizacja_nabywcy
from nexus_home.payments.configuration import OKRESY
from nexus_home.payments.credits import RuchKredytow, SaldoKredytow
from nexus_home.payments.model import STATUS_BRAK, STATUSY_UPRAWNIAJACE, Faktura, Subskrypcja
from nexus_home.payments.permissions import limity_uzytkownika
from nexus_home.payments.plans import PLANY_RECZNE, pozycja_katalogu


def _czas(wartosc: datetime | None) -> str | None:
    return wartosc.isoformat() if wartosc else None


async def subskrypcja_do_zakonczenia(session: AsyncSession, konto_id: uuid.UUID) -> str:
    """Identyfikator odnawianej subskrypcji Stripe konta (do zakończenia teraz) albo pusty napis."""
    subskrypcja = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto_id)))
    if (
        subskrypcja is not None
        and subskrypcja.stripe_subscription_id
        and subskrypcja.status in STATUSY_UPRAWNIAJACE
    ):
        return subskrypcja.stripe_subscription_id
    return ""


@account_events.przy_usunieciu_konta
async def usun_rozliczenia_konta(session: AsyncSession, konto_id: uuid.UUID) -> None:
    """Subskrypcja ze Stripe zostaje dla zdarzeń i faktur (dokumenty księgowe); reszta rozliczeń znika."""
    subskrypcja = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto_id)))
    if subskrypcja is not None and not (subskrypcja.stripe_customer_id or subskrypcja.stripe_subscription_id):
        await session.delete(subskrypcja)
    await session.execute(delete(RuchKredytow).where(RuchKredytow.owner_id == konto_id))
    await session.execute(delete(SaldoKredytow).where(SaldoKredytow.owner_id == konto_id))


@account_events.przy_aktywacji_konta
def zapisz_aktywacje_w_lejku(session: AsyncSession) -> None:
    lejek.zapisz(session, lejek.AKTYWACJA)


@account_events.sekcja_eksportu("subskrypcja")
async def eksport_subskrypcji(database: Database, konto_id: uuid.UUID) -> dict[str, Any] | None:
    async with database.session() as session:
        subskrypcja = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto_id)))
    if subskrypcja is None:
        return None
    return {
        "plan": subskrypcja.plan_kod,
        "status": subskrypcja.status,
        "okres": subskrypcja.okres,
        "okres_od": _czas(subskrypcja.okres_od),
        "okres_do": _czas(subskrypcja.okres_do),
        "rezygnacja_na_koniec_okresu": subskrypcja.anuluj_na_koniec,
    }


@account_events.sekcja_eksportu("faktury")
async def eksport_faktur(database: Database, konto_id: uuid.UUID) -> list[dict[str, Any]]:
    async with database.session() as session:
        faktury = (
            await session.scalars(
                select(Faktura).where(Faktura.uzytkownik == str(konto_id)).order_by(Faktura.wystawiona_at)
            )
        ).all()
    return [
        {
            "numer": faktura.numer,
            "kwota_gr": faktura.kwota_gr,
            "waluta": faktura.waluta,
            "status": faktura.status,
            "wystawiona": _czas(faktura.wystawiona_at),
            "oplacona": _czas(faktura.oplacona_at),
        }
        for faktura in faktury
    ]


@account_events.sekcja_eksportu("kredyty")
async def eksport_kredytow(database: Database, konto_id: uuid.UUID) -> dict[str, Any]:
    saldo = await kredyty.stan(database, konto_id)
    return {**saldo.mapa(), "ksiega": await kredyty.historia(database, konto_id, None)}


@account_events.pola_profilu
async def plan_w_profilu(database: Database, konto_id: uuid.UUID) -> dict[str, Any]:
    """Plan obowiązujący według subskrypcji (nie z dawnej kolumny ``plan`` konta)."""
    limity = await limity_uzytkownika(database, str(konto_id))
    return {"plan": limity.plan, "nazwa_planu": limity.nazwa_planu}


@account_events.sekcja_podsumowania
async def podsumowanie_rozliczen(database: Database, konto_id: uuid.UUID) -> list[str]:
    async with database.session() as session:
        subskrypcja = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto_id)))
    limity = await limity_uzytkownika(database, str(konto_id))
    saldo = await kredyty.stan(database, konto_id)
    tak_nie = {True: "tak", False: "nie"}
    stan_subskrypcji = subskrypcja.status if subskrypcja else STATUS_BRAK
    return [
        f"Plan: {limity.nazwa_planu} ({limity.plan}); stan subskrypcji: {stan_subskrypcji}",
        f"Stripe: klient {tak_nie[bool(subskrypcja and subskrypcja.stripe_customer_id)]}, "
        f"subskrypcja {tak_nie[bool(subskrypcja and subskrypcja.stripe_subscription_id)]}",
        f"Kredyty: saldo {saldo.saldo}, przydzielone {saldo.przydzielone}, zużyte {saldo.zuzyte}",
    ]


def plan_wybrany(kod: str) -> str:
    """Plan wybrany przy rejestracji do zestawienia lejka; pusty, gdy go nie wybrano albo jest nieznany."""
    pozycja = pozycja_katalogu(kod.strip().lower())
    return pozycja.kod if pozycja is not None and not pozycja.wewnetrzny else ""


@account_events.przy_rejestracji
def zapisz_rejestracje_w_lejku(session: AsyncSession, plan: str) -> None:
    lejek.zapisz(session, lejek.REJESTRACJA, plan_do=plan_wybrany(plan) if plan else "")


@account_events.ustaw_wybor_planu
def plan_rejestracji(kod: str, okres: str) -> dict[str, str] | None:
    """Plan płatny wybrany przy rejestracji (kod i okres) albo ``None`` dla planu bezpłatnego."""
    kod = kod.strip().lower()
    if not kod:
        return None
    pozycja = pozycja_katalogu(kod)
    if pozycja is None or pozycja.wewnetrzny:
        raise account_events.BladPlanu("Wybrany plan nie istnieje.")
    if pozycja.bezplatny:
        return None
    okres = okres.strip().lower() or "miesiac"
    if okres not in OKRESY:
        raise account_events.BladPlanu("Wybierz okres rozliczeniowy: miesiąc albo rok.")
    return {"plan": pozycja.kod, "okres": okres}


async def _plan_startowy(database: Database, konto_id: uuid.UUID) -> str:
    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto_id)))
    return str(rekord.plan_kod) if rekord is not None else ""


async def _nadaj_plan_startowy(database: Database, konto_id: uuid.UUID, plan: str) -> str:
    from nexus_home import (
        plans_manual as plany_reczne,  # plany_reczne importuje pakiet platnosci: import przy wywołaniu
    )

    return await plany_reczne.nadaj_plan_kontu(database, konto_id, cofnij=False, plan=plan)


account_events.ustaw_plany_startowe(tuple(PLANY_RECZNE), _plan_startowy, _nadaj_plan_startowy)


@account_events.przed_usunieciem_konta
async def zakoncz_subskrypcje_konta(zadanie: Any, konto_id: uuid.UUID) -> None:
    """Odnawiana subskrypcja kończy się przed usunięciem konta: Stripe nie pobierze opłaty za konto, którego
    nie będzie. Gdy Stripe nie odpowie, konto zostaje (nie ma opłaty bez konta ani konta bez rozliczenia)."""
    from fastapi import HTTPException

    from nexus_home.api import payments as platnosci_api

    async with zadanie.app.state.database.session() as session:
        subskrypcja = await subskrypcja_do_zakonczenia(session, konto_id)
    if not subskrypcja:
        return
    try:
        await platnosci_api.zakoncz_subskrypcje(zadanie, subskrypcja)
    except HTTPException as blad:
        raise account_events.UsuniecieWstrzymane(str(blad.detail)) from blad


@account_events.po_zmianie_danych
async def synchronizuj_nabywce(zadanie: Any, konto_id: uuid.UUID) -> None:
    await synchronizacja_nabywcy.po_zmianie_danych(
        zadanie.app.state.database, konto_id, getattr(zadanie.app.state, "platnosci_klient", None)
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
