# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/api/saml.py
# Responsibility:   Implements saml.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""SAML organizacji: konfiguracja dostawcy tożsamości (administrator organizacji) i metadane usługodawcy."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from nexus_accounts import accounts as konta
from nexus_accounts import saml
from nexus_home import account_events
from nexus_home.config import Settings
from nexus_home.models.accounts import PortalUser

router = APIRouter(tags=["saml"])

BEZ_PAMIECI = {"Cache-Control": "no-store"}
NIE_ADMINISTRATOR = "Konfigurację logowania SAML zmienia administrator organizacji."
BRAK_ORGANIZACJI = "Nie należysz do żadnej organizacji. Najpierw załóż ją w sekcji Organizacja."


class KonfiguracjaSaml(BaseModel):
    idp_entity_id: str = Field(max_length=500)
    idp_sso_url: str = Field(max_length=500)
    certyfikaty: list[str] = Field(max_length=saml.MAX_CERTYFIKATOW)
    domeny: list[str] = Field(default_factory=list, max_length=saml.MAX_DOMEN)
    wlaczone: bool = False


def _ustawienia(request: Request) -> Settings:
    return request.app.state.settings


async def _organizacja_administratora(request: Request, user: PortalUser) -> uuid.UUID:
    """Identyfikator organizacji konta; odmowa, gdy konto nie jest jej administratorem."""
    try:
        organizacja = await account_events.organizacja_konta(
            _ustawienia(request),
            user.id,
            user.email,
            user.name,
            getattr(request.app.state, "nexus_transport", None),
        )
    except account_events.UslugaNiedostepna as blad:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(blad)) from blad
    if organizacja is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, BRAK_ORGANIZACJI)
    if organizacja.get("moja_rola") != "administrator":
        raise HTTPException(status.HTTP_403_FORBIDDEN, NIE_ADMINISTRATOR)
    try:
        return uuid.UUID(str(organizacja["id"]))
    except (KeyError, ValueError) as blad:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, account_events.NIEDOSTEPNE) from blad


@router.get("/api/account/organization/sso-saml")
async def konfiguracja(request: Request, user: PortalUser = Depends(konta.wymagaj_konta)) -> Response:
    # Nexus bez konfiguracji to stan etapu, jak w sekcjach Rodzina i Organizacja: odpowiedź 200
    # z ``wylaczone``, dzięki czemu panel ukrywa sekcję bez błędu w konsoli przeglądarki.
    # Konto bez organizacji albo bez roli administratora to zwykły stan konta, nie błąd: odczyt
    # zwraca 200 z ``dostepne: false`` i panel ukrywa sekcję. Zapis i usunięcie dalej odpowiadają
    # 404 albo 403.
    try:
        organizacja = await _organizacja_administratora(request, user)
    except HTTPException as blad:
        if isinstance(blad.__cause__, account_events.UslugaWylaczona):
            return JSONResponse({"wylaczone": True, "komunikat": blad.detail}, headers=BEZ_PAMIECI)
        if blad.status_code in (status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND):
            return JSONResponse({"dostepne": False, "komunikat": blad.detail}, headers=BEZ_PAMIECI)
        raise
    async with request.app.state.database.session() as session:
        wpis = await saml.pobierz(session, organizacja)
    tresc: dict[str, Any] = {
        "uslugodawca": saml.dane_uslugodawcy(_ustawienia(request), organizacja),
        "konfiguracja": saml.opis(wpis) if wpis is not None else None,
    }
    return JSONResponse(tresc, headers=BEZ_PAMIECI)


@router.put("/api/account/organization/sso-saml")
async def zapisz_konfiguracje(
    payload: KonfiguracjaSaml, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> Response:
    organizacja = await _organizacja_administratora(request, user)
    async with request.app.state.database.session() as session:
        try:
            wpis = await saml.zapisz(
                session,
                organizacja,
                user.id,
                idp_entity_id=payload.idp_entity_id,
                idp_sso_url=payload.idp_sso_url,
                certyfikaty=payload.certyfikaty,
                domeny=payload.domeny,
                wlaczone=payload.wlaczone,
            )
        except saml.BladSaml as blad:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(blad)) from blad
        tresc = {
            "uslugodawca": saml.dane_uslugodawcy(_ustawienia(request), organizacja),
            "konfiguracja": saml.opis(wpis),
        }
    return JSONResponse(tresc, headers=BEZ_PAMIECI)


@router.delete("/api/account/organization/sso-saml")
async def usun_konfiguracje(
    request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, bool]:
    organizacja = await _organizacja_administratora(request, user)
    async with request.app.state.database.session() as session:
        if not await saml.usun(session, organizacja):
            raise HTTPException(
                status.HTTP_404_NOT_FOUND, "Ta organizacja nie ma skonfigurowanego logowania SAML."
            )
    return {"ok": True}


@router.get("/saml/{organizacja}/metadata")
async def metadane(organizacja: uuid.UUID, request: Request) -> Response:
    """Metadane usługodawcy do wgrania u dostawcy tożsamości; publiczne, bez danych organizacji."""
    if not _ustawienia(request).public_url:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Adres etapu nie jest skonfigurowany.")
    return Response(
        saml.metadane_xml(_ustawienia(request), organizacja),
        media_type="application/samlmetadata+xml",
        headers={"Cache-Control": "public, max-age=300"},
    )


@router.post("/saml/{organizacja}/acs")
async def odbior_odpowiedzi(organizacja: uuid.UUID) -> Response:
    """Odbiór odpowiedzi SAML jest wyłączony do czasu weryfikacji podpisu (zobacz ``nexus_accounts.saml``)."""
    return JSONResponse(
        {"detail": "Logowanie przez SAML nie jest jeszcze włączone dla tej platformy."},
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        headers=BEZ_PAMIECI,
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
