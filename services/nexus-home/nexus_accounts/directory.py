# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/directory.py
# Responsibility:   Implements directory.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Katalog kont dla planów i płatności — wykonanie na bazie programu kont (P1 krok 4e).

Te same funkcje wywołuje Nexus Home: w jednym procesie bezpośrednio (``nexus_home.account_directory``),
w osobnych programach przez wewnętrzne API (``nexus_accounts.api.internal``).
"""

from __future__ import annotations

import uuid
from dataclasses import asdict, dataclass
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import accounts as konta
from nexus_accounts import app_events as zdarzenia_aplikacji
from nexus_accounts import consents as zgody
from nexus_accounts.attempt_limits import TrwalyLimit
from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import queue as kolejka
from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser
from nexus_home.models.consents import PortalZgoda

ZA_DUZO_PROB = "Zbyt wiele prób z tego adresu. Spróbuj za 15 minut."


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
    email_verified: bool = False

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
        email_verified=rekord.email_confirmed_at is not None,
    )


@dataclass(frozen=True)
class SesjaKonta:
    konto: KontoKlienta
    haslo_do_zmiany: bool


async def session_account(database: Database, token: str) -> SesjaKonta:
    """Konto sesji przeglądarki (ciasteczko); 401 bez ważnej sesji, 403 dla konta nieaktywnego."""
    rekord = await konta.konto_tokenu_sesji(database, token)
    return SesjaKonta(_konto(rekord), bool(rekord.haslo_do_zmiany))


async def entrustment(session: AsyncSession, konto_id: uuid.UUID) -> dict[str, str] | None:
    """Ostatnia akceptacja umów powierzenia konta (rejestr zgód) albo ``None``."""
    zgoda = await session.scalar(
        select(PortalZgoda)
        .where(PortalZgoda.user_id == konto_id, PortalZgoda.rodzaj == "powierzenie")
        .order_by(PortalZgoda.created_at.desc())
        .limit(1)
    )
    if zgoda is None:
        return None
    return {
        "wersja_regulaminu": zgoda.regulamin_wersja,
        "wersja_polityki": zgoda.polityka_wersja,
        "at": zgoda.created_at.isoformat(),
    }


async def record_purchase_consents(
    database: Database, konto_id: uuid.UUID, kwota_brutto_gr: int | None
) -> None:
    async with database.session() as session:
        await zgody.zapisz_zgody_zakupu(session, konto_id, kwota_brutto_gr)


async def check_password(
    database: Database, konto_id: uuid.UUID, haslo: str, licznik: str, adres: str, prob: int
) -> bool:
    """Hasło konta z limitem nieudanych prób ``licznik`` dla adresu ``adres`` (429 po przekroczeniu)."""
    limit = TrwalyLimit(database, licznik, prob)
    if await limit.zablokowany(adres):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB)
    async with database.session() as session:
        rekord = await session.get(PortalUser, konto_id)
        zgodne = rekord is not None and konta.haslo_zgodne(rekord, haslo)
    await (limit.sukces(adres) if zgodne else limit.porazka(adres))
    return zgodne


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

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
