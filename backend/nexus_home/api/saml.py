"""SAML organizacji: konfiguracja dostawcy tożsamości (administrator organizacji) i metadane usługodawcy."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from nexus_home import konta, rodzina_firma, saml
from nexus_home.config import Settings
from nexus_home.models.konta import PortalUser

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
        odpowiedz = await rodzina_firma.nexus(
            _ustawienia(request),
            "GET",
            user.id,
            "/organizacja",
            params={"email": user.email, "nazwa": user.name},
            transport=getattr(request.app.state, "nexus_transport", None),
        )
    except rodzina_firma.BladUslugi as blad:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, blad.komunikat) from blad
    organizacja = odpowiedz.tresc.get("organizacja") if isinstance(odpowiedz.tresc, dict) else None
    if odpowiedz.status != 200 or not isinstance(organizacja, dict):
        raise HTTPException(status.HTTP_404_NOT_FOUND, BRAK_ORGANIZACJI)
    if organizacja.get("moja_rola") != "administrator":
        raise HTTPException(status.HTTP_403_FORBIDDEN, NIE_ADMINISTRATOR)
    try:
        return uuid.UUID(str(organizacja["id"]))
    except (KeyError, ValueError) as blad:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, rodzina_firma.NIEDOSTEPNE) from blad


@router.get("/api/konto/organizacja/sso-saml")
async def konfiguracja(request: Request, user: PortalUser = Depends(konta.wymagaj_konta)) -> Response:
    organizacja = await _organizacja_administratora(request, user)
    async with request.app.state.database.session() as session:
        wpis = await saml.pobierz(session, organizacja)
    tresc: dict[str, Any] = {
        "uslugodawca": saml.dane_uslugodawcy(_ustawienia(request), organizacja),
        "konfiguracja": saml.opis(wpis) if wpis is not None else None,
    }
    return JSONResponse(tresc, headers=BEZ_PAMIECI)


@router.put("/api/konto/organizacja/sso-saml")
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


@router.delete("/api/konto/organizacja/sso-saml")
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
    """Odbiór odpowiedzi SAML jest wyłączony do czasu weryfikacji podpisu (zob. ``nexus_home.saml``)."""
    return JSONResponse(
        {"detail": "Logowanie przez SAML nie jest jeszcze włączone dla tej platformy."},
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        headers=BEZ_PAMIECI,
    )
