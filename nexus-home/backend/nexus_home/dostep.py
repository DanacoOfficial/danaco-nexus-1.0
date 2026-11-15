# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Pytanie aplikacji o konto: kto to jest i czy ma dostęp do danej aplikacji.

Dwa sposoby pytania (``api/dostep.py``): access tokenem konta albo kluczem serwera aplikacji
i identyfikatorem konta. Decyzja jest jedna i wynika z konta oraz jego planu.
"""

from __future__ import annotations

import hashlib
import hmac
import uuid
from dataclasses import dataclass
from typing import Any

from fastapi import Request
from sqlalchemy import select

from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.konta import PortalUser
from nexus_home.models.zgody import PortalZgoda
from nexus_home.oidc.klienci import APLIKACJE
from nexus_home.platnosci.uprawnienia import Limity, limity_uzytkownika

PREFIKS_KLUCZA = "nxa_"
POWOD_KONTO_NIEZNANE = "konto_nieznane"
POWOD_KONTO_NIEAKTYWNE = "konto_nieaktywne"
#: Plany z usługą asystenta Nexus; Nexus One i Nexus Mail są w każdym planie (umowa planów z 07.10.2026).
PLANY_UPRAWNIAJACE = frozenset({"premium", "professional", "ultra", "bez_limitu"})


@dataclass(frozen=True)
class UslugaNexus:
    """Usługa Nexus konta: ``plan`` jest ``None``, gdy plan nie daje asystenta Nexus."""

    plan: str | None
    aktywna: bool
    uslugi: tuple[str, ...]
    krotnosc_agenta: int


def aplikacje_z_dostepem(konto_aktywne: bool) -> list[str]:
    """Aplikacje, do których konto ma dostęp: każde aktywne konto ma wszystkie, niezależnie od planu."""
    return list(APLIKACJE) if konto_aktywne else []


def usluga_z_limitow(limity: Limity) -> UslugaNexus:
    """Usługa Nexus z już odczytanych limitów konta aktywnego."""
    uprawniony = limity.plan in PLANY_UPRAWNIAJACE
    return UslugaNexus(
        plan=limity.plan if uprawniony else None,
        aktywna=uprawniony,
        uslugi=limity.uslugi,
        krotnosc_agenta=limity.krotnosc_agenta,
    )


def skrot_klucza(klucz: str) -> str:
    return hashlib.sha256(klucz.encode("utf-8")).hexdigest()


def aplikacja_klucza(settings: Settings, klucz: str) -> str | None:
    """Aplikacja, której przypisano klucz; porównanie w stałym czasie, bez wcześniejszego wyjścia."""
    skrot = skrot_klucza(klucz)
    aplikacja: str | None = None
    for nazwa, oczekiwany in settings.klucze_aplikacji.items():
        if hmac.compare_digest(skrot, oczekiwany):
            aplikacja = nazwa
    return aplikacja


def aplikacja_zadania(settings: Settings, request: Request) -> str | None:  # quality-check: no-mutation — typ
    """Aplikacja wskazana kluczem z ``Authorization: Bearer nxa_…``; ``None`` bez ważnego klucza."""
    naglowek = request.headers.get("authorization", "")
    klucz = naglowek[7:].strip() if naglowek.lower().startswith("bearer ") else ""
    return aplikacja_klucza(settings, klucz) if klucz.startswith(PREFIKS_KLUCZA) else None


async def znajdz_po_adresie(database: Database, adres: str) -> PortalUser | None:
    """Konto o podanym adresie (małe litery) albo ``None``; dla tras usługowych."""
    async with database.session() as session:
        return await session.scalar(select(PortalUser).where(PortalUser.email == adres))


@dataclass(frozen=True)
class Dostep:
    sub: uuid.UUID
    aplikacja: str
    dostep: bool
    powod: str | None
    konto_aktywne: bool
    plan: str | None
    limity: dict[str, int] | None
    nexus_active: bool
    uslugi: list[str]
    krotnosc_agenta: int
    aplikacje: list[str]
    email: str | None
    email_verified: bool
    name: str | None
    # Akceptacja umów powierzenia przy zakładaniu konta (rejestr zgód): ``wersja_regulaminu``,
    # ``wersja_polityki`` i ``at`` (czas, ISO 8601); ``None``, gdy konto jej nie ma (konta startowe,
    # przeniesione z Nexusa, założone przed wprowadzeniem pola) albo konto jest nieznane.
    powierzenie: dict[str, str] | None = None

    def jako_slownik(self) -> dict[str, Any]:
        return {
            "sub": str(self.sub),
            "aplikacja": self.aplikacja,
            "dostep": self.dostep,
            "powod": self.powod,
            "konto_aktywne": self.konto_aktywne,
            "plan": self.plan,
            "limity": self.limity,
            "nexus_active": self.nexus_active,
            "nexus_uslugi": self.uslugi,
            "nexus_krotnosc_agenta": self.krotnosc_agenta,
            "aplikacje": self.aplikacje,
            # Grup już nie ma; pole zostaje dla zgodności aplikacji (umowa kont: wycofywane).
            "grupa": None,
            "email": self.email,
            "email_verified": self.email_verified,
            "name": self.name,
            "powierzenie": self.powierzenie,
        }


async def ocen_dostep(database: Database, owner: uuid.UUID, aplikacja: str) -> Dostep:
    """Czy konto ``owner`` ma dostęp do ``aplikacja``; dane osobowe tylko dla konta aktywnego."""
    async with database.session() as session:
        konto = await session.get(PortalUser, owner)
        zgoda = (
            await session.scalar(
                select(PortalZgoda)
                .where(PortalZgoda.user_id == owner, PortalZgoda.rodzaj == "powierzenie")
                .order_by(PortalZgoda.created_at.desc())
                .limit(1)
            )
            if konto is not None
            else None
        )
    if konto is None or not konto.active:
        powod = POWOD_KONTO_NIEZNANE if konto is None else POWOD_KONTO_NIEAKTYWNE
        return Dostep(owner, aplikacja, False, powod, False, None, None, False, [], 0, [], None, False, None)
    # Konto jest już odczytane i aktywne; subskrypcję czytamy raz, usługa wynika z tych samych limitów.
    obowiazujace = await limity_uzytkownika(database, str(owner))
    usluga = usluga_z_limitow(obowiazujace)
    return Dostep(
        sub=owner,
        aplikacja=aplikacja,
        dostep=True,
        powod=None,
        konto_aktywne=True,
        plan=obowiazujace.plan,
        limity=obowiazujace.mapa(),
        nexus_active=usluga.aktywna,
        uslugi=list(usluga.uslugi),
        krotnosc_agenta=usluga.krotnosc_agenta,
        aplikacje=aplikacje_z_dostepem(True),
        email=konto.email,
        email_verified=bool(konto.email_confirmed_at),
        name=konto.name or konto.email,
        powierzenie=None
        if zgoda is None
        else {
            "wersja_regulaminu": zgoda.regulamin_wersja,
            "wersja_polityki": zgoda.polityka_wersja,
            "at": zgoda.created_at.isoformat(),
        },
    )
