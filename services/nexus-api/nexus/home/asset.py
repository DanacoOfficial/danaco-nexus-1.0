# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/asset.py
# Responsibility:   Implements asset.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""API Nexusa jako zasób dla aplikacji Nexus One: token dostępu z Nexus Home (odbiorca ``nexus-api``).

Podpis, wystawcę, odbiorcę i ważność sprawdza JWKS Home. Wylogowanie urządzenia i blokadę konta widać
w ``/api/access/me``: decyzja Home jest pamiętana na rodzinę tokenu (``sid``) przez ``WAZNOSC_DECYZJI``,
więc cofnięte urządzenie traci dostęp najpóźniej po tym czasie, a nie dopiero po wygaśnięciu tokenu.
"""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass
from typing import Any

from fastapi import HTTPException, Request, status

from nexus.config import Settings
from nexus.db import Database
from nexus.home import accounts as konta
from nexus.home import client as klient
from nexus.home import tokens as tokeny
from nexus.nexus_one import cloud as chmura

WAZNOSC_DECYZJI_S = 60.0
ODBIORCY_NEXUSA = frozenset({tokeny.AUD_API, "nexus-one-sync"})
_decyzje: dict[uuid.UUID, tuple[float, dict[str, Any] | None]] = {}


@dataclass(frozen=True)
class TokenDostepu:
    """Zweryfikowany token: przestrzeń danych, konto Home, klient, zakresy, rodzina (urządzenie)."""

    owner_id: uuid.UUID
    sub: uuid.UUID
    klient: str
    zakresy: frozenset[str]
    rodzina_id: uuid.UUID
    nexus_active: bool
    plan: str | None


def token_z_naglowka(request: Request) -> str | None:
    """Token JWT z ``Authorization: Bearer`` (klucze urządzeń ``nxd_…`` nie są JWT)."""
    naglowek = request.headers.get("authorization", "")
    if not naglowek.lower().startswith("bearer "):
        return None
    token = naglowek[7:].strip()
    return token if token.startswith("eyJ") else None


def _odmowa(kod: int, blad: str, opis: str, zakres: str = "") -> HTTPException:
    wyzwanie = f'Bearer error="{blad}"'
    if zakres:
        wyzwanie += f', scope="{zakres}"'
    return HTTPException(kod, opis, headers={"WWW-Authenticate": wyzwanie})


async def _decyzja(
    settings: Settings, database: Database, rodzina: uuid.UUID, token: str
) -> dict[str, Any] | None:
    zapis = _decyzje.get(rodzina)
    if zapis is not None and time.monotonic() - zapis[0] < WAZNOSC_DECYZJI_S:
        return zapis[1]
    try:
        decyzja = await klient.dostep_tokenu(settings, token)
    except klient.BladHome as blad:
        raise _odmowa(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "temporarily_unavailable",
            "Logowanie jest chwilowo niedostępne.",
        ) from blad
    _decyzje[rodzina] = (time.monotonic(), decyzja)
    if decyzja is not None:
        await konta.zapisz(database, uuid.UUID(str(decyzja["sub"])), decyzja)
        await chmura.widziana_rodzina(database, rodzina)
    else:
        await chmura.oznacz_rodzine(database, rodzina)
    return decyzja


async def sprawdz_token_dostepu(
    request: Request, zakres: str | None, odbiorca: str | None = tokeny.AUD_API
) -> TokenDostepu:
    """Token z żądania; ``odbiorca=None`` przyjmuje każdego odbiorcę Nexusa (na przykład serwer Sync)."""
    settings: Settings = request.app.state.settings
    token = token_z_naglowka(request)
    if token is None or not settings.home_wystawca_tokenow:
        raise _odmowa(status.HTTP_401_UNAUTHORIZED, "invalid_token", "Wymagany token dostępu.")
    try:
        dane = await tokeny.zweryfikuj(settings, token, tokeny.TYP_DOSTEPU, odbiorca or tokeny.AUD_API)
    except tokeny.BladTokenu:
        if odbiorca is not None:
            raise _odmowa(
                status.HTTP_401_UNAUTHORIZED, "invalid_token", "Token nieprawidłowy lub wygasły."
            ) from None
        dane = await _dowolny_odbiorca(settings, token)
    try:
        rodzina, sub = uuid.UUID(str(dane["sid"])), uuid.UUID(str(dane["sub"]))
    except (KeyError, ValueError):
        raise _odmowa(
            status.HTTP_401_UNAUTHORIZED, "invalid_token", "Token nieprawidłowy lub wygasły."
        ) from None
    zakresy = frozenset(str(dane.get("scope", "")).split())
    if zakres is not None and zakres not in zakresy:
        raise _odmowa(status.HTTP_403_FORBIDDEN, "insufficient_scope", "Brak wymaganego zakresu.", zakres)
    decyzja = await _decyzja(settings, request.app.state.database, rodzina, token)
    if decyzja is None or not decyzja.get("dostep"):
        raise _odmowa(
            status.HTTP_401_UNAUTHORIZED,
            "invalid_token",
            "Urządzenie zostało wylogowane albo konto jest nieaktywne.",
        )
    wynik = TokenDostepu(
        owner_id=konta.przestrzen(settings, sub),
        sub=sub,
        klient=str(dane.get("client_id", "")),
        zakresy=zakresy,
        rodzina_id=rodzina,
        nexus_active=bool(decyzja.get("nexus_active")),
        plan=decyzja.get("plan"),
    )
    request.state.token_oidc = wynik
    return wynik


async def _dowolny_odbiorca(settings: Settings, token: str) -> dict[str, Any]:
    for odbiorca in sorted(ODBIORCY_NEXUSA - {tokeny.AUD_API}):
        try:
            return await tokeny.zweryfikuj(settings, token, tokeny.TYP_DOSTEPU, odbiorca)
        except tokeny.BladTokenu:
            continue
    raise _odmowa(status.HTTP_401_UNAUTHORIZED, "invalid_token", "Token nieprawidłowy lub wygasły.")


def zapomnij_decyzje(*, rodzina: uuid.UUID | None = None, sub: uuid.UUID | None = None) -> None:
    """Zapomina pamiętaną decyzję Home (wylogowanie zaplecza): rodziny tokenu albo wszystkich rodzin konta."""
    if rodzina is not None:
        _decyzje.pop(rodzina, None)
        return
    if sub is not None:
        for klucz, (_czas, decyzja) in list(_decyzje.items()):
            if decyzja is not None and str(decyzja.get("sub")) == str(sub):
                _decyzje.pop(klucz, None)


def wyczysc_pamiec() -> None:
    _decyzje.clear()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
