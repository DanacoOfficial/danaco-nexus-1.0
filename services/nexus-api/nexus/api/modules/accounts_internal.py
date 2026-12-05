# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/accounts_internal.py
# Responsibility:   Implements accounts_internal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zdarzenia Nexus Home o koncie dla Nexusa: usunięcie konta i dane ponad plan.

Umowa: ``umowy/konta/openapi.yaml`` (webhook ``zdarzeniaKonta``, W7) i
``dokumentacja/integrations/nexus-home-events-accounts.md``. Home wysyła ``POST
/api/wewnetrzne/zdarzenia-konta`` przez
pętlę zwrotną z sekretem w nagłówku ``X-Nexus-Sekret``. To osobny sekret na aplikację (ADR-0011 Home), z
własnego
pliku ``home_zdarzenia_sekret_file`` (``DANACO_NEXUS_1_HOME_EVENTS_SECRET_FILE``), nie ze wspólnego sekretu
punktów
rodzin
i organizacji; publiczny serwer Caddy odpowiada 404 na ``/api/wewnetrzne``.
Różnica wobec umowy: ścieżka ma przedrostek ``/api``, jak wszystkie wewnętrzne punkty Nexusa — adres odbiorcy
w Home
wskazuje ją w całości.

* ``konto_usuniete`` — konto usunięte przez użytkownika: natychmiast znikają wszystkie dane konta w Nexusie,
także wpisy
  jego dziennika audytowego (``usuwanie_konta.usun_dane_konta``).
* ``dane_ponad_plan_do_usuniecia`` — brak opłaty przez 30 dni, konto przeszło na plan ``free``: znikają dane
funkcji
  płatnych ponad ``limity`` tego planu (``usuwanie_konta.usun_dane_ponad_plan``), konto zostaje. Asystent
  zostaje tylko
  przy ``limity.zadania_rownolegle`` > 0 (umowa: 0 oznacza plan bez asystenta), pliki — do wysokości
  ``przestrzen_mb``.

Odpowiedź 200 potwierdza wykonanie. Przetwarzanie jest idempotentne z konstrukcji (``id`` trafia do
dziennika): powtórzone
zdarzenie niczego już nie usuwa i nie dopisuje wpisu audytu. 409 ``zadania_trwaja`` znaczy „ponów za chwilę”
(zadania
konta jeszcze się zatrzymują); Home ponawia każdą odpowiedź inną niż 200.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from nexus.deletion_accounts import (
    PlanDocelowy,
    PrzebiegiTrwaja,
    UsuniecieNiedozwolone,
    usun_dane_konta,
    usun_dane_ponad_plan,
)
from nexus.families_organizations.errors import BladNadzoru

logger = logging.getLogger(__name__)

NAGLOWEK_SEKRETU = "X-Nexus-Sekret"


def _sekret(request: Request) -> str:
    try:
        return request.app.state.settings.home_zdarzenia_sekret_file.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


async def wymagaj_sekretu(request: Request) -> None:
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


router = APIRouter(prefix="/api/wewnetrzne", tags=["wewnetrzne"], dependencies=[Depends(wymagaj_sekretu)])


class LimityPlanuWejscie(BaseModel):
    """Limity planu docelowego (umowa ``LimityPlanu``); Nexus czyta przestrzeń i zadania naraz, resztę
    ignoruje."""

    model_config = ConfigDict(extra="ignore")

    przestrzen_mb: int = Field(ge=0)
    zadania_rownolegle: int = Field(ge=0)


class ZdarzenieKonta(BaseModel):
    """Treść zdarzenia z umowy ``ZdarzenieKonta``."""

    model_config = ConfigDict(extra="ignore")

    id: uuid.UUID
    zdarzenie: Literal["konto_usuniete", "dane_ponad_plan_do_usuniecia"]
    sub: uuid.UUID
    czas: datetime
    plan_docelowy: Annotated[str, Field(min_length=1, max_length=40)] | None = None
    limity: LimityPlanuWejscie | None = None


def _odpowiedz(dane: dict[str, Any]) -> JSONResponse:
    return JSONResponse(dane, headers={"Cache-Control": "no-store"})


@router.post("/zdarzenia-konta")
async def zdarzenie_konta(request: Request, zdarzenie: ZdarzenieKonta) -> JSONResponse:
    """Przyjmuje zdarzenie konta z Home; 200 po wykonaniu (także powtórzonego)."""
    ustawienia = request.app.state.settings
    if ustawienia.admin_sub and str(zdarzenie.sub).lower() == ustawienia.admin_sub.lower():
        # Danych właściciela instalacji nie usuwa się z poziomu konta; 200, żeby Home nie ponawiał bez końca.
        logger.warning("Zdarzenie %s dla konta właściciela instalacji pominięte.", zdarzenie.id)
        return _odpowiedz({"wykonano": False, "powod": "konto_wlasciciela"})
    if zdarzenie.zdarzenie == "dane_ponad_plan_do_usuniecia" and zdarzenie.limity is None:
        raise BladNadzoru(
            422, "brak_limitow", "Zdarzenie dane_ponad_plan_do_usuniecia wymaga pola limity planu docelowego."
        )
    try:
        if zdarzenie.zdarzenie == "konto_usuniete":
            wynik = await usun_dane_konta(ustawienia, request.app.state.database, zdarzenie.sub)
        else:
            assert zdarzenie.limity is not None
            wynik = await usun_dane_ponad_plan(
                ustawienia,
                request.app.state.database,
                zdarzenie.sub,
                PlanDocelowy(
                    przestrzen_mb=zdarzenie.limity.przestrzen_mb,
                    asystent=zdarzenie.limity.zadania_rownolegle > 0,
                ),
            )
    except PrzebiegiTrwaja as blad:
        raise BladNadzoru(409, "zadania_trwaja", str(blad)) from blad
    except UsuniecieNiedozwolone as blad:
        logger.warning("Zdarzenie %s pominięte: %s", zdarzenie.id, blad)
        return _odpowiedz({"wykonano": False, "powod": "konto_wlasciciela"})
    logger.info("Zdarzenie Home %s (%s) wykonane: %s", zdarzenie.id, zdarzenie.zdarzenie, wynik)
    return _odpowiedz({"wykonano": True, "usunieto": wynik})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
