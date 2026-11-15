# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Interfejs kont dla planów i płatności: dane konta (identyfikator, adres, nazwa, dane nabywcy) i wiadomość.

Plany i płatności (``platnosci``, ``lejek``, ``plany_reczne``, ``przeniesienie_planow``,
``zachowanie_danych``) nie importują modeli ani modułów kont, tylko ten moduł. Dziś czyta on wspólną bazę
Nexus Home; w programie kont (``nexus_accounts``, P1 krok 4e) te same funkcje przejdą na wewnętrzne API
programu kont.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import accounts as konta
from nexus_accounts import app_events as zdarzenia_aplikacji
from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import queue as kolejka
from nexus_home.db import Database
from nexus_home.models.konta import PortalUser
from nexus_home.models.zdarzenia_aplikacji import TYP_DANE_PONAD_PLAN

__all__ = [
    "TYP_DANE_PONAD_PLAN",
    "KontoKlienta",
    "identyfikatory_w_domenie",
    "konta_z_dawnym_planem",
    "konto",
    "konto_po_adresie",
    "liczba_kont",
    "usun_konto",
    "wyslij_raz",
    "zglos_aplikacjom",
    "zmien_dawny_plan",
]


@dataclass(frozen=True)
class KontoKlienta:
    id: uuid.UUID
    email: str
    name: str
    active: bool
    company: str = ""
    nip: str = ""
    adres_linia: str = ""
    adres_kod_pocztowy: str = ""
    adres_miasto: str = ""


def _konto(rekord: PortalUser) -> KontoKlienta:
    return KontoKlienta(
        id=rekord.id,
        email=rekord.email,
        name=rekord.name,
        active=rekord.active,
        company=rekord.company or "",
        nip=rekord.nip or "",
        adres_linia=rekord.adres_linia or "",
        adres_kod_pocztowy=rekord.adres_kod_pocztowy or "",
        adres_miasto=rekord.adres_miasto or "",
    )


async def konto(session: AsyncSession, konto_id: uuid.UUID) -> KontoKlienta | None:
    rekord = await session.get(PortalUser, konto_id)
    return _konto(rekord) if rekord is not None else None


async def konto_po_adresie(session: AsyncSession, email: str) -> KontoKlienta | None:
    rekord = await session.scalar(select(PortalUser).where(PortalUser.email == email.strip().lower()))
    return _konto(rekord) if rekord is not None else None


async def identyfikatory_w_domenie(session: AsyncSession, domena: str) -> set[str]:
    """Identyfikatory (tekst) kont z adresem ``@<domena>``."""
    return {
        str(wiersz)
        for wiersz in await session.scalars(select(PortalUser.id).where(PortalUser.email.like(f"%@{domena}")))
    }


async def liczba_kont(session: AsyncSession, *, tylko_aktywowane: bool = False) -> int:
    zapytanie = select(func.count()).select_from(PortalUser)
    if tylko_aktywowane:
        zapytanie = zapytanie.where(PortalUser.aktywowane_at.is_not(None))
    return int(await session.scalar(zapytanie) or 0)


async def zmien_dawny_plan(session: AsyncSession, dawny: str, nowy: str) -> int:
    """Zmienia kod planu w dawnej kolumnie ``plan`` kont (przejście na plany platformy); zwraca liczbę."""
    zmiana = await session.execute(update(PortalUser).where(PortalUser.plan == dawny).values(plan=nowy))
    return int(zmiana.rowcount or 0)


async def konta_z_dawnym_planem(session: AsyncSession, plan: str, domena: str) -> list[uuid.UUID]:
    """Konta z kodem ``plan`` w dawnej kolumnie ``plan`` i adresem ``@<domena>``."""
    return list(
        await session.scalars(
            select(PortalUser.id).where(PortalUser.plan == plan, PortalUser.email.endswith(f"@{domena}"))
        )
    )


async def usun_konto(session: AsyncSession, konto_id: uuid.UUID) -> bool:
    """Usuwa konto ze wszystkimi danymi kont (``konta.usun_konto``); ``False``, gdy konta nie ma."""
    rekord = await session.get(PortalUser, konto_id)
    if rekord is None:
        return False
    await konta.usun_konto(session, rekord)
    return True


async def wyslij_raz(
    database: Database, klucz: str, kod: str, konto_id: uuid.UUID, zmienne: dict[str, Any]
) -> bool:
    """Kolejkuje wiadomość poczty systemowej do konta raz dla ``klucz``; adres i imię dopisuje z konta.

    Zwraca ``False``, gdy konta nie ma albo wiadomość o tym kluczu już jest w kolejce.
    """
    async with database.session() as session:
        rekord = await konto(session, konto_id)
    if rekord is None:
        return False
    pelne = {"email": rekord.email, "imie": wiadomosci.imie(rekord.name), **zmienne}
    return await kolejka.zakolejkuj_raz(database, klucz, kod, rekord.email, pelne, konto_id=rekord.id)


async def zglos_aplikacjom(
    session: AsyncSession, typ: str, konto_id: uuid.UUID, tresc: dict[str, Any], okres: str = ""
) -> int:
    """Zdarzenie konta dla aplikacji (Nexus, Nexus Mail) w bieżącej transakcji; zwraca liczbę wpisów."""
    return await zdarzenia_aplikacji.zglos_wszystkim(session, typ, konto_id, tresc, okres=okres)
