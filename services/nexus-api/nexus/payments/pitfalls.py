# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/payments/pitfalls.py
# Responsibility:   Implements pitfalls.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pułapy jednego zadania: ile kredytów może zużyć przebieg, niezależnie od salda konta.

Bez pułapu jedno zadanie konta z dużym saldem mogło zużyć cały przydział okresu. Pułap ustawia
``DANACO_NEXUS_1_CEILING_RUN`` („osobisty=…,probny=…,bez_limitu=…,*=…”); bez wpisu pułapu nie ma.
Podstawą jest zakres dawnego planu Osobisty, mnożony przez krotność pracy agenta z planu w Nexus Home
(``nexus_krotnosc_agenta``: 1, 5, 20). Wartości ustala właściciel.
"""

from __future__ import annotations

import logging
import uuid

from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database
from nexus.home import assistant as asystent
from nexus.home import settlement as rozliczenie

logger = logging.getLogger(__name__)

#: Pułap przy krotności 1; plany z asystentem dostają jego wielokrotność.
KLUCZ_PODSTAWY = "osobisty"
KLUCZ_PROBNY = "probny"
#: Plan bez opłaty (umowa planów platformy) — liczy się jak konto bez opłaconego planu.
PLAN_BEZ_OPLATY = "free"
KLUCZ_DOMYSLNY = "*"


def odczytaj_pulapy(tekst: str, zmienna: str = "DANACO_NEXUS_1_CEILING_RUN") -> dict[str, int]:
    """Pary „klucz=liczba” po przecinku albo średniku (też ``DANACO_NEXUS_1_PAGES_LIMITS``); błędne
    pomijane."""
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


async def klucz_planu(settings: Settings, owner: uuid.UUID) -> str:
    """Klucz pułapu konta: „probny” albo kod opłaconego planu; pusty dla właściciela instalacji."""
    if owner == ADMIN_OWNER:
        return ""
    stan = await rozliczenie.pobierz(settings, owner)
    if stan is None:
        return ""
    return KLUCZ_PROBNY if stan.probny or stan.plan == PLAN_BEZ_OPLATY else stan.plan


async def pulap_przebiegu(settings: Settings, database: Database, owner: uuid.UUID) -> int:
    """Ile kredytów może zużyć jedno zadanie konta (0 = bez pułapu)."""
    pulapy = odczytaj_pulapy(settings.pulap_przebiegu)
    if not pulapy:
        return 0
    krotnosc = (await asystent.dostep(settings, database, owner)).krotnosc
    if krotnosc:
        return pulap_dla(pulapy, KLUCZ_PODSTAWY) * krotnosc
    klucz = await klucz_planu(settings, owner)
    return pulap_dla(pulapy, klucz) if klucz else 0

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
