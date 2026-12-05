# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/settlement.py
# Responsibility:   Implements settlement.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Plan, limity i kredyty konta z Nexus Home (``/api/access/accounts/{id}/settlement`` i ``…/kredyty/…``).

Odpowiedź rozliczenia jest pamiętana ``WAZNOSC_S`` sekund na proces: strażnik przebiegu pyta o saldo co
kilkadziesiąt sekund, a każde wysyłanie pliku o limit przestrzeni. Obciążenie najpierw trafia do tabeli
``obciazenia_home`` (klucz idempotencji), potem do Home; gdy Home nie odpowiada, proces roboczy ponawia je
(``ponow_obciazenia``), więc wykonana praca nie znika z rozliczenia.
"""

from __future__ import annotations

import logging
import time
import uuid
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

from sqlalchemy import select

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.home import accounts as konta
from nexus.home import client as klient
from nexus.models.accounts_home import KontoHome, ObciazenieHome

logger = logging.getLogger(__name__)

WAZNOSC_S = 30.0
#: Saldo przestrzeni administratora bez konta Home (``DANACO_NEXUS_1_ADMIN_SUB`` pusty): praca bez limitu.
BEZ_LIMITU = 10**12
PONOWIENIA_CO = (timedelta(minutes=1), timedelta(minutes=10), timedelta(hours=1))
PACZKA = 100


@dataclass(frozen=True)
class Rozliczenie:
    sub: uuid.UUID
    plan: str
    nazwa_planu: str
    status: str
    probny: bool
    uslugi: tuple[str, ...]
    krotnosc_agenta: int
    limity: dict[str, int]
    grupa_id: uuid.UUID | None
    konto_rozliczeniowe: uuid.UUID
    saldo: int
    przydzielone: int
    zuzyte: int


_pamiec: dict[uuid.UUID, tuple[float, Rozliczenie]] = {}


def _z_odpowiedzi(dane: dict[str, Any]) -> Rozliczenie:
    grupa = dane.get("grupa") or {}
    kredyty = dane.get("kredyty") or {}
    return Rozliczenie(
        sub=uuid.UUID(str(dane["sub"])),
        plan=str(dane.get("plan", "")),
        nazwa_planu=str(dane.get("nazwa_planu", "")),
        status=str(dane.get("status", "")),
        probny=bool(dane.get("probny")),
        uslugi=tuple(str(nazwa) for nazwa in dane.get("uslugi") or ()),
        krotnosc_agenta=int(dane.get("krotnosc_agenta") or 0),
        limity={nazwa: int(wartosc) for nazwa, wartosc in (dane.get("limity") or {}).items()},
        grupa_id=uuid.UUID(str(grupa["id"])) if grupa.get("id") else None,
        konto_rozliczeniowe=uuid.UUID(str(dane["konto_rozliczeniowe"])),
        saldo=int(kredyty.get("saldo", 0)),
        przydzielone=int(kredyty.get("przydzielone", 0)),
        zuzyte=int(kredyty.get("zuzyte", 0)),
    )


async def pobierz(settings: Settings, owner: uuid.UUID, *, swieze: bool = False) -> Rozliczenie | None:
    """Rozliczenie konta przestrzeni ``owner``; ``None`` dla administratora bez konta Home (bez limitu).

    Gdy Home nie odpowiada, obowiązuje ostatnia znana odpowiedź; bez niej wyjątek ``BladHome``.
    """
    sub = konta.konto_home(settings, owner)
    if sub is None:
        return None
    zapis = _pamiec.get(sub)
    if zapis is not None and not swieze and time.monotonic() - zapis[0] < WAZNOSC_S:
        return zapis[1]
    try:
        wynik = _z_odpowiedzi(await klient.rozliczenie(settings, sub))
    except klient.HomeNiedostepny:
        if zapis is not None:
            logger.warning("Rozliczenie konta %s: Nexus Home nie odpowiada — ostatnia odpowiedź.", sub)
            return zapis[1]
        raise
    _pamiec[sub] = (time.monotonic(), wynik)
    return wynik


def _zapamietaj_saldo(sub: uuid.UUID, kredyty: dict[str, Any]) -> None:
    zapis = _pamiec.get(sub)
    if zapis is None:
        return
    poprzednie = zapis[1]
    nowe = Rozliczenie(
        **{
            **poprzednie.__dict__,
            "saldo": int(kredyty.get("saldo", poprzednie.saldo)),
            "przydzielone": int(kredyty.get("przydzielone", poprzednie.przydzielone)),
            "zuzyte": int(kredyty.get("zuzyte", poprzednie.zuzyte)),
        }
    )
    _pamiec[sub] = (zapis[0], nowe)


async def konto_rozliczeniowe(settings: Settings, owner: uuid.UUID) -> uuid.UUID:
    """Konto, z którego schodzi praca przestrzeni ``owner`` (członek grupy — założyciel); klucz sumy zadań."""
    stan = await pobierz(settings, owner)
    return stan.konto_rozliczeniowe if stan is not None else owner


async def przed_zleceniem(settings: Settings, owner: uuid.UUID) -> tuple[bool, int, int]:
    """Czy saldo wystarcza na zlecenie, saldo i suma przydziałów (Home nie daje przydziału startowego)."""
    sub = konta.konto_home(settings, owner)
    if sub is None:
        return True, BEZ_LIMITU, 0
    dane = await klient.przed_zleceniem(settings, sub)
    stan = dane.get("kredyty") or {}
    _zapamietaj_saldo(sub, stan)
    return bool(dane.get("wystarczy")), int(stan.get("saldo", 0)), int(stan.get("przydzielone", 0))


async def obciaz(
    settings: Settings,
    database: Database,
    owner: uuid.UUID,
    klucz: str,
    ile: int,
    opis: str,
    run_id: uuid.UUID | None = None,
    narzedzia_do: int | None = None,
    szczegoly: dict[str, Any] | None = None,
) -> int | None:
    """Zgłasza obciążenie; zwraca saldo po nim albo ``None``, gdy czeka na ponowienie (Home nie odpowiada)."""
    sub = konta.konto_home(settings, owner)
    if sub is None or ile <= 0:
        return None
    async with database.session() as session:
        if await session.get(ObciazenieHome, klucz) is None:
            session.add(
                ObciazenieHome(
                    klucz=klucz,
                    owner_id=owner,
                    kredyty=ile,
                    opis=opis[:200],
                    run_id=run_id,
                    narzedzia_do=narzedzia_do,
                    szczegoly=szczegoly or {},
                )
            )
    return await _zglos(settings, database, klucz)


async def _zglos(settings: Settings, database: Database, klucz: str) -> int | None:
    async with database.session() as session:
        wpis = await session.get(ObciazenieHome, klucz)
    if wpis is None or wpis.zaksiegowane_at is not None:
        return None
    sub = konta.konto_home(settings, wpis.owner_id)
    blad = ""
    try:
        if sub is None:
            raise klient.KontoNiedostepne("Przestrzeń bez konta Home.", 404)
        dane = await klient.obciaz(
            settings, sub, wpis.klucz, wpis.kredyty, wpis.opis, wpis.run_id, wpis.szczegoly
        )
    except klient.KontoNiedostepne as odmowa:
        # Konto usunięte w Home — nie ma kogo obciążyć; wpis zostaje jako ślad, bez ponowień.
        dane, blad = None, f"konto niedostępne: {odmowa}"
    except klient.BladHome as awaria:
        await _odloz(database, klucz, str(awaria))
        logger.warning("Obciążenie %s czeka na Nexus Home: %s", klucz, awaria)
        return None
    async with database.session() as session:
        biezacy = await session.get(ObciazenieHome, klucz)
        if biezacy is not None:
            biezacy.zaksiegowane_at = utcnow()
            biezacy.ostatni_blad = blad[:300]
    if dane is None or sub is None:
        return None
    _zapamietaj_saldo(sub, dane.get("kredyty") or {})
    return int((dane.get("kredyty") or {}).get("saldo", 0))


async def _odloz(database: Database, klucz: str, opis: str) -> None:
    async with database.session() as session:
        wpis = await session.get(ObciazenieHome, klucz)
        if wpis is None:
            return
        odstep = PONOWIENIA_CO[min(wpis.proby, len(PONOWIENIA_CO) - 1)]
        wpis.proby += 1
        wpis.nastepna_at = utcnow() + odstep
        wpis.ostatni_blad = opis[:300]


async def ponow_obciazenia(settings: Settings, database: Database) -> int:
    """Ponawia obciążenia, których Home jeszcze nie przyjął; zwraca liczbę zaksięgowanych."""
    async with database.session() as session:
        klucze = list(
            (
                await session.scalars(
                    select(ObciazenieHome.klucz)
                    .where(ObciazenieHome.zaksiegowane_at.is_(None), ObciazenieHome.nastepna_at <= utcnow())
                    .order_by(ObciazenieHome.nastepna_at)
                    .limit(PACZKA)
                )
            ).all()
        )
    zaksiegowane = 0
    for klucz in klucze:
        if await _zglos(settings, database, klucz) is not None:
            zaksiegowane += 1
    return zaksiegowane


async def rozliczone_narzedzia(database: Database, run_id: uuid.UUID) -> int:
    """Najwyższy identyfikator wywołania narzędzia objętego obciążeniem przebiegu (0, gdy żadnego)."""
    async with database.session() as session:
        wartosci = (
            await session.scalars(select(ObciazenieHome.narzedzia_do).where(ObciazenieHome.run_id == run_id))
        ).all()
    return max((int(wartosc or 0) for wartosc in wartosci), default=0)


async def konta_wspolnego_limitu(settings: Settings, database: Database, owner: uuid.UUID) -> list[uuid.UUID]:
    """Przestrzenie, których zadania naraz liczą się razem: grupa konta (pamięć kont Home) albo ono samo."""
    stan = await pobierz(settings, owner)
    if stan is None or stan.grupa_id is None:
        return [owner]
    async with database.session() as session:
        czlonkowie = (
            await session.scalars(select(KontoHome.sub).where(KontoHome.grupa_id == stan.grupa_id))
        ).all()
    przestrzenie = {konta.przestrzen(settings, sub) for sub in czlonkowie} | {owner}
    return sorted(przestrzenie, key=str)


def wyczysc_pamiec() -> None:
    _pamiec.clear()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
