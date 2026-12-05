# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/families_organizations_internal.py
# Responsibility:   Implements families_organizations_internal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wewnętrzne punkty rodzin i organizacji wołane przez Nexus Home (panel konta), nie przez przeglądarki.

Umowa: ``repozytorium/umowy/rodzina-firma/openapi.yaml``. Home uwierzytelnia użytkownika ciasteczkiem panelu,
a Nexusa woła przez pętlę zwrotną z sekretem współdzielonym w nagłówku ``X-Nexus-Home-Sekret``; konto,
w imieniu którego działa, jest w ścieżce (``sub`` Home). Publiczny serwer Caddy odpowiada 404
na ``/api/wewnetrzne``.
"""

from __future__ import annotations

import hashlib
import hmac
import time
import uuid
from collections import defaultdict, deque
from collections.abc import Awaitable, Callable
from typing import Any

from fastapi import APIRouter, Body, Depends, Request, Response
from fastapi.responses import JSONResponse

from nexus.families_organizations import family as rodziny
from nexus.families_organizations import organizations as organizacje
from nexus.families_organizations.errors import BladNadzoru
from nexus.families_organizations.family import Tozsamosc

NAGLOWEK_SEKRETU = "X-Nexus-Home-Sekret"
#: Nieudane przyjęcia kodu zaproszenia z jednego konta w oknie: dalej 429, zanim ktoś zgadnie kod.
NAJWIECEJ_NIEUDANYCH_KODOW = 10
OKNO_KODOW_S = 3600.0
_nieudane_kody: dict[uuid.UUID, deque[float]] = defaultdict(deque)


def _sekret(request: Request) -> str:
    try:
        return request.app.state.settings.home_sekret_wewnetrzny_file.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


async def wymagaj_home(request: Request) -> None:
    oczekiwany = _sekret(request)
    podany = request.headers.get(NAGLOWEK_SEKRETU, "")
    if (
        not oczekiwany
        or not podany
        or not hmac.compare_digest(
            hashlib.sha256(podany.encode()).digest(), hashlib.sha256(oczekiwany.encode()).digest()
        )
    ):
        raise BladNadzoru(401, "sekret_niezgodny", "Nieprawidłowy sekret wywołania wewnętrznego.")


router = APIRouter(
    prefix="/api/wewnetrzne/konta/{sub}", tags=["wewnetrzne"], dependencies=[Depends(wymagaj_home)]
)


def _tozsamosc(sub: uuid.UUID, dane: dict[str, Any]) -> Tozsamosc:
    email = dane.get("email")
    nazwa = dane.get("nazwa")
    return Tozsamosc(
        konto=sub,
        email=email.strip() if isinstance(email, str) else "",
        nazwa=nazwa.strip() if isinstance(nazwa, str) else "",
    )


def _kod_dozwolony(sub: uuid.UUID) -> None:
    teraz = time.monotonic()
    proby = _nieudane_kody[sub]
    while proby and teraz - proby[0] > OKNO_KODOW_S:
        proby.popleft()
    if len(proby) >= NAJWIECEJ_NIEUDANYCH_KODOW:
        raise BladNadzoru(429, "za_duzo_prob", "Za dużo błędnych kodów. Spróbuj ponownie za godzinę.")


async def _przyjmij_kod(sub: uuid.UUID, wykonaj: Callable[[], Awaitable[dict[str, Any]]]) -> dict[str, Any]:
    _kod_dozwolony(sub)
    try:
        return await wykonaj()
    except BladNadzoru as blad:
        if blad.status == 404:
            _nieudane_kody[sub].append(time.monotonic())
        raise


def _odpowiedz(dane: dict[str, Any] | None = None, status_http: int = 200) -> JSONResponse:
    return JSONResponse(dane or {}, status_code=status_http, headers={"Cache-Control": "no-store"})


@router.get("/rodzina")
async def rodzina_stan(request: Request, sub: uuid.UUID, email: str = "", nazwa: str = "") -> JSONResponse:
    return _odpowiedz(await rodziny.stan(request.app.state.database, Tozsamosc(sub, email, nazwa)))


@router.post("/rodzina")
async def rodzina_utworz(request: Request, sub: uuid.UUID, dane: dict[str, Any] = Body(...)) -> JSONResponse:
    stan = await rodziny.utworz(request.app.state.database, _tozsamosc(sub, dane), dane.get("rodzina"))
    return _odpowiedz(stan, 201)


@router.post("/rodzina/zaproszenia")
async def rodzina_zaproszenie(
    request: Request, sub: uuid.UUID, dane: dict[str, Any] = Body(...)
) -> JSONResponse:
    return _odpowiedz(await rodziny.zaproszenie(request.app.state.database, sub, dane.get("rola")), 201)


@router.delete("/rodzina/zaproszenia")
async def rodzina_odwolaj_zaproszenia(request: Request, sub: uuid.UUID) -> Response:
    await rodziny.odwolaj_zaproszenia(request.app.state.database, sub)
    return Response(status_code=204)


@router.post("/rodzina/dolacz")
async def rodzina_dolacz(request: Request, sub: uuid.UUID, dane: dict[str, Any] = Body(...)) -> JSONResponse:
    database = request.app.state.database
    return _odpowiedz(
        await _przyjmij_kod(sub, lambda: rodziny.dolacz(database, _tozsamosc(sub, dane), dane.get("kod")))
    )


@router.put("/rodzina/dzieci/{dziecko}/zasady")
async def rodzina_zasady_dziecka(
    request: Request, sub: uuid.UUID, dziecko: uuid.UUID, dane: dict[str, Any] = Body(...)
) -> JSONResponse:
    return _odpowiedz(await rodziny.ustaw_zasady_dziecka(request.app.state.database, sub, dziecko, dane))


@router.delete("/rodzina/czlonkowie/{czlonek}")
async def rodzina_usun_czlonka(request: Request, sub: uuid.UUID, czlonek: uuid.UUID) -> Response:
    await rodziny.usun_czlonka(request.app.state.database, sub, czlonek)
    return Response(status_code=204)


@router.get("/organizacja")
async def organizacja_stan(
    request: Request, sub: uuid.UUID, email: str = "", nazwa: str = ""
) -> JSONResponse:
    return _odpowiedz(await organizacje.stan(request.app.state.database, Tozsamosc(sub, email, nazwa)))


@router.post("/organizacja")
async def organizacja_utworz(
    request: Request, sub: uuid.UUID, dane: dict[str, Any] = Body(...)
) -> JSONResponse:
    stan = await organizacje.utworz(
        request.app.state.database, _tozsamosc(sub, dane), dane.get("organizacja")
    )
    return _odpowiedz(stan, 201)


@router.patch("/organizacja")
async def organizacja_nazwa(request: Request, sub: uuid.UUID, dane: dict[str, Any] = Body(...)) -> Response:
    await organizacje.zmien_nazwe(request.app.state.database, sub, dane.get("organizacja"))
    return Response(status_code=204)


@router.delete("/organizacja")
async def organizacja_usun(request: Request, sub: uuid.UUID) -> Response:
    await organizacje.usun_organizacje(request.app.state.database, sub)
    return Response(status_code=204)


@router.post("/organizacja/zaproszenia")
async def organizacja_zaproszenie(
    request: Request, sub: uuid.UUID, dane: dict[str, Any] = Body(...)
) -> JSONResponse:
    return _odpowiedz(await organizacje.zaproszenie(request.app.state.database, sub, dane.get("rola")), 201)


@router.delete("/organizacja/zaproszenia")
async def organizacja_odwolaj_zaproszenia(request: Request, sub: uuid.UUID) -> Response:
    await organizacje.odwolaj_zaproszenia(request.app.state.database, sub)
    return Response(status_code=204)


@router.post("/organizacja/dolacz")
async def organizacja_dolacz(
    request: Request, sub: uuid.UUID, dane: dict[str, Any] = Body(...)
) -> JSONResponse:
    database = request.app.state.database
    return _odpowiedz(
        await _przyjmij_kod(sub, lambda: organizacje.dolacz(database, _tozsamosc(sub, dane), dane.get("kod")))
    )


@router.put("/organizacja/zasady")
async def organizacja_zasady(
    request: Request, sub: uuid.UUID, dane: dict[str, Any] = Body(...)
) -> JSONResponse:
    zasady = await organizacje.ustaw_zasady(request.app.state.database, sub, dane.get("zasady"))
    return _odpowiedz({"zasady": zasady})


@router.patch("/organizacja/czlonkowie/{czlonek}")
async def organizacja_rola(
    request: Request, sub: uuid.UUID, czlonek: uuid.UUID, dane: dict[str, Any] = Body(...)
) -> Response:
    await organizacje.zmien_role(request.app.state.database, sub, czlonek, dane.get("rola"))
    return Response(status_code=204)


@router.delete("/organizacja/czlonkowie/{czlonek}")
async def organizacja_usun_czlonka(request: Request, sub: uuid.UUID, czlonek: uuid.UUID) -> Response:
    await organizacje.usun_czlonka(request.app.state.database, sub, czlonek)
    return Response(status_code=204)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
