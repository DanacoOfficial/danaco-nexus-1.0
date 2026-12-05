# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/api/internal.py
# Responsibility:   Implements internal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wewnętrzne API programu kont dla Nexus Home (``nexus_home.account_directory`` w osobnych programach).

Trasy ``/internal/accounts-program/…`` wymagają podpisu kluczem usługi (``nexus_home.service_auth``).
"""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from nexus_accounts import directory, home_link
from nexus_accounts.oidc.tokens import sprawdz_token_dostepu
from nexus_home.service_auth import require_signature

router = APIRouter(prefix="/internal/accounts-program", dependencies=[Depends(require_signature)])


class ZmianaPlanu(BaseModel):
    dawny: str = Field(min_length=1, max_length=64)
    nowy: str = Field(min_length=1, max_length=64)


class Wiadomosc(BaseModel):
    klucz: str = Field(min_length=1, max_length=200)
    kod: str = Field(min_length=1, max_length=100)
    zmienne: dict[str, Any] = Field(default_factory=dict)


class Zdarzenie(BaseModel):
    typ: str = Field(min_length=1, max_length=100)
    tresc: dict[str, Any] = Field(default_factory=dict)
    okres: str = Field(default="", max_length=100)


class Sesja(BaseModel):
    token: str = Field(max_length=200)


class ZgodyZakupu(BaseModel):
    kwota_brutto_gr: int | None = None


class Haslo(BaseModel):
    haslo: str = Field(max_length=1024)
    licznik: str = Field(min_length=1, max_length=64)
    adres: str = Field(max_length=100)


def _database(request: Request) -> Any:
    return request.app.state.database


def _account_json(konto: directory.KontoKlienta | None) -> dict[str, Any]:
    if konto is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Konto nie istnieje.")
    return konto.to_json()


@router.get("/accounts/{konto_id}")
async def account(request: Request, konto_id: uuid.UUID) -> dict[str, Any]:
    async with _database(request).session() as session:
        return _account_json(await directory.account(session, konto_id))


@router.get("/account")
async def account_by_email(request: Request, email: str) -> dict[str, Any]:
    async with _database(request).session() as session:
        return _account_json(await directory.account_by_email(session, email))


@router.get("/domain")
async def ids_in_domain(request: Request, domena: str) -> dict[str, list[str]]:
    async with _database(request).session() as session:
        return {"identyfikatory": sorted(await directory.ids_in_domain(session, domena))}


@router.get("/count")
async def count_accounts(request: Request, tylko_aktywowane: bool = False) -> dict[str, int]:
    async with _database(request).session() as session:
        return {"liczba": await directory.count_accounts(session, tylko_aktywowane=tylko_aktywowane)}


@router.post("/legacy-plan")
async def change_legacy_plan(request: Request, dane: ZmianaPlanu) -> dict[str, int]:
    async with _database(request).session() as session:
        return {"liczba": await directory.change_legacy_plan(session, dane.dawny, dane.nowy)}


@router.get("/legacy-plan")
async def accounts_with_legacy_plan(request: Request, plan: str, domena: str) -> dict[str, list[str]]:
    async with _database(request).session() as session:
        konta = await directory.accounts_with_legacy_plan(session, plan, domena)
    return {"identyfikatory": [str(konto) for konto in konta]}


@router.delete("/accounts/{konto_id}")
async def delete_account(request: Request, konto_id: uuid.UUID, bez_home: bool = False) -> dict[str, bool]:
    """``bez_home=1``: usunięcie zlecił Home, który już usunął własne dane konta — bez wywołania zwrotnego."""
    with home_link.without_home_callback(bez_home):
        async with _database(request).session() as session:
            return {"usuniete": await directory.delete_account(session, konto_id)}


@router.post("/accounts/{konto_id}/message")
async def send_once(request: Request, konto_id: uuid.UUID, dane: Wiadomosc) -> dict[str, bool]:
    wynik = await directory.send_once(_database(request), dane.klucz, dane.kod, konto_id, dane.zmienne)
    budzik = getattr(request.app.state, "poczta_budzik", None)
    if wynik and budzik is not None:
        budzik.set()
    return {"zakolejkowana": wynik}


@router.post("/session")
async def session_account(request: Request, dane: Sesja) -> dict[str, Any]:
    """Konto sesji przeglądarki po tokenie z ciasteczka Home; 401 albo 403 jak trasy kont."""
    sesja = await directory.session_account(_database(request), dane.token)
    return {"konto": sesja.konto.to_json(), "haslo_do_zmiany": sesja.haslo_do_zmiany}


@router.get("/token-access")
async def access_token(request: Request) -> dict[str, str]:
    """Access token z nagłówka ``Authorization`` przekazanego przez Home (każdy odbiorca Nexusa)."""
    token = await sprawdz_token_dostepu(request, None, odbiorca=None)
    return {"sub": str(token.owner_id), "client_id": token.klient}


@router.get("/accounts/{konto_id}/entrustment")
async def entrustment(request: Request, konto_id: uuid.UUID) -> dict[str, Any]:
    async with _database(request).session() as session:
        konto = _account_json(await directory.account(session, konto_id))
        return {"konto": konto, "powierzenie": await directory.entrustment(session, konto_id)}


@router.post("/accounts/{konto_id}/consents-purchase")
async def purchase_consents(request: Request, konto_id: uuid.UUID, dane: ZgodyZakupu) -> dict[str, bool]:
    await directory.record_purchase_consents(_database(request), konto_id, dane.kwota_brutto_gr)
    return {"zapisane": True}


@router.post("/accounts/{konto_id}/password")
async def check_password(request: Request, konto_id: uuid.UUID, dane: Haslo) -> dict[str, bool]:
    prob = request.app.state.settings.login_attempts_per_15_min
    zgodne = await directory.check_password(
        _database(request), konto_id, dane.haslo, dane.licznik, dane.adres, prob
    )
    return {"zgodne": zgodne}


@router.post("/accounts/{konto_id}/event")
async def notify_apps(request: Request, konto_id: uuid.UUID, dane: Zdarzenie) -> dict[str, int]:
    async with _database(request).session() as session:
        return {"liczba": await directory.notify_apps(session, dane.typ, konto_id, dane.tresc, dane.okres)}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
