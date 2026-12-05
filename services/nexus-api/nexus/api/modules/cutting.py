# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/cutting.py
# Responsibility:   Implements cutting.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zaznaczanie obiektu myszką: odpowiedź na prośbę agenta i moduł „Wycinanie”.

* ``POST /api/zaznaczenia/{id}`` — kliknięcia człowieka dla prośby agenta
  (``ask_user_selection``) z okna rozmowy,
* ``POST /api/wycinanie/maska`` — maska obiektu dla modułu „Wycinanie”: ``sam3`` przez
  ``run_program`` w piaskownicy, jako zadanie w tle z podglądem.

Maskę liczy program serwera, a nie gotowiec: moduł składa polecenie ``sam3`` z kliknięć
tak samo, jak zrobiłby to agent, i uruchamia je tą samą drogą co agent.
"""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from nexus import selection as zaznaczenia
from nexus.api.auth import require_session
from nexus.creative import tasks as zadania
from nexus.creative.tasks import start_tool_job
from nexus.tools.programs import _nazwa_wejscia
from nexus.tools.selection import MODEL_SAM3, WATKI_SAM3

router = APIRouter(tags=["wycinanie"], dependencies=[Depends(require_session)])

# Dokładnie dwie skończone liczby: inny kształt albo NaN kończył się błędem 500 przy zaokrąglaniu.
Wspolrzedna = Annotated[float, Field(allow_inf_nan=False)]
Punkt = Annotated[list[Wspolrzedna], Field(min_length=2, max_length=2)]


class OdpowiedzZaznaczenia(BaseModel):
    punkty: list[Punkt] = Field(default_factory=list, max_length=zaznaczenia.MAX_PUNKTOW)
    pominiete: list[Punkt] = Field(default_factory=list, max_length=zaznaczenia.MAX_PUNKTOW)
    ramka: list[float] | None = None
    anuluj: bool = False


@router.post("/api/zaznaczenia/{identyfikator}")
async def odpowiedz_na_prosbe(
    identyfikator: str, payload: OdpowiedzZaznaczenia, request: Request
) -> dict[str, Any]:
    """Zapisuje kliknięcia dla prośby agenta; agent dostaje je od razu jako wynik narzędzia."""
    wlasciciel = (await require_session(request)).owner_id
    try:
        return zaznaczenia.odpowiedz(
            request.app.state.settings.data_dir,
            identyfikator,
            wlasciciel,
            payload.punkty,
            payload.pominiete,
            payload.ramka,
            payload.anuluj,
        )
    except zaznaczenia.BladZaznaczenia as blad:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(blad)) from blad


class ZadanieMaski(BaseModel):
    file_id: str
    nazwa: str = Field(max_length=200, description="Nazwa pliku z rozmowy (tak widzi go run_program).")
    film: bool = False
    punkty: list[Punkt] = Field(default_factory=list, max_length=zaznaczenia.MAX_PUNKTOW)
    pominiete: list[Punkt] = Field(default_factory=list, max_length=zaznaczenia.MAX_PUNKTOW)
    ramka: list[Wspolrzedna] | None = None
    klatki: int = Field(12, ge=1, le=900, description="Film: ile klatek policzyć (podgląd = 12).")


def _liczba(wartosc: float) -> str:
    return str(int(round(wartosc)))


@router.post("/api/wycinanie/maska", status_code=status.HTTP_202_ACCEPTED)
async def maska(payload: ZadanieMaski, request: Request) -> dict[str, Any]:
    """Maska obiektu z kliknięć: zdjęcie — maska i podgląd PNG; film — podgląd MP4 i maski w ZIP."""
    if not (payload.punkty or payload.ramka):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Kliknij obiekt albo narysuj ramkę.")
    wskazania: list[str] = []
    for x, y in payload.punkty:
        wskazania += ["--point", f"{_liczba(x)},{_liczba(y)}"]
    for x, y in payload.pominiete:
        wskazania += ["--neg", f"{_liczba(x)},{_liczba(y)}"]
    if payload.ramka:
        if len(payload.ramka) != 4:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Ramka to cztery liczby.")
        wskazania += ["--box", ",".join(_liczba(v) for v in payload.ramka)]
    wejscie = "--video" if payload.film else "--image"
    # Ta sama nazwa, pod którą run_program kładzie plik w katalogu roboczym.
    nazwa = _nazwa_wejscia(payload.nazwa)
    polecenie = [
        "sam3", "--model", MODEL_SAM3, wejscie, nazwa, *wskazania,
        "--out", "maska", "--threads", str(WATKI_SAM3),
    ]  # fmt: skip
    if payload.film:
        polecenie += ["--overlay", "podglad.mp4", "--frames", str(payload.klatki)]
        skrypt = '"$@" && (cd maska && python3 -m zipfile -c ../maski.zip .)'
        zwroc = ["podglad.mp4", "maski.zip"]
    else:
        polecenie += ["--overlay", "podglad.png"]
        skrypt = '"$@" && cp maska/mask.png maska.png'
        zwroc = ["podglad.png", "maska.png"]
    arguments = {
        "polecenie": "bash",
        "argumenty": ["-c", skrypt, "sam3", *polecenie],
        "pliki": [payload.file_id],
        "zwroc": zwroc,
        "limit_s": 1800 if payload.film else 300,
    }
    return await start_tool_job(request, "run_program", arguments, [payload.file_id])


@router.get("/api/wycinanie/zadania/{job_id}")
async def stan_zadania(job_id: str, request: Request) -> dict[str, Any]:
    return await zadania.stan_zadania(request, job_id)


@router.delete("/api/wycinanie/zadania/{job_id}")
async def anuluj_zadanie(job_id: str, request: Request) -> dict[str, Any]:
    return await zadania.anuluj_zadanie(request, job_id)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
