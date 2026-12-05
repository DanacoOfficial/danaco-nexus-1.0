# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/api/sessions.py
# Responsibility:   Implements sessions.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Sesje w przeglądarkach i dziennik bezpieczeństwa konta (panel konta)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status

from nexus_accounts import accounts as konta
from nexus_accounts import browser_sessions as sesje_przegladarki
from nexus_accounts import security_log as dziennik_bezpieczenstwa
from nexus_accounts.api.auth import token_hash
from nexus_home.config import Settings
from nexus_home.models.accounts import PortalUser

router = APIRouter(prefix="/api/account", tags=["konto"])


def _biezaca(request: Request) -> str:
    settings: Settings = request.app.state.settings
    return token_hash(request.cookies.get(settings.cookie_name, ""))


@router.get("/sessions")
async def sesje(request: Request, user: PortalUser = Depends(konta.wymagaj_konta)) -> list[dict[str, Any]]:
    """Ważne sesje konta w przeglądarkach; ``biezaca`` oznacza tę, z której przyszło żądanie."""
    async with request.app.state.database.session() as session:
        return await sesje_przegladarki.lista(session, user.id, _biezaca(request))


@router.delete("/sessions/others")
async def zakoncz_pozostale(
    request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, Any]:
    """Kończy wszystkie sesje poza bieżącą wraz z logowaniami aplikacji wydanymi z nich."""
    async with request.app.state.database.session() as session:
        liczba = await sesje_przegladarki.zakoncz_pozostale(session, user.id, _biezaca(request))
        dziennik_bezpieczenstwa.zapisz(
            session,
            user.id,
            dziennik_bezpieczenstwa.SESJE_ZAKONCZONE,
            request=request,
            szczegoly={"liczba": liczba},
        )
    return {"ok": True, "zakonczone": liczba}


@router.delete("/sessions/{sesja_id}")
async def zakoncz_sesje(
    sesja_id: str, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, bool]:
    """Kończy jedną sesję konta wraz z logowaniami aplikacji wydanymi z niej."""
    async with request.app.state.database.session() as session:
        try:
            await sesje_przegladarki.zakoncz(session, user.id, sesja_id[:64], _biezaca(request))
        except sesje_przegladarki.BladSesji as blad:
            raise HTTPException(
                status.HTTP_409_CONFLICT if blad.biezaca else status.HTTP_404_NOT_FOUND, str(blad)
            ) from blad
        dziennik_bezpieczenstwa.zapisz(
            session, user.id, dziennik_bezpieczenstwa.SESJA_ZAKONCZONA, request=request
        )
    return {"ok": True}


@router.get("/log")
async def dziennik(request: Request, user: PortalUser = Depends(konta.wymagaj_konta)) -> list[dict[str, Any]]:
    """Ostatnie zdarzenia bezpieczeństwa konta, od najnowszego."""
    wpisy = await dziennik_bezpieczenstwa.ostatnie(request.app.state.database, user.id)
    return [dziennik_bezpieczenstwa.opis_wpisu(wpis) for wpis in wpisy]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
