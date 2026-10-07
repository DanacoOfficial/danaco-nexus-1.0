"""Usługi Nexus Home dla serwerów aplikacji (klucz aplikacji): rozliczenie konta, kredyty, konta próbne.

Aplikacja liczy koszt pracy własnym cennikiem, a Home prowadzi księgę: sprawdza saldo przed zleceniem,
przyjmuje obciążenie po pracy (z konta rozliczeniowego grupy) i podaje limity planu, które aplikacja
egzekwuje u siebie.
"""

from __future__ import annotations

import secrets
import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import delete, select

from nexus_home.api.auth import hasher
from nexus_home.db import Database
from nexus_home.konta import usun_konto
from nexus_home.models.konta import PortalUser
from nexus_home.oidc.roszczenia import PLAN_GOSCIA, grupa_konta
from nexus_home.platnosci import kredyty
from nexus_home.platnosci.grupy import konto_rozliczeniowe
from nexus_home.platnosci.model import STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.platnosci.plany import PLAN_DOMYSLNY, pozycja_katalogu
from nexus_home.platnosci.uprawnienia import limity_uzytkownika

DOMENA_KONT_PROBNYCH = "goscie.danaco-nexus.local"
NAZWA_KONTA_PROBNEGO = "Konto próbne"


class KontoNiedostepne(Exception):
    """Konto nieznane albo zablokowane — aplikacja nie może go rozliczać."""

    def __init__(self, powod: str) -> None:
        self.powod = powod


async def _aktywne(database: Database, owner: uuid.UUID) -> PortalUser:
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
    if konto is None:
        raise KontoNiedostepne("konto_nieznane")
    if not konto.active:
        raise KontoNiedostepne("konto_nieaktywne")
    return konto


async def rozliczenie(database: Database, owner: uuid.UUID) -> dict[str, Any]:
    """Plan, limity, grupa i saldo konta rozliczeniowego (dla członka grupy — założyciela)."""
    konto = await _aktywne(database, owner)
    limity = await limity_uzytkownika(database, str(owner))
    platnik = await konto_rozliczeniowe(database, owner)
    return {
        "sub": str(owner),
        "plan": limity.plan,
        "nazwa_planu": limity.nazwa_planu,
        "status": limity.status,
        "probny": limity.probny,
        "konto_probne": konto.plan == PLAN_GOSCIA,
        "limity": limity.mapa(),
        "grupa": await grupa_konta(database, owner),
        "konto_rozliczeniowe": str(platnik),
        "kredyty": (await kredyty.stan(database, platnik)).mapa(),
    }


async def przed_zleceniem(database: Database, owner: uuid.UUID) -> dict[str, Any]:
    """Saldo przed nowym zleceniem; konto bez żadnego przydziału dostaje przydział startowy."""
    await _aktywne(database, owner)
    platnik = await konto_rozliczeniowe(database, owner)
    try:
        await kredyty.sprawdz_przed_zleceniem(database, platnik)
        wystarczy = True
    except kredyty.BrakKredytow:
        wystarczy = False
    return {"wystarczy": wystarczy, "kredyty": (await kredyty.stan(database, platnik)).mapa()}


@dataclass(frozen=True)  # bramka: bez-mutacji — zamrożenie nie zmienia działania
class ZgloszenieObciazenia:
    klucz: str
    kredyty: int
    opis: str
    przebieg: uuid.UUID | None
    szczegoly: dict[str, Any]


async def obciaz(
    database: Database, aplikacja: str, owner: uuid.UUID, zgloszenie: ZgloszenieObciazenia
) -> dict[str, Any]:
    """Obciążenie konta rozliczeniowego; klucz jest jednorazowy w obrębie aplikacji.

    Konto zablokowane po zakończeniu pracy nadal płaci za tę pracę — odmowa dotyczy tylko konta nieznanego.
    """
    async with database.session() as session:
        if await session.get(PortalUser, owner) is None:
            raise KontoNiedostepne("konto_nieznane")
    platnik = await konto_rozliczeniowe(database, owner)
    wynik = await kredyty.obciaz_raz(
        database,
        platnik,
        zgloszenie.kredyty,
        zgloszenie.opis,
        f"{aplikacja}:{zgloszenie.klucz}",
        zgloszenie.przebieg,
        {**zgloszenie.szczegoly, "aplikacja": aplikacja, "konto": str(owner)},
    )
    stan = await kredyty.stan(database, platnik)
    return {
        "zaksiegowane": wynik.zaksiegowane,
        "powtorzone": wynik.powtorzone,
        "konto_rozliczeniowe": str(platnik),
        "kredyty": stan.mapa(),
    }


def _kredyty_konta_probnego() -> int:
    pozycja = pozycja_katalogu(PLAN_DOMYSLNY)
    assert pozycja is not None  # katalog zawsze zawiera plan domyślny
    return pozycja.probny_kredyty


async def zaloz_konto_probne(database: Database) -> dict[str, Any]:
    """Konto „Wypróbuj” bez rejestracji: adres techniczny, losowe hasło, przydział okresu próbnego.

    Hasła nikt nie zna — do konta wchodzi wyłącznie aplikacja, która je założyła, własną sesją.
    """
    konto = PortalUser(
        email=f"probny-{secrets.token_hex(8)}@{DOMENA_KONT_PROBNYCH}",
        password_hash=hasher.hash(secrets.token_urlsafe(32)),  # bramka: bez-mutacji — długość losowego hasła
        name=NAZWA_KONTA_PROBNEGO,
        plan=PLAN_GOSCIA,
        active=True,
    )
    async with database.session() as session:
        session.add(konto)
        await session.flush()
        owner = konto.id
    await kredyty.przydziel(database, owner, _kredyty_konta_probnego(), "start", "Przydział konta próbnego")
    return {"sub": str(owner), "name": NAZWA_KONTA_PROBNEGO}


def _z_platnoscia(rekord: Subskrypcja) -> bool:
    stripe = bool(rekord.stripe_customer_id or rekord.stripe_subscription_id)
    return stripe or rekord.status in STATUSY_UPRAWNIAJACE


class UsuniecieOdrzucone(Exception):
    """Konto nie jest kontem próbnym albo ma płatność — aplikacja nie może go usunąć."""


async def usun_konto_probne(database: Database, owner: uuid.UUID) -> None:
    """Usuwa konto próbne z jego księgą kredytów; konta, którego już nie ma, nie dotyczy.

    Konto próbne mogło kupić plan: z klientem Stripe albo planem uprawniającym zostaje.
    """
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
        if konto is None:
            return
        if konto.plan != PLAN_GOSCIA or not konto.email.endswith(f"@{DOMENA_KONT_PROBNYCH}"):
            raise UsuniecieOdrzucone("To nie jest konto próbne.")
        subskrypcje = (
            await session.scalars(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(owner)))
        ).all()
        if any(_z_platnoscia(rekord) for rekord in subskrypcje):
            raise UsuniecieOdrzucone("Konto próbne ma płatność i zostaje.")
        for rekord in subskrypcje:
            await session.delete(rekord)
        await session.execute(delete(kredyty.RuchKredytow).where(kredyty.RuchKredytow.owner_id == owner))
        await session.execute(delete(kredyty.SaldoKredytow).where(kredyty.SaldoKredytow.owner_id == owner))
        await usun_konto(session, konto)
