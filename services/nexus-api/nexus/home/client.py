# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/client.py
# Responsibility:   Implements client.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wywołania API Nexus Home z serwera Nexusa: wymiana i odświeżanie tokenów, dostęp, rozliczenie, kredyty.

Punkty z kluczem aplikacji (``Authorization: Bearer nxa_…``) opisuje umowa kont. Klucz leży w pliku
``DANACO_NEXUS_1_HOME_KEY_FILE`` (0600) i nie trafia do dzienników. Każde wywołanie ma własne połączenie:
API i proces roboczy działają w różnych pętlach zdarzeń, a wywołań jest kilka na zadanie.
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

import httpx

from nexus.config import Settings

logger = logging.getLogger(__name__)

CZAS_OCZEKIWANIA_S = 10.0
#: Transport podmieniany w testach (``httpx.MockTransport`` albo ASGI Home); ``None`` — sieć.
TRANSPORT: httpx.AsyncBaseTransport | None = None


class BladHome(Exception):
    """Home odpowiedział błędem, którego wywołujący nie obsługuje osobno."""

    def __init__(self, opis: str, status: int = 0) -> None:
        super().__init__(opis)
        self.status = status


class HomeNiedostepny(BladHome):
    """Brak połączenia z Home, przekroczony czas albo błąd 5xx."""


class TokenOdrzucony(BladHome):
    """Home odrzucił kod albo refresh token (``invalid_grant``): logowanie się skończyło."""


class KontoNiedostepne(BladHome):
    """Konto nieznane (404) albo zablokowane (409) — nie można go rozliczać."""


def klucz_aplikacji(settings: Settings) -> str:
    """Klucz aplikacji z pliku; pusty, gdy pliku nie ma (Nexus bez Home nie rozliczy pracy)."""
    try:
        return settings.home_klucz_file.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def _naglowki(settings: Settings, z_kluczem: bool) -> dict[str, str]:
    if not z_kluczem:
        return {}
    klucz = klucz_aplikacji(settings)
    if not klucz:
        raise HomeNiedostepny("Brak klucza aplikacji Nexus Home (DANACO_NEXUS_1_HOME_KEY_FILE).")
    return {"Authorization": f"Bearer {klucz}"}


async def _zadanie(
    settings: Settings,
    metoda: str,
    sciezka: str,
    *,
    z_kluczem: bool = True,
    naglowki: dict[str, str] | None = None,
    **opcje: Any,
) -> httpx.Response:
    adres = settings.home_adres_wewnetrzny
    if not adres:
        raise HomeNiedostepny("Adres Nexus Home nie jest ustawiony (DANACO_NEXUS_1_HOME_URL).")
    wszystkie = {**_naglowki(settings, z_kluczem), **(naglowki or {})}
    try:
        async with httpx.AsyncClient(
            base_url=adres, timeout=CZAS_OCZEKIWANIA_S, transport=TRANSPORT, follow_redirects=False
        ) as klient:
            odpowiedz = await klient.request(metoda, sciezka, headers=wszystkie, **opcje)
    except httpx.HTTPError as blad:
        raise HomeNiedostepny(f"Nexus Home nie odpowiada ({blad.__class__.__name__}).") from blad
    if odpowiedz.status_code >= 500:
        raise HomeNiedostepny(f"Nexus Home: błąd {odpowiedz.status_code}.", odpowiedz.status_code)
    return odpowiedz


def _json(odpowiedz: httpx.Response, oczekiwany: int = 200) -> dict[str, Any]:
    if odpowiedz.status_code != oczekiwany:
        raise BladHome(f"Nexus Home: nieoczekiwana odpowiedź {odpowiedz.status_code}.", odpowiedz.status_code)
    return odpowiedz.json()


def _konto(odpowiedz: httpx.Response) -> dict[str, Any]:
    if odpowiedz.status_code in (404, 409):
        raise KontoNiedostepne(str(odpowiedz.json().get("detail", "")), odpowiedz.status_code)
    return _json(odpowiedz)


async def _token(settings: Settings, dane: dict[str, str]) -> dict[str, Any]:
    odpowiedz = await _zadanie(
        settings, "POST", "/oauth/token", data={**dane, "client_id": settings.home_klient}
    )
    if odpowiedz.status_code in (400, 401):
        tresc = odpowiedz.json()
        if tresc.get("error") == "invalid_grant":
            raise TokenOdrzucony(str(tresc.get("error_description", "")), odpowiedz.status_code)
        raise BladHome(f"Nexus Home odrzucił wymianę tokenu: {tresc.get('error')}.", odpowiedz.status_code)
    return _json(odpowiedz)


async def wymien_kod(settings: Settings, kod: str, weryfikator: str, powrot: str) -> dict[str, Any]:
    """Tokeny za kod autoryzacji (PKCE); klucz aplikacji zdejmuje limit prób z adresu serwera."""
    return await _token(
        settings,
        {
            "grant_type": "authorization_code",
            "code": kod,
            "code_verifier": weryfikator,
            "redirect_uri": powrot,
        },
    )


async def odswiez(settings: Settings, refresh_token: str) -> dict[str, Any]:
    """Nowa para tokenów; refresh token jest jednorazowy, a odrzucony kończy logowanie."""
    return await _token(settings, {"grant_type": "refresh_token", "refresh_token": refresh_token})


async def jwks(settings: Settings) -> dict[str, Any]:
    return _json(await _zadanie(settings, "GET", "/.well-known/jwks.json", z_kluczem=False))


async def dostep_tokenu(settings: Settings, token: str) -> dict[str, Any] | None:
    """Decyzja Home dla właściciela tokenu dostępu; ``None``, gdy token już nie żyje (401)."""
    odpowiedz = await _zadanie(
        settings,
        "GET",
        "/api/access/me",
        z_kluczem=False,
        naglowki={"Authorization": f"Bearer {token}"},
        params={"aplikacja": "nexus"},
    )
    if odpowiedz.status_code == 401:
        return None
    return _json(odpowiedz)


async def dostep_konta(settings: Settings, konto: uuid.UUID) -> dict[str, Any]:
    return _json(await _zadanie(settings, "GET", f"/api/access/accounts/{konto}"))


async def rozliczenie(settings: Settings, konto: uuid.UUID) -> dict[str, Any]:
    return _konto(await _zadanie(settings, "GET", f"/api/access/accounts/{konto}/settlement"))


async def przed_zleceniem(settings: Settings, konto: uuid.UUID) -> dict[str, Any]:
    return _konto(await _zadanie(settings, "POST", f"/api/access/accounts/{konto}/credits/before-order"))


async def obciaz(
    settings: Settings,
    konto: uuid.UUID,
    klucz: str,
    kredyty: int,
    opis: str,
    przebieg: uuid.UUID | None = None,
    szczegoly: dict[str, Any] | None = None,
) -> dict[str, Any]:
    tresc: dict[str, Any] = {
        "klucz": klucz,
        "kredyty": kredyty,
        "opis": opis[:200],
        "szczegoly": szczegoly or {},
    }
    if przebieg is not None:
        tresc["przebieg"] = str(przebieg)
    return _konto(
        await _zadanie(settings, "POST", f"/api/access/accounts/{konto}/credits/charges", json=tresc)
    )


async def cennik(settings: Settings) -> dict[str, Any]:
    """Publiczny cennik planów Nexus Home (strona produktu Nexusa pokazuje te same kwoty)."""
    return _json(await _zadanie(settings, "GET", "/api/account/payments/pricing", z_kluczem=False))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
