# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/payments.py
# Responsibility:   Implements payments.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Plan i wykorzystanie dostępu w aplikacji: odczyt z Nexus Home, bez sprzedaży.

Plany, zakup, przedłużenie, faktury i grupy obsługuje panel konta Nexus Home
(``/api/auth/home/account``). Nexus pokazuje pasek wykorzystania i limity planu, które egzekwuje,
oraz podaje publiczny cennik Home stronie produktu.
"""

from __future__ import annotations

import time
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status

from nexus.api.auth import require_session
from nexus.db import UserSession
from nexus.home import client as klient
from nexus.home import settlement as rozliczenie
from nexus.payments import credits as kredyty
from nexus.payments.permissions import limity_uzytkownika

router = APIRouter(prefix="/api/payments", tags=["platnosci"])
PANEL_KONTA = "/api/auth/home/account"
WAZNOSC_CENNIKA_S = 300.0
_cennik: dict[str, tuple[float, dict[str, Any]]] = {}


def _stan_slowny(udzial: float, wyczerpane: bool) -> str:
    if wyczerpane:
        return "wyczerpany"
    return "konczy_sie" if udzial >= kredyty.PROG_OSTRZEZENIA else "w_porzadku"


@router.get("/credits")
async def kredyty_konta(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Stan wykorzystania dostępu — paskiem, bez liczb (saldo w sztukach zostaje dla zgodności okien).

    Home nie daje przydziału startowego, więc konto bez żadnego przydziału (``bez_planu``) nie zleci
    zadania, dopóki nie wybierze planu z asystentem. Historię zmian i przedłużenie daje panel Home.
    """
    settings = request.app.state.settings
    await rozliczenie.pobierz(settings, sesja.owner_id, swieze=True)
    biezace = await kredyty.stan(settings, sesja.owner_id)
    udzial = kredyty.udzial_zuzycia(biezace)
    wyczerpane = biezace.saldo < kredyty.PROG_ZLECENIA
    bez_planu = wyczerpane and biezace.przydzielone == 0
    return {
        "zuzycie": round(udzial, 4),
        "stan": _stan_slowny(udzial, wyczerpane),
        "wyczerpane": wyczerpane,
        "bez_planu": bez_planu,
        "historia": [],
        "saldo": biezace.saldo,
        "przydzielone": biezace.przydzielone,
        "zuzyte": biezace.zuzyte,
        "panel_konta": PANEL_KONTA,
    }


@router.get("/subscription")
async def subskrypcja(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Plan konta i limity, które Nexus stosuje (z Nexus Home)."""
    limity = await limity_uzytkownika(request.app.state.settings, sesja.owner_id)
    return {
        "plan": limity.plan,
        "nazwa_planu": limity.nazwa_planu,
        "status": limity.status,
        "probny": limity.probny,
        "limity": limity.mapa(),
        "panel_konta": PANEL_KONTA,
    }


def _dopisz_limit_pliku(dane: dict[str, Any], plik_mb: int) -> None:
    """Rozmiar jednego pliku egzekwuje Nexus (``upload_limit_mb``), a nie katalog planów Home,
    więc cennik Home go nie podaje; bez tego strona produktu pokazałaby „plik do NaN GB”."""
    for plan in dane.get("plany") or []:
        if isinstance(plan, dict) and isinstance(plan.get("limity"), dict):
            plan["limity"]["plik_mb"] = plik_mb


@router.get("/pricing")
async def cennik(request: Request) -> dict[str, Any]:
    """Publiczny cennik Nexus Home dla strony produktu (pamiętany ``WAZNOSC_CENNIKA_S`` sekund)."""
    settings = request.app.state.settings
    adres = settings.home_adres_wewnetrzny
    zapis = _cennik.get(adres)
    if zapis is not None and time.monotonic() - zapis[0] < WAZNOSC_CENNIKA_S:
        return zapis[1]
    try:
        dane = await klient.cennik(settings)
    except klient.BladHome as blad:
        if zapis is not None:
            return zapis[1]
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Cennik jest chwilowo niedostępny."
        ) from blad
    _dopisz_limit_pliku(dane, settings.upload_limit_mb)
    _cennik[adres] = (time.monotonic(), dane)
    return dane

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
