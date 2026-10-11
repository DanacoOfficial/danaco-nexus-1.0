"""Usługi Nexus Home dla serwerów aplikacji (klucz aplikacji): rozliczenie konta i kredyty.

Aplikacja liczy koszt pracy własnym cennikiem, a Home prowadzi księgę: sprawdza saldo przed zleceniem,
przyjmuje obciążenie po pracy i podaje plan, usługi i limity, które aplikacja egzekwuje u siebie.
Rozlicza się zawsze samo konto; pole ``konto_rozliczeniowe`` zostaje w odpowiedziach dla zgodności
aplikacji z czasów grup.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from nexus_home.db import Database
from nexus_home.models.konta import PortalUser
from nexus_home.platnosci import kredyty, powiadomienia
from nexus_home.platnosci.uprawnienia import limity_uzytkownika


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
    """Plan, usługi, limity i saldo konta."""
    await _aktywne(database, owner)
    limity = await limity_uzytkownika(database, str(owner))
    return {
        "sub": str(owner),
        "plan": limity.plan,
        "nazwa_planu": limity.nazwa_planu,
        "status": limity.status,
        "uslugi": list(limity.uslugi),
        "krotnosc_agenta": limity.krotnosc_agenta,
        "limity": limity.mapa(),
        "grupa": None,
        "konto_rozliczeniowe": str(owner),
        "kredyty": (await kredyty.stan(database, owner)).mapa(),
    }


async def przed_zleceniem(database: Database, owner: uuid.UUID) -> dict[str, Any]:
    """Czy saldo konta wystarcza na nowe zlecenie."""
    await _aktywne(database, owner)
    try:
        await kredyty.sprawdz_przed_zleceniem(database, owner)
        wystarczy = True
    except kredyty.BrakKredytow:
        wystarczy = False
    return {"wystarczy": wystarczy, "kredyty": (await kredyty.stan(database, owner)).mapa()}


@dataclass(frozen=True)  # bramka: bez-mutacji — zamrożenie nie zmienia działania
class ZgloszenieObciazenia:
    klucz: str
    kredyty: int
    opis: str
    przebieg: uuid.UUID | None
    szczegoly: dict[str, Any]


def _przekroczyl_ostrzezenie(po: kredyty.StanKredytow, zaksiegowane: int) -> bool:
    """Czy to obciążenie przeniosło wykorzystanie przydziału przez próg ostrzeżenia (dostęp jeszcze jest)."""
    przed = kredyty.StanKredytow(po.saldo + zaksiegowane, po.przydzielone, po.zuzyte - zaksiegowane)
    return (
        po.przydzielone > 0
        and po.saldo >= kredyty.PROG_ZLECENIA
        and kredyty.udzial_zuzycia(przed) < kredyty.PROG_OSTRZEZENIA <= kredyty.udzial_zuzycia(po)
    )


async def obciaz(
    database: Database, aplikacja: str, owner: uuid.UUID, zgloszenie: ZgloszenieObciazenia
) -> dict[str, Any]:
    """Obciążenie konta; klucz jest jednorazowy w obrębie aplikacji.

    Konto zablokowane po zakończeniu pracy nadal płaci za tę pracę — odmowa dotyczy tylko konta nieznanego.
    """
    async with database.session() as session:
        if await session.get(PortalUser, owner) is None:
            raise KontoNiedostepne("konto_nieznane")
    wynik = await kredyty.obciaz_raz(
        database,
        owner,
        zgloszenie.kredyty,
        zgloszenie.opis,
        f"{aplikacja}:{zgloszenie.klucz}",
        zgloszenie.przebieg,
        {**zgloszenie.szczegoly, "aplikacja": aplikacja, "konto": str(owner)},
    )
    stan = await kredyty.stan(database, owner)
    przekroczyl_prog = wynik.saldo + wynik.zaksiegowane >= kredyty.PROG_ZLECENIA > wynik.saldo
    if not wynik.powtorzone and przekroczyl_prog and stan.przydzielone > 0:
        plan = (await limity_uzytkownika(database, str(owner))).plan
        await powiadomienia.dostep_wyczerpany(database, owner, f"{aplikacja}:{zgloszenie.klucz}", plan)
    elif not wynik.powtorzone and _przekroczyl_ostrzezenie(stan, wynik.zaksiegowane):
        plan = (await limity_uzytkownika(database, str(owner))).plan
        await powiadomienia.dostep_konczy_sie(database, owner, plan)
    return {
        "zaksiegowane": wynik.zaksiegowane,
        "powtorzone": wynik.powtorzone,
        "konto_rozliczeniowe": str(owner),
        "kredyty": stan.mapa(),
    }
