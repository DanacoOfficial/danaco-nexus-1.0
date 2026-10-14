"""Oświadczenia o koncie w ``id_token`` i ``userinfo``, w tym plan i usługi Nexus.

Umowa planów z 07.10.2026: Nexus One i Nexus Mail są w każdym planie, także bezpłatnym, więc każde
aktywne konto ma dostęp do wszystkich aplikacji. Asystent Nexus (rozmowy, zlecenia) wymaga usługi
``agent`` — mają ją plany z ``PLANY_UPRAWNIAJACE``. ``nexus_plan`` i ``nexus_active`` zachowują
dotychczasowe znaczenie (plan z usługą Nexus albo ``null``), a ``nexus_uslugi``
i ``nexus_krotnosc_agenta`` mówią aplikacji, co plan obejmuje.

``nexus_grupa`` zostaje w oświadczeniach dla zgodności aplikacji i zawsze jest ``null``: grup
(plan „Grupa”) już nie ma.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from nexus_home.db import Database
from nexus_home.models.konta import PortalUser
from nexus_home.oidc.klienci import APLIKACJE
from nexus_home.platnosci.uprawnienia import Limity, limity_uzytkownika

PLANY_UPRAWNIAJACE = frozenset({"premium", "professional", "ultra", "bez_limitu"})


@dataclass(frozen=True)
class UslugaNexus:
    """Plan konta w oświadczeniach: ``plan`` jest ``None``, gdy plan nie daje asystenta Nexus."""

    plan: str | None
    aktywna: bool
    uslugi: tuple[str, ...]
    krotnosc_agenta: int


BRAK_USLUGI = UslugaNexus(None, False, (), 0)


def aplikacje_z_dostepem(konto_aktywne: bool) -> list[str]:
    """Aplikacje, do których konto ma dostęp: każde aktywne konto ma wszystkie, niezależnie od planu."""
    return list(APLIKACJE) if konto_aktywne else []


async def plan_i_aktywnosc(database: Database, owner: uuid.UUID) -> UslugaNexus:
    """Plan konta, jego usługi i krotność pracy agenta; konto nieznane albo zablokowane — bez usług."""
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
    if konto is None or not konto.active:
        return BRAK_USLUGI
    return usluga_z_limitow(await limity_uzytkownika(database, str(owner)))


def usluga_z_limitow(limity: Limity) -> UslugaNexus:
    """Plan w oświadczeniach z już odczytanych limitów konta aktywnego (bez drugiego odczytu subskrypcji)."""
    uprawniony = limity.plan in PLANY_UPRAWNIAJACE
    return UslugaNexus(
        plan=limity.plan if uprawniony else None,
        aktywna=uprawniony,
        uslugi=limity.uslugi,
        krotnosc_agenta=limity.krotnosc_agenta,
    )


async def roszczenia_konta(database: Database, owner: uuid.UUID, zakresy: set[str]) -> dict[str, Any]:
    """Oświadczenia konta według zakresów; ``sub``, plan i usługi zawsze."""
    usluga = await plan_i_aktywnosc(database, owner)
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
    wynik: dict[str, Any] = {
        "sub": str(owner),
        "nexus_plan": usluga.plan,
        "nexus_active": usluga.aktywna,
        "nexus_uslugi": list(usluga.uslugi),
        "nexus_krotnosc_agenta": usluga.krotnosc_agenta,
        "nexus_apps": aplikacje_z_dostepem(bool(konto and konto.active)),
        "nexus_grupa": None,
    }
    email = konto.email if konto else ""
    nazwa = (konto.name or konto.email) if konto else ""
    if "email" in zakresy and email:
        wynik |= {"email": email, "email_verified": bool(konto and konto.email_confirmed_at)}
    if "profile" in zakresy:
        wynik |= {"name": nazwa, "locale": "pl"}
    return wynik
