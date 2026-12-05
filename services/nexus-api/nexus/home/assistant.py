# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/assistant.py
# Responsibility:   Implements assistant.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dostęp do asystenta Nexus według planu w Nexus Home (umowa planów platformy).

Home podaje usługi planu (``nexus_uslugi``) i krotność pracy agenta (``nexus_krotnosc_agenta``);
rozmowy i zlecenia wymagają usługi ``agent``, a bez niej 402 odsyła do wyboru planu w Home.
"""

from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass

from fastapi import Depends, Request
from fastapi.responses import JSONResponse

from nexus.api.auth import wlasciciel
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database
from nexus.home import accounts as konta
from nexus.home import client as klient
from nexus.models.accounts_home import KontoHome

logger = logging.getLogger(__name__)

USLUGA_AGENT = "agent"
KOD_WYMAGANY_PLAN = "wymagany_plan_z_asystentem"
KOMUNIKAT_WYMAGANY_PLAN = (
    "Asystent Nexus jest dostępny w planach z asystentem. "
    "Wybierz plan w Nexus Home, a rozmowy i zlecenia ruszą od razu."
)
ADRES_PLANOW_DOMYSLNY = "https://danaco-nexus.pl/account/plans"


@dataclass(frozen=True)
class DostepAsystenta:
    """Asystent w planie i krotność pracy agenta (``None`` — konto bez krotności w Home)."""

    asystent: bool
    krotnosc: int | None


BEZ_OGRANICZEN = DostepAsystenta(asystent=True, krotnosc=None)


def adres_planow(settings: Settings) -> str:
    """Wybór planu w panelu konta Nexus Home etapu (przedsionek ma własny adres Home)."""
    return f"{settings.home_url.rstrip('/')}/account/plans" if settings.home_url else ADRES_PLANOW_DOMYSLNY


class WymaganyPlanZAsystentem(Exception):
    status = 402

    def __init__(self, plany: str) -> None:
        super().__init__(KOMUNIKAT_WYMAGANY_PLAN)
        self.plany = plany

    def odpowiedz(self) -> JSONResponse:
        return JSONResponse(
            {"detail": KOMUNIKAT_WYMAGANY_PLAN, "kod": KOD_WYMAGANY_PLAN, "plany": self.plany},
            status_code=self.status,
            headers={"Cache-Control": "no-store"},
        )


def _z_wpisu(wpis: KontoHome) -> DostepAsystenta:
    if wpis.uslugi is None:
        # Home zawsze podaje usługi planu; ich brak to niepełna odpowiedź, a nie powód, by wpuścić konto.
        logger.warning("Konto %s: Nexus Home nie podał usług planu — asystent zamknięty.", wpis.sub)
        return DostepAsystenta(asystent=False, krotnosc=None)
    return DostepAsystenta(asystent=USLUGA_AGENT in wpis.uslugi, krotnosc=wpis.krotnosc_agenta)


async def dostep(
    settings: Settings, database: Database, owner: uuid.UUID, *, swieze: bool = False
) -> DostepAsystenta:
    """Dostęp do asystenta przestrzeni ``owner``; ``swieze`` pyta Home zamiast pamięci kont."""
    sub = konta.konto_home(settings, owner)
    if owner == ADMIN_OWNER or sub is None:
        return BEZ_OGRANICZEN
    wpis = None if swieze else await konta.pobierz(database, sub)
    if wpis is None:
        wpis = await konta.zapisz(database, sub, await klient.dostep_konta(settings, sub))
    return _z_wpisu(wpis)


async def wymagaj(
    settings: Settings, database: Database, owner: uuid.UUID, *, potwierdz: bool = True
) -> None:
    """Odmowa ``WymaganyPlanZAsystentem`` dla konta bez usługi ``agent``.

    ``potwierdz`` sprawdza odmowę z pamięci kont świeżą odpowiedzią Home (plan kupiony przed chwilą).
    """
    if (await dostep(settings, database, owner)).asystent:
        return
    if potwierdz and (await dostep(settings, database, owner, swieze=True)).asystent:
        return
    raise WymaganyPlanZAsystentem(adres_planow(settings))


async def wymagaj_asystenta(request: Request, owner: uuid.UUID = Depends(wlasciciel)) -> None:
    """Zależność routerów rozmów i zleceń: część asystenta zamknięta bez usługi ``agent``.

    Odczyty (lista, rozmowa, strumień zdarzeń) biorą plan z pamięci kont; Home pyta tylko zapis
    (nowa rozmowa, wiadomość, zlecenie), żeby odczyty nie obciążały Home i nie padały razem z nim.
    """
    await wymagaj(
        request.app.state.settings, request.app.state.database, owner, potwierdz=request.method == "POST"
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
