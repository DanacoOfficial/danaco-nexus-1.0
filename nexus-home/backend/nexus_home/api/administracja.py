"""Administracja Home: zestawienie lejka dla administratorów platformy.

Trasy leżą pod ``/api/konto/administracja``, bo serwer Caddy przekazuje do Nexus Home tylko
``/api/konto``. Dostęp ma zalogowane konto z adresem z ``NEXUS_HOME_ADMINISTRATORZY``; przy pustej
liście panel jest wyłączony (404).
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from nexus_accounts.accounts import wymagaj_konta
from nexus_home import lejek
from nexus_home.config import Settings
from nexus_home.models.konta import PortalUser

router = APIRouter(prefix="/api/konto/administracja", tags=["administracja"])

PANEL_WYLACZONY = "Panel administracji jest wyłączony."
BRAK_DOSTEPU = "To konto nie ma dostępu do administracji."


async def wymagaj_administratora(request: Request, user: PortalUser = Depends(wymagaj_konta)) -> PortalUser:
    """Konto z listy administratorów; bez listy panel nie istnieje (404), z inną osobą jest 403."""
    settings: Settings = request.app.state.settings
    administratorzy = settings.adresy_administratorow
    if not administratorzy:
        raise HTTPException(status.HTTP_404_NOT_FOUND, PANEL_WYLACZONY)
    if user.email.strip().lower() not in administratorzy:
        raise HTTPException(status.HTTP_403_FORBIDDEN, BRAK_DOSTEPU)
    return user


@router.get("/lejek")
async def zestawienie_lejka(
    request: Request,
    okres: str = Query("tydzien", max_length=10),
    liczba: int | None = Query(None),
    _administrator: PortalUser = Depends(wymagaj_administratora),
) -> dict[str, Any]:
    """Rejestracje, aktywacje, zakupy planów, rezygnacje i przejścia między planami w okresach."""
    try:
        return await lejek.zestawienie(request.app.state.database, okres, liczba)
    except lejek.BladZestawienia as blad:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(blad)) from blad
