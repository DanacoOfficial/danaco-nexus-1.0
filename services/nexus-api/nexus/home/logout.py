# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/logout.py
# Responsibility:   Implements logout.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Odbiorca wylogowania jednokrotnego z Nexus Home (back-channel logout), według umowy kont.

Home wywołuje adres aplikacji (``POST /api/auth/home/wylogowanie-zaplecza``, pole formularza
``logout_token``), gdy
sesja konta kończy się poza Nexusem: zmiana hasła z wylogowaniem wszędzie, blokada, usunięcie konta, cofnięcie
urządzenia. Nexus sprawdza podpis i treść tokenu (``tokeny.zweryfikuj_wylogowanie``), przyjmuje każde ``jti``
tylko raz
i kończy:

* przy ``sid`` — tę sesję: sesje przeglądarki, których ``id_token`` niesie ten ``sid`` (``sessions``),
pamiętaną decyzję Home
  o rodzinie tokenów aplikacji Nexus One i hasła aplikacji chmury jej urządzenia;
* przy samym ``sub`` — wszystkie sesje przeglądarki konta, wszystkie pamiętane decyzje konta i hasła chmury
jego urządzeń.

Dopóki Home nie wysyła zdarzeń, odbiorca ich nie dostaje; unieważnienie dociera wtedy tak jak dotąd, po
okresowym sprawdzeniu sesji (5 minut) i po wygaśnięciu pamiętanej decyzji (60 sekund).
"""

from __future__ import annotations

import logging
import time
import uuid
from dataclasses import dataclass
from typing import Any

import jwt
from sqlalchemy import select

from nexus.config import Settings
from nexus.db import Database, UserSession
from nexus.home import accounts as konta
from nexus.home import asset as zasob
from nexus.home import tokens as tokeny
from nexus.nexus_one import cloud as chmura

logger = logging.getLogger(__name__)

#: Jak długo pamiętamy ``jti`` przyjętego tokenu (token wylogowania jest krótkotrwały; doba z zapasem).
WAZNOSC_JTI_S = 86_400
PREFIKS_JTI = "nexus:wylogowanie:jti:"
_jti_w_pamieci: dict[str, float] = {}


class OdrzuconeWylogowanie(Exception):
    """Token wylogowania nieprawidłowy albo już przyjęty — Home dostaje 400 i nie ponawia."""


@dataclass(frozen=True)
class WynikWylogowania:
    sesje: int
    sid: uuid.UUID | None
    sub: uuid.UUID | None


async def _jti_nowe(settings: Settings, jti: str) -> bool:
    """Zapisuje ``jti``; ``False``, gdy token o tym ``jti`` był już przyjęty (Valkey, a bez niego pamięć
    procesu)."""
    teraz = time.monotonic()
    for stary in [klucz for klucz, do in _jti_w_pamieci.items() if do <= teraz]:
        del _jti_w_pamieci[stary]
    if settings.redis_url:
        try:
            import redis.asyncio as redis

            klient = redis.from_url(settings.redis_url, socket_timeout=1, socket_connect_timeout=1)
            try:
                return bool(await klient.set(f"{PREFIKS_JTI}{jti}", "1", nx=True, ex=WAZNOSC_JTI_S))
            finally:
                await klient.aclose()
        except Exception as blad:  # noqa: BLE001 - niedostępny Valkey: jednorazowość tylko w tym procesie
            logger.warning("Wylogowanie zaplecza: Valkey niedostępny (%s) — jti w pamięci procesu.", blad)
    if jti in _jti_w_pamieci:
        return False
    _jti_w_pamieci[jti] = teraz + WAZNOSC_JTI_S
    return True


def _sid_sesji(sesja: UserSession) -> str | None:
    """``sid`` z zapisanego ``id_token`` sesji (podpis sprawdzono przy logowaniu)."""
    if not sesja.home_id_token:
        return None
    try:
        roszczenia: dict[str, Any] = jwt.decode(sesja.home_id_token, options={"verify_signature": False})
    except jwt.PyJWTError:
        return None
    sid = roszczenia.get("sid")
    return str(sid) if sid else None


def _uuid(wartosc: Any, nazwa: str) -> uuid.UUID | None:
    if not wartosc:
        return None
    try:
        return uuid.UUID(str(wartosc))
    except ValueError as blad:
        raise OdrzuconeWylogowanie(f"Nieprawidłowy {nazwa}.") from blad


async def przyjmij(settings: Settings, database: Database, logout_token: str) -> WynikWylogowania:
    """Sprawdza token i kończy sesje, których dotyczy; przy odrzuceniu zgłasza ``OdrzuconeWylogowanie``."""
    try:
        dane = await tokeny.zweryfikuj_wylogowanie(settings, logout_token)
    except tokeny.BladTokenu as blad:
        raise OdrzuconeWylogowanie(str(blad)) from blad
    sub, sid = _uuid(dane.get("sub"), "sub"), _uuid(dane.get("sid"), "sid")
    if not await _jti_nowe(settings, str(dane["jti"])):
        raise OdrzuconeWylogowanie("Token wylogowania został już przyjęty.")
    zakonczone = 0
    if sid is not None:
        # Sesje przeglądarki tej rodziny; konto wynika z sesji, więc sprawdzamy sesje wszystkich kont po
        # ``sid``.
        zapytanie = select(UserSession)
        if sub is not None:
            zapytanie = zapytanie.where(UserSession.owner_id == konta.przestrzen(settings, sub))
        async with database.session() as session:
            for sesja in (await session.scalars(zapytanie)).all():
                if _sid_sesji(sesja) == str(sid):
                    await session.delete(sesja)
                    zakonczone += 1
        zasob.zapomnij_decyzje(rodzina=sid)
        await chmura.oznacz_rodzine(database, sid)
    elif sub is not None:
        owner = konta.przestrzen(settings, sub)
        async with database.session() as session:
            sesje = await session.scalars(select(UserSession).where(UserSession.owner_id == owner))
            for sesja in sesje.all():
                await session.delete(sesja)
                zakonczone += 1
            await chmura.oznacz_konto(session, owner)
        zasob.zapomnij_decyzje(sub=sub)
    powod = dane.get("nexus_reason", "?")
    logger.info("Wylogowanie zaplecza: zakończono %d sesji (powód: %s).", zakonczone, powod)
    return WynikWylogowania(zakonczone, sid, sub)


def wyczysc_pamiec() -> None:
    _jti_w_pamieci.clear()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
