"""Punkty dla aplikacji: ``/api/dostep/ja`` (token konta) i ``/api/dostep/konta/{id}`` (klucz aplikacji)."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response, status

from nexus_home import dostep
from nexus_home.config import Settings
from nexus_home.oidc.klienci import APLIKACJE
from nexus_home.oidc.tokeny import sprawdz_token_dostepu

router = APIRouter(prefix="/api/dostep", tags=["dostep"])
BEZ_PAMIECI = "no-store"


def _nieprawidlowy_klucz() -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        "Wymagany klucz aplikacji.",
        headers={"WWW-Authenticate": 'Bearer error="invalid_token"'},
    )


@router.get("/ja")
async def dostep_tokenu(request: Request, response: Response, aplikacja: str = "") -> dict[str, Any]:
    """Decyzja dla właściciela access tokenu; token wylogowany albo konta zablokowanego daje 401."""
    if aplikacja not in APLIKACJE:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, f"Nieznana aplikacja. Dozwolone: {', '.join(APLIKACJE)}."
        )
    token = await sprawdz_token_dostepu(request, None, odbiorca=None)
    ocena = await dostep.ocen_dostep(request.app.state.database, token.owner_id, aplikacja)
    response.headers["Cache-Control"] = BEZ_PAMIECI
    return ocena.jako_slownik()


@router.get("/konta/{konto_id}")
async def dostep_konta(konto_id: str, request: Request, response: Response) -> dict[str, Any]:
    """Decyzja dla konta o identyfikatorze ``konto_id``; aplikacja wynika z klucza, którym pyta serwer."""
    settings: Settings = request.app.state.settings
    naglowek = request.headers.get("authorization", "")
    klucz = naglowek[7:].strip() if naglowek.lower().startswith("bearer ") else ""
    aplikacja = dostep.aplikacja_klucza(settings, klucz) if klucz.startswith(dostep.PREFIKS_KLUCZA) else None
    if aplikacja is None:
        raise _nieprawidlowy_klucz()
    try:
        konto = uuid.UUID(konto_id)
    except ValueError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Identyfikator konta to UUID.") from None
    ocena = await dostep.ocen_dostep(request.app.state.database, konto, aplikacja)
    response.headers["Cache-Control"] = BEZ_PAMIECI
    return ocena.jako_slownik()
