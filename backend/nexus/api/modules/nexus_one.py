"""Punkty API Nexusa dla przeglądarki Nexus One (uwierzytelnianie tokenem OIDC)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request, status

from nexus.oidc.klienci import ZAKRESY
from nexus.oidc.roszczenia import plan_i_aktywnosc
from nexus.oidc.tokeny import sprawdz_token_dostepu
from nexus.oidc.usluga import zakup_url
from nexus.platnosci import kredyty
from nexus.platnosci.grupy import konto_rozliczeniowe

router = APIRouter(prefix="/api/nexus-one", tags=["nexus-one"])

ZAKRESY_NEXUS_ONE = frozenset(ZAKRESY) - {"openid", "email", "profile", "offline_access"}


@router.get("/uprawnienia")
async def uprawnienia(request: Request) -> dict[str, Any]:
    """Stan usługi Nexus konta dla przeglądarki; odpowiada także kontom bez aktywnego planu."""
    token = await sprawdz_token_dostepu(request, None, None)
    if not token.zakresy & ZAKRESY_NEXUS_ONE:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Brak zakresu Nexus One.",
            headers={"WWW-Authenticate": 'Bearer error="insufficient_scope"'},
        )
    database = request.app.state.database
    usluga = await plan_i_aktywnosc(database, token.owner_id)
    saldo = None
    if usluga.aktywna:
        saldo = (await kredyty.stan(database, await konto_rozliczeniowe(database, token.owner_id))).saldo
    return {
        "plan": usluga.plan,
        "aktywny": usluga.aktywna,
        "asystent": usluga.aktywna,
        "chmura": usluga.aktywna,
        "kredyty": saldo,
        "zakup_url": zakup_url(request),
    }
