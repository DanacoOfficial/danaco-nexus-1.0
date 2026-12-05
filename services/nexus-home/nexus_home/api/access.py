# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/api/access.py
# Responsibility:   Implements access.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Punkty dla aplikacji: ``/api/access/me`` (token konta) i ``/api/access/accounts/…`` (klucz aplikacji).

Kluczem aplikacji serwer pyta o konto znane z ``sub`` i rozlicza pracę (kredyty konta). Odpowiedzi
nie trafiają do pamięci podręcznej serwerów proxy (``Cache-Control: no-store``).
"""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from nexus_home import access as dostep
from nexus_home import account_directory
from nexus_home import apps as aplikacje
from nexus_home.account_directory import APLIKACJE

router = APIRouter(prefix="/api/access", tags=["dostep"])
BEZ_PAMIECI = "no-store"


def _nieprawidlowy_klucz() -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        "Wymagany klucz aplikacji.",
        headers={"WWW-Authenticate": 'Bearer error="invalid_token"'},
    )


def _aplikacja(request: Request, response: Response) -> str:
    aplikacja = dostep.aplikacja_zadania(request.app.state.settings, request)
    if aplikacja is None:
        raise _nieprawidlowy_klucz()
    response.headers["Cache-Control"] = BEZ_PAMIECI
    return aplikacja


def _konto(konto_id: str) -> uuid.UUID:
    try:
        return uuid.UUID(konto_id)
    except ValueError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Identyfikator konta to UUID.") from None


def _niedostepne(blad: aplikacje.KontoNiedostepne) -> HTTPException:
    kod = status.HTTP_404_NOT_FOUND if blad.powod == dostep.POWOD_KONTO_NIEZNANE else status.HTTP_409_CONFLICT
    opis = "Nie ma takiego konta." if kod == status.HTTP_404_NOT_FOUND else "Konto jest zablokowane."
    return HTTPException(kod, opis)


@router.get("/me")
async def dostep_tokenu(request: Request, response: Response, aplikacja: str = "") -> dict[str, Any]:
    """Decyzja dla konta access tokenu; token wylogowany albo konta zablokowanego daje 401."""
    if aplikacja not in APLIKACJE:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, f"Nieznana aplikacja. Dozwolone: {', '.join(APLIKACJE)}."
        )
    konto = await account_directory.token_dostepu(request)
    ocena = await dostep.ocen_dostep(request.app.state.database, konto, aplikacja)
    response.headers["Cache-Control"] = BEZ_PAMIECI
    return ocena.jako_slownik()


@router.get("/search")
async def wyszukaj_konto(request: Request, response: Response, email: str = "") -> dict[str, Any]:
    """Konto o adresie ``email`` dla zaufanej usługi (klucz aplikacji): wyłącznie ``sub`` i stan konta.

    Brak konta daje 404 bez rozróżnienia; trasa nie jest publiczna, więc nie ujawnia kont poza usługami.
    """
    _aplikacja(request, response)
    adres = email.strip().lower()
    if not adres or len(adres) > 320:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Podaj adres e-mail konta.")
    konto = await dostep.znajdz_po_adresie(request.app.state.database, adres)
    if konto is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie ma takiego konta.")
    return {"sub": str(konto.id), "konto_aktywne": konto.active}


@router.get("/accounts/{konto_id}")
async def dostep_konta(konto_id: str, request: Request, response: Response) -> dict[str, Any]:
    """Decyzja dla konta o identyfikatorze ``konto_id``; aplikacja wynika z klucza, którym pyta serwer."""
    aplikacja = _aplikacja(request, response)
    ocena = await dostep.ocen_dostep(request.app.state.database, _konto(konto_id), aplikacja)
    return ocena.jako_slownik()


@router.get("/accounts/{konto_id}/settlement")
async def rozliczenie(konto_id: str, request: Request, response: Response) -> dict[str, Any]:
    """Plan, usługi, limity planu i saldo konta."""
    _aplikacja(request, response)
    try:
        return await aplikacje.rozliczenie(request.app.state.database, _konto(konto_id))
    except aplikacje.KontoNiedostepne as blad:
        raise _niedostepne(blad) from None


@router.post("/accounts/{konto_id}/credits/before-order")
async def przed_zleceniem(konto_id: str, request: Request, response: Response) -> dict[str, Any]:
    """Czy saldo konta wystarcza na nowe zlecenie."""
    _aplikacja(request, response)
    try:
        return await aplikacje.przed_zleceniem(request.app.state.database, _konto(konto_id))
    except aplikacje.KontoNiedostepne as blad:
        raise _niedostepne(blad) from None


class ObciazenieZadanie(BaseModel):
    klucz: str = Field(min_length=1, max_length=120, pattern=r"^[A-Za-z0-9:._-]+$")
    kredyty: int = Field(ge=1, le=1_000_000)
    opis: str = Field(min_length=1, max_length=200)
    przebieg: uuid.UUID | None = None
    szczegoly: dict[str, Any] = Field(default_factory=dict)


@router.post("/accounts/{konto_id}/credits/charges")
async def obciazenie(
    konto_id: str, zadanie: ObciazenieZadanie, request: Request, response: Response
) -> dict[str, Any]:
    """Obciążenie za zakończoną pracę; ten sam ``klucz`` drugi raz niczego nie zmienia."""
    aplikacja = _aplikacja(request, response)
    zgloszenie = aplikacje.ZgloszenieObciazenia(
        zadanie.klucz, zadanie.kredyty, zadanie.opis, zadanie.przebieg, zadanie.szczegoly
    )
    try:
        return await aplikacje.obciaz(request.app.state.database, aplikacja, _konto(konto_id), zgloszenie)
    except aplikacje.KontoNiedostepne as blad:
        raise _niedostepne(blad) from None

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
