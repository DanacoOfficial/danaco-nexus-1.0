"""Oświadczenia o koncie w ``id_token`` i ``userinfo``, w tym stan usługi Nexus.

Decyzja właściciela: aplikacja Nexus One jest dla pełnoprawnych użytkowników
z opłaconym planem. Okres próbny planu i konto próbne (gość) mają ``nexus_active=false`` —
próbne korzystanie jest wyłącznie w przeglądarce na stronie Nexusa.

Plan członka grupy (subskrypcja grupy) dochodzi razem z modułem grup i płatności.

Dostęp do aplikacji: Nexus (aplikacja i witryna) przyjmuje każde aktywne konto, bo okres próbny
działa w przeglądarce, a plan wyznacza tam limity; Nexus One i Nexus Mail wymagają opłaconego planu.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import select

from nexus_home.db import Database
from nexus_home.models.konta import PortalUser
from nexus_home.oidc.klienci import APLIKACJE
from nexus_home.platnosci.model import STATUS_AKTYWNA, STATUS_ZALEGLA, Subskrypcja

PLANY_UPRAWNIAJACE = frozenset({"osobisty", "pro", "zespol", "bez_limitu"})
# Zaległa płatność to okres łaski Stripe — plan nadal działa, jak w limitach (STATUSY_UPRAWNIAJACE).
STATUSY_OPLACONE = frozenset({STATUS_AKTYWNA, STATUS_ZALEGLA})
PLAN_GOSCIA = "probny"
APLIKACJE_Z_OPLACONYM_PLANEM = frozenset({"nexus-one", "nexus-mail"})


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


def aplikacje_z_dostepem(konto_aktywne: bool, usluga: UslugaNexus) -> list[str]:
    """Aplikacje, do których konto ma dostęp: aktywne konto z planem albo bez, gdy aplikacja go nie wymaga."""
    if not konto_aktywne:
        return []
    return [
        aplikacja
        for aplikacja in APLIKACJE
        if usluga.aktywna or aplikacja not in APLIKACJE_Z_OPLACONYM_PLANEM
    ]


async def plan_i_aktywnosc(database: Database, owner: uuid.UUID) -> UslugaNexus:
    """Stan usługi Nexus konta z jego subskrypcji; gość zawsze bez usługi."""
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
        if konto is None or not konto.active or konto.plan == PLAN_GOSCIA:
            return BRAK_USLUGI
        wlasna = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(owner)))
    if _oplacona(wlasna):
        assert wlasna is not None
        return UslugaNexus(wlasna.plan_kod.strip().lower(), True)
    return BRAK_USLUGI


async def roszczenia_konta(database: Database, owner: uuid.UUID, zakresy: set[str]) -> dict[str, Any]:
    """Oświadczenia konta według zakresów; ``sub`` i stan usługi zawsze."""
    usluga = await plan_i_aktywnosc(database, owner)
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
    wynik: dict[str, Any] = {
        "sub": str(owner),
        "nexus_plan": usluga.plan,
        "nexus_active": usluga.aktywna,
        "nexus_apps": aplikacje_z_dostepem(bool(konto and konto.active), usluga),
    }
    email = konto.email if konto else ""
    potwierdzony = bool(konto and konto.email_confirmed_at and konto.plan != PLAN_GOSCIA)
    nazwa = (konto.name or konto.email) if konto else ""
    if "email" in zakresy and email:
        wynik |= {"email": email, "email_verified": potwierdzony}
    if "profile" in zakresy:
        wynik |= {"name": nazwa, "locale": "pl"}
    return wynik
