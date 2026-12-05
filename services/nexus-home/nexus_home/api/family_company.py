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

router = APIRouter(prefix="/api/konto", tags=["rodzina-firma"])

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


@router.get("/rodzina")
async def rodzina(request: Request, user: KontoKlienta = Depends(wymagaj_konta)) -> Response:
    return await _nexus(request, user, "GET", "/rodzina", params=_tozsamosc(user))


@router.post("/rodzina", status_code=status.HTTP_201_CREATED)
async def zaloz_rodzine(
    payload: NowaRodzina, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(
        request, user, "POST", "/rodzina", json={"rodzina": payload.nazwa, **_tozsamosc(user)}
    )


@router.post("/rodzina/zaproszenia", status_code=status.HTTP_201_CREATED)
async def zaproszenie_do_rodziny(
    payload: Zaproszenie, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "POST", "/rodzina/zaproszenia", json={"rola": payload.rola})


@router.delete("/rodzina/zaproszenia")
async def odwolaj_zaproszenia_rodziny(
    request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "DELETE", "/rodzina/zaproszenia")


@router.post("/rodzina/dolacz")
async def dolacz_do_rodziny(
    payload: Dolaczenie, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(
        request, user, "POST", "/rodzina/dolacz", json={"kod": payload.kod, **_tozsamosc(user)}
    )


@router.put("/rodzina/dzieci/{dziecko}/zasady")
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
    return await _nexus(request, user, "PUT", f"/rodzina/dzieci/{dziecko}/zasady", json=tresc)


@router.delete("/rodzina/czlonkowie/{czlonek}")
async def usun_z_rodziny(
    czlonek: uuid.UUID, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "DELETE", f"/rodzina/czlonkowie/{czlonek}")


# --- organizacja ---


@router.get("/organizacja")
async def organizacja(request: Request, user: KontoKlienta = Depends(wymagaj_konta)) -> Response:
    return await _nexus(request, user, "GET", "/organizacja", params=_tozsamosc(user))


@router.get("/organizacja/katalog-zasad")
async def katalog_zasad(request: Request, user: KontoKlienta = Depends(wymagaj_konta)) -> Response:
    try:
        return _przekaz(
            await rodzina_firma.katalog_zasad(
                request.app.state.settings, getattr(request.app.state, "nexus_transport", None)
            )
        )
    except rodzina_firma.BladUslugi as blad:
        return _blad_uslugi(blad)


@router.post("/organizacja", status_code=status.HTTP_201_CREATED)
async def zaloz_organizacje(
    payload: NowaOrganizacja, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(
        request, user, "POST", "/organizacja", json={"organizacja": payload.nazwa, **_tozsamosc(user)}
    )


@router.patch("/organizacja")
async def zmien_nazwe_organizacji(
    payload: NowaOrganizacja, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "PATCH", "/organizacja", json={"organizacja": payload.nazwa})


@router.delete("/organizacja")
async def usun_organizacje(request: Request, user: KontoKlienta = Depends(wymagaj_konta)) -> Response:
    return await _nexus(request, user, "DELETE", "/organizacja")


@router.post("/organizacja/zaproszenia", status_code=status.HTTP_201_CREATED)
async def zaproszenie_do_organizacji(
    payload: Zaproszenie, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "POST", "/organizacja/zaproszenia", json={"rola": payload.rola})


@router.delete("/organizacja/zaproszenia")
async def odwolaj_zaproszenia_organizacji(
    request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "DELETE", "/organizacja/zaproszenia")


@router.post("/organizacja/dolacz")
async def dolacz_do_organizacji(
    payload: Dolaczenie, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(
        request, user, "POST", "/organizacja/dolacz", json={"kod": payload.kod, **_tozsamosc(user)}
    )


@router.put("/organizacja/zasady")
async def zasady_organizacji(
    payload: ZasadyOrganizacji, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "PUT", "/organizacja/zasady", json={"zasady": payload.zasady})


@router.patch("/organizacja/czlonkowie/{czlonek}")
async def zmien_role_czlonka(
    czlonek: uuid.UUID,
    payload: RolaCzlonka,
    request: Request,
    user: KontoKlienta = Depends(wymagaj_konta),
) -> Response:
    return await _nexus(
        request, user, "PATCH", f"/organizacja/czlonkowie/{czlonek}", json={"rola": payload.rola}
    )


@router.delete("/organizacja/czlonkowie/{czlonek}")
async def usun_z_organizacji(
    czlonek: uuid.UUID, request: Request, user: KontoKlienta = Depends(wymagaj_konta)
) -> Response:
    return await _nexus(request, user, "DELETE", f"/organizacja/czlonkowie/{czlonek}")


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
