# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/nexus_one.py
# Responsibility:   Implements nexus_one.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Punkty API Nexusa dla przeglądarki Nexus One (token dostępu wydany przez Nexus Home).

Kolejność sprawdzeń jak w asystencie: token (401), zakres (403), aktywny plan płatny (402
``wymagana_usluga_nexus``), dopiero potem zasób. Zasady profilu nie wymagają planu: ograniczenia
organizacji i rodziny nie mogą zależeć od płatności.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, time, timedelta
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from nexus.calendar import CalendarClient, CalendarError, CalendarNotConfigured, EventData, When
from nexus.cloud_accounts import BladKontaChmury
from nexus.db import ADMIN_OWNER, utcnow
from nexus.home.asset import TokenDostepu, sprawdz_token_dostepu
from nexus.home.client import BladHome
from nexus.home.service import OdmowaUslugi, wymagaj_uslugi, zakup_url
from nexus.nexus_one import cloud as chmura
from nexus.nexus_one.catalog_rules import katalog_json
from nexus.nexus_one.rules import zasady_profilu
from nexus.payments import credits as kredyty
from nexus.payments.permissions import limity_uzytkownika

router = APIRouter(prefix="/api/nexus-one", tags=["nexus-one"])
logger = logging.getLogger(__name__)

BEZ_PAMIECI = {"Cache-Control": "no-store"}
KOD_BRAK_SYNCHRONIZACJI = "wymagana_synchronizacja_chmury"
KOMUNIKAT_BRAK_SYNCHRONIZACJI = (
    "Chmura w przeglądarce (WebDAV) wymaga planu z synchronizacją. Plan zmienisz w panelu konta Nexus Home."
)


async def komunikat_braku_synchronizacji(request: Request, owner: uuid.UUID) -> str:
    """Komunikat z nazwą planu konta (dane Home); bez odpowiedzi Home — tekst ogólny."""
    try:
        limity = await limity_uzytkownika(request.app.state.settings, owner)
    except (BladHome, OSError) as blad:
        logger.warning("Plan konta %s nieznany przy odmowie chmury: %s", owner, blad)
        return KOMUNIKAT_BRAK_SYNCHRONIZACJI
    if not limity.nazwa_planu:
        return KOMUNIKAT_BRAK_SYNCHRONIZACJI
    return (
        f"Plan {limity.nazwa_planu} nie obejmuje synchronizacji, więc chmura w przeglądarce (WebDAV) "
        "jest niedostępna. Plan z synchronizacją wybierzesz w panelu konta Nexus Home."
    )


#: Najwięcej wydarzeń w odpowiedzi ``kalendarz/nastepne`` (karta „Następne” nowej karty).
NASTEPNE_WYDARZENIA = 3

ZAKRESY_NEXUS_ONE = frozenset(
    {"nexus.sync", "nexus.assistant", "nexus.cloud", "nexus.browser_policy", "nexus.calendar"}
)


@router.get("/uprawnienia")
async def uprawnienia(request: Request) -> dict[str, Any]:
    """Stan usługi Nexus konta dla przeglądarki; odpowiada także kontom bez aktywnego planu."""
    token = await sprawdz_token_dostepu(request, None, None)
    if not token.zakresy & ZAKRESY_NEXUS_ONE:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Brak zakresu Nexus One.",
            headers={"WWW-Authenticate": 'Bearer error="insufficient_scope"'},
        )
    saldo = None
    if token.nexus_active:
        saldo = (await kredyty.stan(request.app.state.settings, token.owner_id)).saldo
    return {
        "plan": token.plan,
        "aktywny": token.nexus_active,
        "asystent": token.nexus_active,
        "chmura": token.nexus_active,
        "kredyty": saldo,
        "zakup_url": zakup_url(request),
    }


def _odmowa(kod_http: int, kod: str, komunikat: str) -> JSONResponse:
    return JSONResponse({"kod": kod, "komunikat": komunikat}, status_code=kod_http, headers=BEZ_PAMIECI)


@router.post("/chmura/dostep", response_model=None)
async def chmura_dostep(request: Request) -> JSONResponse:
    """WebDAV własnego konta Nextcloud: login i nowe hasło aplikacji dla urządzenia tokenu.

    Każde wywołanie wydaje nowe hasło i unieważnia poprzednie hasła tego urządzenia.
    """
    token = await sprawdz_token_dostepu(request, "nexus.cloud")
    await wymagaj_uslugi(request)
    if token.owner_id == ADMIN_OWNER:
        return _odmowa(
            status.HTTP_409_CONFLICT,
            "chmura_konto_techniczne",
            "Właściciel instalacji pracuje na koncie technicznym chmury — bez haseł aplikacji urządzeń.",
        )
    try:
        dostep = await chmura.wydaj(
            request.app.state.settings,
            request.app.state.database,
            token.owner_id,
            token.rodzina_id,
            getattr(request.app.state, "cloud_transport", None),
        )
    except chmura.BrakKontaChmury:
        komunikat = await komunikat_braku_synchronizacji(request, token.owner_id)
        raise OdmowaUslugi(KOD_BRAK_SYNCHRONIZACJI, komunikat, zakup_url(request)) from None
    except (chmura.BladHaslaChmury, BladKontaChmury, httpx.HTTPError, OSError) as blad:
        logger.warning("Dostęp WebDAV Nexus One konta %s: %s", token.owner_id, blad)
        return _odmowa(
            status.HTTP_502_BAD_GATEWAY, "chmura_niedostepna", "Chmura nie odpowiedziała. Spróbuj za chwilę."
        )
    return JSONResponse(
        {"webdav_url": dostep.webdav_url, "login": dostep.login, "haslo_aplikacji": dostep.haslo_aplikacji},
        headers=BEZ_PAMIECI,
    )


@router.get("/zasady-profilu")
async def zasady(request: Request) -> dict[str, Any]:
    """Rodzaj profilu i zasady Chromium konta — kształt ``GET /v1/browser/profile-policy``."""
    token = await sprawdz_token_dostepu(request, "nexus.browser_policy")
    return await zasady_profilu(request.app.state.database, token.sub)


@router.get("/katalog-zasad")
async def katalog_zasad() -> JSONResponse:
    """Zasady Chromium ustawiane przez organizację; źródło szablonów dla administratorów IT."""
    return JSONResponse(katalog_json(), headers={"Cache-Control": "public, max-age=3600"})


def nastepne_wydarzenia(klient: CalendarClient, teraz: datetime) -> dict[str, Any]:
    """Trwające i nadchodzące wydarzenia od ``teraz`` do końca dnia w strefie kalendarza.

    Wydarzenia całodniowe nie mają godziny, więc nie trafiają ani na listę, ani do licznika.
    ``pozostale_dzis`` to wydarzenia dnia ponad zwrócone na liście.
    """
    lokalnie = teraz.astimezone(klient.tz)
    koniec_dnia = datetime.combine(lokalnie.date() + timedelta(days=1), time.min, tzinfo=klient.tz)
    wydarzenia = []
    for wpis in klient.events(lokalnie, koniec_dnia):
        if wpis["all_day"]:
            continue
        poczatek = datetime.fromisoformat(wpis["start"])
        koniec = datetime.fromisoformat(wpis["end"])
        # Zapytanie CalDAV zwraca wydarzenia nachodzące na przedział — granice sprawdzamy sami.
        if koniec <= lokalnie or poczatek >= koniec_dnia:
            continue
        wydarzenia.append(
            {
                "tytul": wpis["summary"],
                "poczatek": poczatek.astimezone(klient.tz).isoformat(timespec="seconds"),
                "koniec": koniec.astimezone(klient.tz).isoformat(timespec="seconds"),
                "miejsce": wpis["location"] or None,
            }
        )
    wydarzenia.sort(
        key=lambda wydarzenie: (wydarzenie["poczatek"], wydarzenie["koniec"], wydarzenie["tytul"])
    )
    return {
        "wydarzenia": wydarzenia[:NASTEPNE_WYDARZENIA],
        "pozostale_dzis": max(len(wydarzenia) - NASTEPNE_WYDARZENIA, 0),
    }


@router.get("/kalendarz/nastepne")
async def kalendarz_nastepne(request: Request) -> JSONResponse:
    """Do trzech najbliższych wydarzeń dnia z kalendarza Nexusa (karta „Następne”)."""
    token = await sprawdz_token_dostepu(request, "nexus.calendar")
    await wymagaj_uslugi(request)
    settings = request.app.state.settings
    transport = getattr(request.app.state, "calendar_transport", None)
    teraz = utcnow()

    def odczytaj() -> dict[str, Any]:
        with CalendarClient(settings, transport=transport, owner=token.owner_id) as klient:
            return nastepne_wydarzenia(klient, teraz)

    try:
        wynik = await asyncio.to_thread(odczytaj)
    except CalendarNotConfigured:
        return _odmowa(
            status.HTTP_503_SERVICE_UNAVAILABLE, "kalendarz_niedostepny", "Kalendarz nie jest skonfigurowany."
        )
    except (CalendarError, httpx.HTTPError) as blad:
        logger.warning("Kalendarz Nexus One konta %s: %s", token.owner_id, blad)
        return _odmowa(
            status.HTTP_502_BAD_GATEWAY,
            "kalendarz_niedostepny",
            "Kalendarz nie odpowiedział. Spróbuj za chwilę.",
        )
    return JSONResponse(wynik, headers=BEZ_PAMIECI)


class NoweWydarzenie(BaseModel):
    """Wydarzenie z przeglądarki (akcja „Dodaj do kalendarza”): tytuł i początek są wymagane."""

    tytul: str = Field(min_length=1, max_length=300)
    poczatek: When
    koniec: When | None = None
    miejsce: str = Field("", max_length=500)
    opis: str = Field("", max_length=10_000)


async def _token_kalendarza(request: Request) -> TokenDostepu:
    """Token z zakresem ``nexus.calendar`` i aktywny plan — przed sprawdzeniem treści żądania."""
    token = await sprawdz_token_dostepu(request, "nexus.calendar")
    await wymagaj_uslugi(request)
    return token


def _wydarzenie_nieprawidlowe(komunikat: str) -> JSONResponse:
    return JSONResponse(
        {"detail": komunikat, "pola": ["koniec"]}, status_code=status.HTTP_422_UNPROCESSABLE_ENTITY
    )


@router.post("/kalendarz/wydarzenia", status_code=status.HTTP_201_CREATED, response_model=None)
async def kalendarz_nowe_wydarzenie(
    dane: NoweWydarzenie, request: Request, token: TokenDostepu = Depends(_token_kalendarza)
) -> JSONResponse:
    """Dodaje wydarzenie do domyślnego kalendarza konta; bez końca trwa godzinę (całodniowe — dzień)."""
    if dane.koniec is not None:
        if isinstance(dane.poczatek, datetime) != isinstance(dane.koniec, datetime):
            return _wydarzenie_nieprawidlowe(
                "Początek i koniec muszą być oba datą z godziną albo oba samą datą."
            )
        if isinstance(dane.poczatek, datetime) and isinstance(dane.koniec, datetime):
            if (dane.poczatek.tzinfo is None) != (dane.koniec.tzinfo is None):
                return _wydarzenie_nieprawidlowe(
                    "Początek i koniec muszą oba mieć strefę czasową albo oba jej nie mieć."
                )
        if dane.koniec < dane.poczatek:
            return _wydarzenie_nieprawidlowe("Koniec nie może być wcześniej niż początek.")
    wydarzenie = EventData(
        summary=dane.tytul,
        start=dane.poczatek,
        end=dane.koniec,
        all_day=not isinstance(dane.poczatek, datetime),
        location=dane.miejsce,
        description=dane.opis,
    )
    settings = request.app.state.settings
    transport = getattr(request.app.state, "calendar_transport", None)

    def zapisz() -> dict[str, Any]:
        with CalendarClient(settings, transport=transport, owner=token.owner_id) as klient:
            klient.zapewnij_kalendarz()
            return klient.create(None, wydarzenie)

    try:
        zapisane = await asyncio.to_thread(zapisz)
    except CalendarNotConfigured:
        return _odmowa(
            status.HTTP_503_SERVICE_UNAVAILABLE, "kalendarz_niedostepny", "Kalendarz nie jest skonfigurowany."
        )
    except (CalendarError, httpx.HTTPError) as blad:
        logger.warning("Dodanie wydarzenia Nexus One konta %s: %s", token.owner_id, blad)
        return _odmowa(
            status.HTTP_502_BAD_GATEWAY,
            "kalendarz_niedostepny",
            "Kalendarz nie odpowiedział. Spróbuj za chwilę.",
        )
    return JSONResponse(
        {
            "id": zapisane["id"],
            "tytul": zapisane["summary"],
            "poczatek": zapisane["start"],
            "koniec": zapisane["end"],
            "miejsce": zapisane["location"] or None,
        },
        status_code=status.HTTP_201_CREATED,
        headers=BEZ_PAMIECI,
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
