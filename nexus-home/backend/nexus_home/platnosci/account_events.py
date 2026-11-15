# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Obsługa zdarzeń konta po stronie płatności: usunięcie konta i sekcje eksportu danych (RODO art. 20)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home import account_events, lejek
from nexus_home.db import Database
from nexus_home.platnosci import kredyty
from nexus_home.platnosci.kredyty import RuchKredytow, SaldoKredytow
from nexus_home.platnosci.model import STATUSY_UPRAWNIAJACE, Faktura, Subskrypcja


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
