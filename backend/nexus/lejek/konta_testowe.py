"""Znacznik kont testowych i wewnętrznych — wykluczanych z każdego zestawienia lejka.

Konto jest testowe, gdy ma wpis w ``lejek_konta_testowe`` albo przydział „konto-testowe”
w księdze kredytów (polecenie ``nexus-cli konto-testowe``). Widoki zestawień sprawdzają oba
warunki, więc konta z księgi są wykluczone także wstecz, bez żadnego zapisu. Konta z adresów
wewnętrznych (domeny firmy i domeny testowe, ``NEXUS_LEJEK_ADRESY_WEWNETRZNE``) oznacza
``oznacz_wstecz`` — lista żyje w konfiguracji, a widok SQL jej nie widzi.
"""

from __future__ import annotations

import uuid

from sqlalchemy import delete, func, select

from nexus.db import Database
from nexus.lejek.ustawienia import UstawieniaLejka
from nexus.models.lejek import KontoTestowe
from nexus.models.portal import PortalUser
from nexus.platnosci.kredyty import RuchKredytow

POWOD_POLECENIE = "konto-testowe"
POWOD_ADRES = "adres-wewnetrzny"
POWOD_RECZNIE = "recznie"


def czy_adres_wewnetrzny(email: str, ustawienia: UstawieniaLejka | None = None) -> bool:
    adres = email.strip().lower()
    lista = (ustawienia or UstawieniaLejka()).lista_adresow_wewnetrznych()
    return any(adres == pozycja or (pozycja.startswith("@") and adres.endswith(pozycja)) for pozycja in lista)


async def oznacz(database: Database, konto: uuid.UUID, powod: str = POWOD_RECZNIE) -> bool:
    """Oznacza konto jako testowe; ``False``, gdy już było oznaczone."""
    async with database.session() as session:
        if await session.get(KontoTestowe, konto) is not None:
            return False
        session.add(KontoTestowe(konto_id=konto, powod=powod[:40]))
    return True


async def odznacz(database: Database, konto: uuid.UUID) -> bool:
    """Zdejmuje znacznik ręczny albo z adresu; przydział „konto-testowe” w księdze zostaje."""
    async with database.session() as session:
        wynik = await session.execute(delete(KontoTestowe).where(KontoTestowe.konto_id == konto))
    return bool(wynik.rowcount)


async def czy_testowe(database: Database, konto: uuid.UUID) -> bool:
    async with database.session() as session:
        if await session.get(KontoTestowe, konto) is not None:
            return True
        z_ksiegi = await session.scalar(
            select(func.count())
            .select_from(RuchKredytow)
            .where(RuchKredytow.owner_id == konto, RuchKredytow.powod == POWOD_POLECENIE)
        )
    return bool(z_ksiegi)


async def oznacz_wstecz(database: Database, ustawienia: UstawieniaLejka | None = None) -> dict[str, int]:
    """Oznacza znane konta testowe: z przydziałem „konto-testowe” i z adresów wewnętrznych."""
    ustawienia = ustawienia or UstawieniaLejka()
    async with database.session() as session:
        oznaczone = set((await session.scalars(select(KontoTestowe.konto_id))).all())
        z_ksiegi = set(
            (
                await session.scalars(
                    select(RuchKredytow.owner_id).where(RuchKredytow.powod == POWOD_POLECENIE).distinct()
                )
            ).all()
        )
        konta = (await session.execute(select(PortalUser.id, PortalUser.email))).all()
        wewnetrzne = {konto for konto, email in konta if czy_adres_wewnetrzny(email, ustawienia)}
        wyniki = {"z_ksiegi": 0, "adresy_wewnetrzne": 0}
        for konto in sorted(z_ksiegi - oznaczone, key=str):
            session.add(KontoTestowe(konto_id=konto, powod=POWOD_POLECENIE))
            wyniki["z_ksiegi"] += 1
        for konto in sorted(wewnetrzne - oznaczone - z_ksiegi, key=str):
            session.add(KontoTestowe(konto_id=konto, powod=POWOD_ADRES))
            wyniki["adresy_wewnetrzne"] += 1
    return wyniki
