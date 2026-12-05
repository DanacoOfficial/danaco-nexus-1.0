# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/access.py
# Responsibility:   Implements access.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pytanie aplikacji o konto: kto to jest i czy ma dostęp do danej aplikacji.

Dwa sposoby pytania (``api/access.py``): access tokenem konta albo kluczem serwera aplikacji
i identyfikatorem konta. Decyzja jest jedna i wynika z konta oraz jego planu.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from nexus_home import account_directory
from nexus_home.account_directory import APLIKACJE, KontoKlienta
from nexus_home.app_keys import PREFIKS_KLUCZA, aplikacja_klucza, aplikacja_zadania, skrot_klucza
from nexus_home.db import Database
from nexus_home.payments.permissions import Limity, limity_uzytkownika

POWOD_KONTO_NIEZNANE = "konto_nieznane"
POWOD_KONTO_NIEAKTYWNE = "konto_nieaktywne"
#: Plany z usługą asystenta Nexus; Nexus One i Nexus Mail są w każdym planie (umowa planów z 07.10.2026).
PLANY_UPRAWNIAJACE = frozenset({"premium", "professional", "ultra", "bez_limitu"})

__all__ = [
    "PREFIKS_KLUCZA",
    "aplikacja_klucza",
    "aplikacja_zadania",
    "skrot_klucza",
]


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


async def znajdz_po_adresie(database: Database, adres: str) -> KontoKlienta | None:
    """Konto o podanym adresie (małe litery) albo ``None``; dla tras usługowych."""
    async with database.session() as session:
        return await account_directory.konto_po_adresie(session, adres)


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
    """Decyzja dostępu konta do ``aplikacja``; dane osobowe tylko dla konta aktywnego."""
    konto, powierzenie = await account_directory.konto_z_powierzeniem(database, owner)
    if konto is None or not konto.active:
        powod = POWOD_KONTO_NIEZNANE if konto is None else POWOD_KONTO_NIEAKTYWNE
        return Dostep(owner, aplikacja, False, powod, False, None, None, False, [], 0, [], None, False, None)
    # Subskrypcję czytamy raz; usługa wynika z tych samych limitów.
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
        email_verified=konto.email_verified,
        name=konto.name or konto.email,
        powierzenie=powierzenie,
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
