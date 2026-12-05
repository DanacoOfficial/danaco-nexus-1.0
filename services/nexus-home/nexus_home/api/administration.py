# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/api/administration.py
# Responsibility:   Implements administration.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Administracja Home: zestawienie lejka dla administratorów platformy.

Trasy leżą pod ``/api/account/administration``, bo serwer Caddy przekazuje do Nexus Home tylko
``/api/account``. Dostęp ma zalogowane konto z adresem z ``DANACO_NEXUS_1_HOME_ADMINISTRATORZY``; przy pustej
liście panel jest wyłączony (404).
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from nexus_home import funnel as lejek
from nexus_home.account_directory import KontoKlienta, wymagaj_konta
from nexus_home.config import Settings

router = APIRouter(prefix="/api/account/administration", tags=["administracja"])

PANEL_WYLACZONY = "Panel administracji jest wyłączony."
BRAK_DOSTEPU = "To konto nie ma dostępu do administracji."


async def wymagaj_administratora(
    request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> KontoKlienta:
    """Konto z listy administratorów; bez listy panel nie istnieje (404), z inną osobą jest 403."""
    settings: Settings = request.app.state.settings
    administratorzy = settings.adresy_administratorow
    if not administratorzy:
        raise HTTPException(status.HTTP_404_NOT_FOUND, PANEL_WYLACZONY)
    if user.email.strip().lower() not in administratorzy:
        raise HTTPException(status.HTTP_403_FORBIDDEN, BRAK_DOSTEPU)
    return user


@router.get("/funnel")
async def zestawienie_lejka(
    request: Request,
    okres: str = Query("tydzien", max_length=10),
    liczba: int | None = Query(None),
    _administrator: KontoKlienta = Depends(wymagaj_administratora),
) -> dict[str, Any]:
    """Rejestracje, aktywacje, zakupy planów, rezygnacje i przejścia między planami w okresach."""
    try:
        return await lejek.zestawienie(request.app.state.database, okres, liczba)
    except lejek.BladZestawienia as blad:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(blad)) from blad

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
