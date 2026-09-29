"""Pułapy jednego zadania: ile kredytów może zużyć przebieg, niezależnie od salda konta.

Strażnik przebiegu zatrzymywał dotąd pracę dopiero przy wyczerpanym saldzie, więc jedno
zadanie konta z dużym saldem mogło zużyć cały przydział okresu (a na koncie próbnym —
cały zakres naraz). Pułap według planu ustawia ``NEXUS_PULAP_PRZEBIEGU`` („gosc=…,probny=…,
osobisty=…,pro=…,grupa=…,*=…”); bez wpisu pułapu nie ma, jak dotąd. Wartości ustala
właściciel (decyzja D12).
"""

from __future__ import annotations

import logging
import uuid

from sqlalchemy import select

from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database

logger = logging.getLogger(__name__)

#: Konto próbne założone bez rejestracji („Wypróbuj”).
KLUCZ_GOSCIA = "gosc"
#: Okres próbny planu i konto bez opłaconego planu (węższy zakres).
KLUCZ_PROBNY = "probny"
#: Wartość dla planów bez własnego wpisu.
KLUCZ_DOMYSLNY = "*"


def odczytaj_pulapy(tekst: str, zmienna: str = "NEXUS_PULAP_PRZEBIEGU") -> dict[str, int]:
    """Pary „klucz=liczba” rozdzielone przecinkiem albo średnikiem; błędne wpisy są pomijane.

    ``zmienna`` to nazwa ustawienia w ostrzeżeniu o błędnym wpisie (ten sam zapis ma
    ``NEXUS_STRONY_LIMITY``).
    """
    pulapy: dict[str, int] = {}
    for wpis in tekst.replace(";", ",").split(","):
        klucz, _, wartosc = wpis.partition("=")
        klucz = klucz.strip().lower()
        try:
            liczba = int(wartosc.strip())
        except ValueError:
            if wpis.strip():
                logger.warning("%s: pominięty wpis %r (oczekiwano klucz=liczba)", zmienna, wpis)
            continue
        if klucz and liczba >= 0:
            pulapy[klucz] = liczba
    return pulapy


def pulap_dla(pulapy: dict[str, int], klucz: str) -> int:
    """Pułap dla klucza planu (0 = bez pułapu); brak wpisu — wartość „*”."""
    return pulapy.get(klucz, pulapy.get(KLUCZ_DOMYSLNY, 0))


async def czy_gosc(database: Database, owner: uuid.UUID) -> bool:
    """Czy konto jest kontem próbnym bez rejestracji (plan „probny”, adres techniczny)."""
    from nexus.api.auth import GOSC_DOMENA, GOSC_PLAN
    from nexus.models.portal import PortalUser

    if owner == ADMIN_OWNER:
        return False
    async with database.session() as session:
        wiersz = (
            await session.execute(select(PortalUser.plan, PortalUser.email).where(PortalUser.id == owner))
        ).first()
    return wiersz is not None and wiersz.plan == GOSC_PLAN and wiersz.email.endswith(f"@{GOSC_DOMENA}")


async def klucz_planu(database: Database, owner: uuid.UUID) -> str:
    """Klucz pułapu konta: „gosc”, „probny” albo kod opłaconego planu; pusty dla właściciela instalacji."""
    from nexus.platnosci.uprawnienia import limity_uzytkownika

    if owner == ADMIN_OWNER:
        return ""
    if await czy_gosc(database, owner):
        return KLUCZ_GOSCIA
    limity = await limity_uzytkownika(database, str(owner))
    return KLUCZ_PROBNY if limity.probny else limity.plan


async def pulap_przebiegu(settings: Settings, database: Database, owner: uuid.UUID) -> int:
    """Ile kredytów może zużyć jedno zadanie konta (0 = bez pułapu)."""
    pulapy = odczytaj_pulapy(settings.pulap_przebiegu)
    if not pulapy:
        return 0
    klucz = await klucz_planu(database, owner)
    return pulap_dla(pulapy, klucz) if klucz else 0
