# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/accounts.py
# Responsibility:   Implements accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konto Home widziane z Nexusa: przestrzeń danych (``owner_id``), pamięć odpowiedzi Home, aktywność.

Przestrzeń danych konta to jego ``sub``. Wyjątek: konto Home właściciela instalacji
(``DANACO_NEXUS_1_ADMIN_SUB``)
pracuje w przestrzeni administratora ``ADMIN_OWNER``, w której leżą dane sprzed kont Home.
"""

from __future__ import annotations

import logging
import uuid
from datetime import timedelta
from typing import Any

from sqlalchemy.exc import IntegrityError

from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, utcnow
from nexus.home import client as klient
from nexus.models.accounts_home import KontoHome

logger = logging.getLogger(__name__)

#: Jak długo odpowiedź Home o aktywności konta wystarcza bez ponownego pytania.
WAZNOSC_SPRAWDZENIA = timedelta(minutes=5)


def przestrzen(settings: Settings, sub: uuid.UUID) -> uuid.UUID:
    """Właściciel danych w Nexusie dla konta Home ``sub``."""
    if settings.admin_sub and str(sub) == settings.admin_sub:
        return ADMIN_OWNER
    return sub


def konto_home(settings: Settings, owner: uuid.UUID) -> uuid.UUID | None:
    """Konto Home przestrzeni ``owner``; ``None`` dla przestrzeni administratora bez
    ``DANACO_NEXUS_1_ADMIN_SUB``."""
    if owner == ADMIN_OWNER:
        return uuid.UUID(settings.admin_sub) if settings.admin_sub else None
    return owner


def _grupa(dane: dict[str, Any]) -> tuple[uuid.UUID | None, str]:
    grupa = dane.get("grupa")
    if not isinstance(grupa, dict) or not grupa.get("id"):
        return None, ""
    return uuid.UUID(str(grupa["id"])), str(grupa.get("rola", ""))


def _uslugi(dane: dict[str, Any]) -> list[str] | None:
    uslugi = dane.get("nexus_uslugi", dane.get("uslugi"))
    return [str(nazwa) for nazwa in uslugi] if isinstance(uslugi, list) else None


def _krotnosc(dane: dict[str, Any]) -> int | None:
    krotnosc = dane.get("nexus_krotnosc_agenta", dane.get("krotnosc_agenta"))
    return int(krotnosc) if isinstance(krotnosc, int | float) and not isinstance(krotnosc, bool) else None


async def zapisz(database: Database, sub: uuid.UUID, dane: dict[str, Any]) -> KontoHome:
    """Zapamiętuje odpowiedź Home o koncie (``/api/access``).

    Dwa równoległe żądania nowego konta zakładają ten sam wpis; drugie po konflikcie klucza aktualizuje
    wpis pierwszego zamiast kończyć się błędem.
    """
    try:
        return await _zapisz(database, sub, dane)
    except IntegrityError:
        return await _zapisz(database, sub, dane)


async def _zapisz(database: Database, sub: uuid.UUID, dane: dict[str, Any]) -> KontoHome:
    grupa_id, rola = _grupa(dane)
    aktywne = bool(dane.get("dostep", dane.get("konto_aktywne", True)))
    async with database.session() as session:
        wpis = await session.get(KontoHome, sub)
        if wpis is None:
            wpis = KontoHome(sub=sub)
            session.add(wpis)
        wpis.email = str(dane.get("email") or wpis.email or "")[:320]
        wpis.nazwa = str(dane.get("name") or wpis.nazwa or "")[:200]
        wpis.plan = str(dane.get("plan") or "")[:40]
        wpis.aktywne = aktywne
        wpis.grupa_id, wpis.rola = grupa_id, rola
        wpis.uslugi, wpis.krotnosc_agenta = _uslugi(dane), _krotnosc(dane)
        wpis.sprawdzono_at = utcnow()
    return wpis


async def pobierz(database: Database, sub: uuid.UUID) -> KontoHome | None:
    async with database.session() as session:
        return await session.get(KontoHome, sub)


async def konto_aktywne(settings: Settings, database: Database, owner: uuid.UUID) -> bool:
    """Czy konto przestrzeni ``owner`` jest aktywne w Home (odpowiedź Home pamiętana 5 minut).

    Gdy Home nie odpowiada, obowiązuje ostatnia znana odpowiedź — awaria Home nie wylogowuje nikogo,
    ale konto zablokowane albo usunięte traci dostęp najpóźniej przy pierwszym udanym sprawdzeniu.
    """
    sub = konto_home(settings, owner)
    if sub is None:
        return owner == ADMIN_OWNER
    wpis = await pobierz(database, sub)
    if wpis is not None and utcnow() - wpis.sprawdzono_at < WAZNOSC_SPRAWDZENIA:
        return wpis.aktywne
    try:
        dane = await klient.dostep_konta(settings, sub)
    except klient.BladHome as blad:
        logger.warning("Sprawdzenie konta %s w Nexus Home nieudane (%s) — ostatnia odpowiedź.", sub, blad)
        return wpis.aktywne if wpis is not None else False
    return (await zapisz(database, sub, dane)).aktywne

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
