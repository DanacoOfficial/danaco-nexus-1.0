# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/browser_sessions.py
# Responsibility:   Implements browser_sessions.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Sesje konta w przeglądarkach: lista, zakończenie jednej i wszystkich poza bieżącą.

Publiczny identyfikator sesji to skrót skrótu tokenu (``identyfikator``): lista nie pokazuje wartości,
którą baza trzyma jako klucz sesji. Zakończenie sesji kończy też logowania aplikacji wydane z niej
(``oidc.serwis.uniewaznij_sesje``), więc klienci z zarejestrowanym adresem wylogowania zaplecza
dostają wywołanie.
"""

from __future__ import annotations

import hashlib
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts.accounts import sesja_wazna
from nexus_accounts.mail.messages import urzadzenie as nazwa_urzadzenia
from nexus_accounts.oidc.service import uniewaznij_sesje
from nexus_home.db import utcnow
from nexus_home.models.accounts import PortalSession


class BladSesji(ValueError):
    """Sesji nie wolno zakończyć tą drogą (``biezaca``) albo jej nie ma."""

    def __init__(self, komunikat: str, *, biezaca: bool = False) -> None:
        super().__init__(komunikat)
        self.biezaca = biezaca


def identyfikator(skrot_tokenu: str) -> str:
    return hashlib.sha256(f"sesja:{skrot_tokenu}".encode()).hexdigest()[:32]


def opis(rekord: PortalSession, biezaca: str) -> dict[str, Any]:
    return {
        "id": identyfikator(rekord.token_hash),
        "biezaca": rekord.token_hash == biezaca,
        "urzadzenie": nazwa_urzadzenia(rekord.user_agent),
        "adres_ip": rekord.ip_address,
        "utworzona": rekord.created_at.isoformat(),
        "ostatnia_aktywnosc": rekord.last_seen_at.isoformat(),
        "wygasa": rekord.expires_at.isoformat(),
    }


async def _wazne(session: AsyncSession, user_id: uuid.UUID, teraz: datetime) -> list[PortalSession]:
    rekordy = (
        await session.scalars(
            select(PortalSession)
            .where(PortalSession.user_id == user_id)
            .order_by(PortalSession.last_seen_at.desc())
        )
    ).all()
    return [rekord for rekord in rekordy if sesja_wazna(rekord, teraz)]


async def lista(session: AsyncSession, user_id: uuid.UUID, biezaca: str) -> list[dict[str, Any]]:
    """Ważne sesje konta, bieżąca pierwsza."""
    wynik = [opis(rekord, biezaca) for rekord in await _wazne(session, user_id, utcnow())]
    return sorted(wynik, key=lambda wpis: not wpis["biezaca"])


async def zakoncz(session: AsyncSession, user_id: uuid.UUID, publiczny_id: str, biezaca: str) -> None:
    """Kończy sesję o podanym identyfikatorze; bieżącej nie wolno (od tego jest wylogowanie)."""
    for rekord in await _wazne(session, user_id, utcnow()):
        if identyfikator(rekord.token_hash) != publiczny_id:
            continue
        if rekord.token_hash == biezaca:
            raise BladSesji("To jest sesja, z której korzystasz. Użyj przycisku „Wyloguj się”.", biezaca=True)
        await session.delete(rekord)
        await uniewaznij_sesje(session, rekord.token_hash)
        return
    raise BladSesji("Nie znaleziono tej sesji. Mogła już wygasnąć.")


async def zakoncz_pozostale(session: AsyncSession, user_id: uuid.UUID, biezaca: str) -> int:
    """Kończy wszystkie sesje konta poza bieżącą (także wygasłe, które czekają na sprzątanie)."""
    rekordy = (await session.scalars(select(PortalSession).where(PortalSession.user_id == user_id))).all()
    liczba = 0
    for rekord in rekordy:
        if rekord.token_hash == biezaca:
            continue
        await session.delete(rekord)
        await uniewaznij_sesje(session, rekord.token_hash)
        liczba += 1
    return liczba

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
