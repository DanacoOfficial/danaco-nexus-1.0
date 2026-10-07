"""Oświadczenia o koncie w ``id_token`` i ``userinfo``, w tym stan usługi Nexus.

Decyzja właściciela: aplikacja Nexus One jest dla pełnoprawnych użytkowników
z opłaconym planem. Okres próbny planu i konto próbne (gość) mają ``nexus_active=false`` —
próbne korzystanie jest wyłącznie w przeglądarce na stronie Nexusa.

Plan wybiera się dla całego konta; członek opłaconej grupy ma plan Grupa z subskrypcji założyciela.
``nexus_grupa`` mówi aplikacji, do której grupy konto należy i z jaką rolą (wspólny zakres pracy
i zadania naraz grupy), albo ``null`` poza grupą.

Dostęp do aplikacji: Nexus (aplikacja i witryna) przyjmuje każde aktywne konto, bo okres próbny
działa w przeglądarce, a plan wyznacza tam limity; Nexus One i Nexus Mail są dla każdego aktywnego konta
(decyzja właściciela 07.10.2026; plany ustalane później).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import select

from nexus_home.db import Database
from nexus_home.models.konta import PortalUser
from nexus_home.oidc.klienci import APLIKACJE
from nexus_home.platnosci.grupy import czlonkostwo, subskrypcja_grupy
from nexus_home.platnosci.model import STATUS_AKTYWNA, STATUS_ZALEGLA, Subskrypcja

PLANY_UPRAWNIAJACE = frozenset({"osobisty", "pro", "zespol", "bez_limitu"})
# Zaległa płatność to okres łaski Stripe — plan nadal działa, jak w limitach (STATUSY_UPRAWNIAJACE).
STATUSY_OPLACONE = frozenset({STATUS_AKTYWNA, STATUS_ZALEGLA})
PLAN_GOSCIA = "probny"


@dataclass(frozen=True)
class UslugaNexus:
    """Plan konta i to, czy daje usługę Nexus w aplikacji (``plan`` jest ``None``, gdy nie daje)."""

    plan: str | None
    aktywna: bool


BRAK_USLUGI = UslugaNexus(None, False)


def _oplacona(rekord: Subskrypcja | None) -> bool:
    return (
        rekord is not None
        and rekord.status in STATUSY_OPLACONE
        and rekord.plan_kod.strip().lower() in PLANY_UPRAWNIAJACE
    )


def aplikacje_z_dostepem(konto_aktywne: bool) -> list[str]:
    """Aplikacje, do których konto ma dostęp: każde aktywne konto ma wszystkie, niezależnie od planu."""
    return list(APLIKACJE) if konto_aktywne else []


async def plan_i_aktywnosc(database: Database, owner: uuid.UUID) -> UslugaNexus:
    """Stan usługi Nexus konta: subskrypcja grupy (członek), potem własna; gość zawsze bez usługi."""
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
        if konto is None or not konto.active or konto.plan == PLAN_GOSCIA:
            return BRAK_USLUGI
        wlasna = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(owner)))
    for rekord in (await subskrypcja_grupy(database, owner), wlasna):
        if _oplacona(rekord):
            assert rekord is not None
            return UslugaNexus(rekord.plan_kod.strip().lower(), True)
    return BRAK_USLUGI


async def grupa_konta(database: Database, owner: uuid.UUID) -> dict[str, str] | None:
    """Grupa konta i jego rola w niej (``zalozyciel`` albo ``czlonek``); ``None`` poza grupą."""
    wpis = await czlonkostwo(database, owner)
    if wpis is None:
        return None
    return {"id": str(wpis.grupa_id), "rola": wpis.rola}


async def roszczenia_konta(database: Database, owner: uuid.UUID, zakresy: set[str]) -> dict[str, Any]:
    """Oświadczenia konta według zakresów; ``sub``, stan usługi i grupa zawsze."""
    usluga = await plan_i_aktywnosc(database, owner)
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
    wynik: dict[str, Any] = {
        "sub": str(owner),
        "nexus_plan": usluga.plan,
        "nexus_active": usluga.aktywna,
        "nexus_apps": aplikacje_z_dostepem(bool(konto and konto.active)),
        "nexus_grupa": await grupa_konta(database, owner),
    }
    email = konto.email if konto else ""
    potwierdzony = bool(konto and konto.email_confirmed_at and konto.plan != PLAN_GOSCIA)
    nazwa = (konto.name or konto.email) if konto else ""
    if "email" in zakresy and email:
        wynik |= {"email": email, "email_verified": potwierdzony}
    if "profile" in zakresy:
        wynik |= {"name": nazwa, "locale": "pl"}
    return wynik
