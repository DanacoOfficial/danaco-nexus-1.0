# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Katalog kont dla planów i płatności — wykonanie na bazie programu kont (P1 krok 4e).

Te same funkcje wywołuje Nexus Home: w jednym procesie bezpośrednio (``nexus_home.account_directory``),
w osobnych programach przez wewnętrzne API (``nexus_accounts.api.internal``).
"""

from __future__ import annotations

import uuid
from dataclasses import asdict, dataclass
from typing import Any

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import accounts as konta
from nexus_accounts import app_events as zdarzenia_aplikacji
from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import queue as kolejka
from nexus_home.db import Database
from nexus_home.models.konta import PortalUser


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

    def to_json(self) -> dict[str, Any]:
        return {**asdict(self), "id": str(self.id)}

    @classmethod
    def from_json(cls, data: dict[str, Any]) -> KontoKlienta:
        return cls(**{**data, "id": uuid.UUID(str(data["id"]))})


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


async def account(session: AsyncSession, konto_id: uuid.UUID) -> KontoKlienta | None:
    rekord = await session.get(PortalUser, konto_id)
    return _konto(rekord) if rekord is not None else None


async def account_by_email(session: AsyncSession, email: str) -> KontoKlienta | None:
    rekord = await session.scalar(select(PortalUser).where(PortalUser.email == email.strip().lower()))
    return _konto(rekord) if rekord is not None else None


async def ids_in_domain(session: AsyncSession, domena: str) -> set[str]:
    zapytanie = select(PortalUser.id).where(PortalUser.email.like(f"%@{domena}"))
    return {str(wiersz) for wiersz in await session.scalars(zapytanie)}


async def count_accounts(session: AsyncSession, *, tylko_aktywowane: bool = False) -> int:
    zapytanie = select(func.count()).select_from(PortalUser)
    if tylko_aktywowane:
        zapytanie = zapytanie.where(PortalUser.aktywowane_at.is_not(None))
    return int(await session.scalar(zapytanie) or 0)


async def change_legacy_plan(session: AsyncSession, dawny: str, nowy: str) -> int:
    zmiana = await session.execute(update(PortalUser).where(PortalUser.plan == dawny).values(plan=nowy))
    return int(zmiana.rowcount or 0)


async def accounts_with_legacy_plan(session: AsyncSession, plan: str, domena: str) -> list[uuid.UUID]:
    zapytanie = select(PortalUser.id).where(PortalUser.plan == plan, PortalUser.email.endswith(f"@{domena}"))
    return list(await session.scalars(zapytanie))


async def delete_account(session: AsyncSession, konto_id: uuid.UUID) -> bool:
    rekord = await session.get(PortalUser, konto_id)
    if rekord is None:
        return False
    await konta.usun_konto(session, rekord)
    return True


async def send_once(
    database: Database, klucz: str, kod: str, konto_id: uuid.UUID, zmienne: dict[str, Any]
) -> bool:
    async with database.session() as session:
        rekord = await account(session, konto_id)
    if rekord is None:
        return False
    pelne = {"email": rekord.email, "imie": wiadomosci.imie(rekord.name), **zmienne}
    return await kolejka.zakolejkuj_raz(database, klucz, kod, rekord.email, pelne, konto_id=rekord.id)


async def notify_apps(
    session: AsyncSession, typ: str, konto_id: uuid.UUID, tresc: dict[str, Any], okres: str = ""
) -> int:
    return await zdarzenia_aplikacji.zglos_wszystkim(session, typ, konto_id, tresc, okres=okres)
