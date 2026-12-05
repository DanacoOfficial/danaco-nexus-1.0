# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/api/family_company.py
# Responsibility:   Implements family_company.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Punkty panelu konta: rodzina, organizacja i dane synchronizacji Nexus One.

Panel działa na sesji konta, a Home zleca operacje Nexusowi (rodziny, organizacje) i serwerowi Sync (dane
synchronizacji) w imieniu zalogowanego konta (``nexus_home.family_company``). Błędy użytkownika wracają jako
``{"detail": komunikat, "kod": kod, "pola": {…}}``, więc panel pokazuje je tak jak błędy reszty konta.
"""

from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from nexus_home import account_directory
from nexus_home import family_company as rodzina_firma
from nexus_home.account_directory import MAX_HASLO, KontoKlienta, wymagaj_konta

router = APIRouter(prefix="/api/account", tags=["rodzina-firma"])

BEZ_PAMIECI = {"Cache-Control": "no-store"}
KOD_ZLE_HASLO = "haslo_nieprawidlowe"
Host = Annotated[str, Field(max_length=300)]


class NowaRodzina(BaseModel):
    nazwa: str = Field(max_length=120)


class NowaOrganizacja(BaseModel):
    nazwa: str = Field(max_length=120)


class Zaproszenie(BaseModel):
    rola: str = Field(max_length=20)


class Dolaczenie(BaseModel):
    kod: str = Field(max_length=40)


class UstawieniaDziecka(BaseModel):
    tryb_filtra: str = Field(max_length=20)
    hosty_dozwolone: list[Host] = Field(default_factory=list, max_length=500)
    hosty_blokowane: list[Host] = Field(default_factory=list, max_length=500)
    bezpieczne_wyszukiwanie: bool
    blokada_incognito: bool
    # Godziny dostępu dziecka (okno godzin w filtrze nawigacji):
    # ``[{"days": [1..7], "from": "GG:MM", "to": "GG:MM"}]``, najwyżej 28 okien; pusta lista zdejmuje limit,
    # brak klucza zostawia godziny bez zmiany. Treść sprawdza Nexus.
    godziny_dostepu: list[dict[str, Any]] | None = Field(default=None, max_length=28)


class ZasadyOrganizacji(BaseModel):
    zasady: dict[str, Any]


class RolaCzlonka(BaseModel):
    rola: str = Field(max_length=20)


class CzyszczenieSync(BaseModel):
    password: str = Field(max_length=MAX_HASLO)


def _blad_uslugi(blad: rodzina_firma.BladUslugi) -> JSONResponse:
    """Wyłączona usługa to stan etapu, nie błąd: odpowiedź 200 z ``wylaczone``, bez błędu w konsoli."""
    if blad.kod == rodzina_firma.KOD_WYLACZONE:
        return JSONResponse({"wylaczone": True, "komunikat": blad.komunikat}, headers=BEZ_PAMIECI)
    return JSONResponse(
        {"detail": blad.komunikat, "kod": blad.kod}, status_code=blad.status, headers=BEZ_PAMIECI
    )


def _przekaz(odpowiedz: rodzina_firma.Odpowiedz) -> Response:
    """Odpowiedź usługi dla panelu: sukces bez zmian, odmowa jako ``detail`` z kodem i polami."""
    if 200 <= odpowiedz.status < 300:
        if odpowiedz.status == status.HTTP_204_NO_CONTENT or odpowiedz.tresc is None:
            return Response(status_code=status.HTTP_204_NO_CONTENT, headers=BEZ_PAMIECI)
        return JSONResponse(odpowiedz.tresc, status_code=odpowiedz.status, headers=BEZ_PAMIECI)
    tresc = odpowiedz.tresc if isinstance(odpowiedz.tresc, dict) else {}
    komunikat = tresc.get("komunikat")
    if not isinstance(komunikat, str):
        komunikat = "Sprawdź wpisane dane i spróbuj ponownie."
    wynik: dict[str, Any] = {"detail": komunikat, "kod": tresc.get("kod", "bledne_dane")}
    if isinstance(tresc.get("pola"), dict):
        wynik["pola"] = tresc["pola"]
    return JSONResponse(wynik, status_code=odpowiedz.status, headers=BEZ_PAMIECI)


def _tozsamosc(user: KontoKlienta) -> dict[str, str]:
    return {"email": user.email, "nazwa": user.name}


async def _nexus(
    request: Request,
    user: KontoKlienta,
    metoda: str,
    sciezka: str,
    *,
    json: Any = None,
    params: dict[str, str] | None = None,
) -> Response:
    try:
        return _przekaz(
            await rodzina_firma.nexus(
                request.app.state.settings,
                metoda,
                user.id,
                sciezka,
                json=json,
                params=params,
                transport=getattr(request.app.state, "nexus_transport", None),
            )
        )
    except rodzina_firma.BladUslugi as blad:
        return _blad_uslugi(blad)


# --- rodzina ---


@router.get("/family")
async def rodzina(request: Request, user: KontoKlienta = Depends(wymagaj_konta)) -> Response:
    return await _nexus(request, user, "GET", "/family", params=_tozsamosc(user))


@router.post("/family", status_code=status.HTTP_201_CREATED)
async def zaloz_rodzine(
    payload: NowaRodzina, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(
        request, user, "POST", "/family", json={"rodzina": payload.nazwa, **_tozsamosc(user)}
    )


@router.post("/family/invitations", status_code=status.HTTP_201_CREATED)
async def zaproszenie_do_rodziny(
    payload: Zaproszenie, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "POST", "/family/invitations", json={"rola": payload.rola})


@router.delete("/family/invitations")
async def odwolaj_zaproszenia_rodziny(
    request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "DELETE", "/family/invitations")


@router.post("/family/join")
async def dolacz_do_rodziny(
    payload: Dolaczenie, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(
        request, user, "POST", "/family/join", json={"kod": payload.kod, **_tozsamosc(user)}
    )


@router.put("/family/children/{dziecko}/rules")
async def zasady_dziecka(
    dziecko: uuid.UUID,
    payload: UstawieniaDziecka,
    request: Request,
    user: KontoKlienta = Depends(wymagaj_konta),
) -> Response:
    tresc = payload.model_dump()
    if "godziny_dostepu" not in payload.model_fields_set:
        # Starszy panel nie zna godzin dostępu: Nexus ma ich wtedy nie zmieniać.
        del tresc["godziny_dostepu"]
    return await _nexus(request, user, "PUT", f"/family/children/{dziecko}/rules", json=tresc)


@router.delete("/family/members/{czlonek}")
async def usun_z_rodziny(
    czlonek: uuid.UUID, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "DELETE", f"/family/members/{czlonek}")


# --- organizacja ---


@router.get("/organization")
async def organizacja(request: Request, user: KontoKlienta = Depends(wymagaj_konta)) -> Response:
    return await _nexus(request, user, "GET", "/organization", params=_tozsamosc(user))


@router.get("/organization/directory-rules")
async def katalog_zasad(request: Request, user: KontoKlienta = Depends(wymagaj_konta)) -> Response:
    try:
        return _przekaz(
            await rodzina_firma.katalog_zasad(
                request.app.state.settings, getattr(request.app.state, "nexus_transport", None)
            )
        )
    except rodzina_firma.BladUslugi as blad:
        return _blad_uslugi(blad)


@router.post("/organization", status_code=status.HTTP_201_CREATED)
async def zaloz_organizacje(
    payload: NowaOrganizacja, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(
        request, user, "POST", "/organization", json={"organizacja": payload.nazwa, **_tozsamosc(user)}
    )


@router.patch("/organization")
async def zmien_nazwe_organizacji(
    payload: NowaOrganizacja, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "PATCH", "/organization", json={"organizacja": payload.nazwa})


@router.delete("/organization")
async def usun_organizacje(request: Request, user: KontoKlienta = Depends(wymagaj_konta)) -> Response:
    return await _nexus(request, user, "DELETE", "/organization")


@router.post("/organization/invitations", status_code=status.HTTP_201_CREATED)
async def zaproszenie_do_organizacji(
    payload: Zaproszenie, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "POST", "/organization/invitations", json={"rola": payload.rola})


@router.delete("/organization/invitations")
async def odwolaj_zaproszenia_organizacji(
    request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "DELETE", "/organization/invitations")


@router.post("/organization/join")
async def dolacz_do_organizacji(
    payload: Dolaczenie, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(
        request, user, "POST", "/organization/join", json={"kod": payload.kod, **_tozsamosc(user)}
    )


@router.put("/organization/rules")
async def zasady_organizacji(
    payload: ZasadyOrganizacji, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "PUT", "/organization/rules", json={"zasady": payload.zasady})


@router.patch("/organization/members/{czlonek}")
async def zmien_role_czlonka(
    czlonek: uuid.UUID,
    payload: RolaCzlonka,
    request: Request,
    user: KontoKlienta = Depends(wymagaj_konta),
) -> Response:
    return await _nexus(
        request, user, "PATCH", f"/organization/members/{czlonek}", json={"rola": payload.rola}
    )


@router.delete("/organization/members/{czlonek}")
async def usun_z_organizacji(
    czlonek: uuid.UUID, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "DELETE", f"/organization/members/{czlonek}")


# --- dane synchronizacji Nexus One ---


@router.get("/sync")
async def dane_sync(request: Request, user: KontoKlienta = Depends(wymagaj_konta)) -> Response:
    """Ile elementów każdego rodzaju przechowuje Sync i które przeglądarki się synchronizują."""
    try:
        odpowiedz = await rodzina_firma.sync(
            request.app.state.settings,
            "GET",
            user.id,
            transport=getattr(request.app.state, "sync_transport", None),
        )
    except rodzina_firma.BladUslugi as blad:
        return _blad_uslugi(blad)
    return JSONResponse(rodzina_firma.widok_sync(odpowiedz.tresc), headers=BEZ_PAMIECI)


@router.delete("/sync")
async def wyczysc_sync(
    payload: CzyszczenieSync, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    """Czyści dane Sync konta po podaniu hasła; przeglądarki wyślą swoje dane od nowa."""
    if not await account_directory.potwierdz_haslo(request, user.id, payload.password, "czyszczenie-sync"):
        return JSONResponse(
            {"detail": "Hasło jest nieprawidłowe. Wpisz je ponownie.", "kod": KOD_ZLE_HASLO},
            status_code=status.HTTP_401_UNAUTHORIZED,
            headers=BEZ_PAMIECI,
        )
    try:
        await rodzina_firma.sync(
            request.app.state.settings,
            "DELETE",
            user.id,
            transport=getattr(request.app.state, "sync_transport", None),
        )
    except rodzina_firma.BladUslugi as blad:
        return _blad_uslugi(blad)
    return Response(status_code=status.HTTP_204_NO_CONTENT, headers=BEZ_PAMIECI)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
