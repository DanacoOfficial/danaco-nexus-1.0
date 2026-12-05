# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/sync_deletion.py
# Responsibility:   Implements sync_deletion.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usuwanie danych synchronizacji usuniętych kont w serwerze Sync Nexus One.

Umowa: ``repozytorium/umowy/sync/openapi.yaml``. Usunięcie konta (``konta.usun_konto``) zapisuje wpis
w kolejce ``sync_usuniecia_kont`` w tej samej transakcji. Proces roboczy usługi (``petla``, start
w ``api.app``) co ``DANACO_NEXUS_1_HOME_SYNC_INTERVAL_S`` wysyła terminowe wpisy:
``POST <DANACO_NEXUS_1_HOME_SYNC_URL>/wewnetrzne/konta/<sub>/usun`` z sekretem z pliku
``DANACO_NEXUS_1_HOME_SYNC_SECRET_FILE`` w nagłówku ``X-Nexus-One-Sekret``.

Usunięcie potwierdza wyłącznie 200, 202 albo 204 — serwer Sync jest idempotentny i dla konta bez danych
też odpowiada 204, więc ponowne wysłanie niczego nie psuje. Każda inna odpowiedź (404: na porcie działa
inna usługa; 403: sekret niezgodny, np. po rotacji) i błąd połączenia to „ponów”: przerwa rośnie
2, 4, 8… minut do doby. Wpis nie wypada z kolejki po żadnej liczbie prób (obietnica usunięcia danych);
po ``MAKS_PROB`` próbach dziennik dostaje błąd. Kilka procesów uvicorn przejmuje wpis warunkową zmianą
terminu, więc ten sam wpis nie jest wysyłany równolegle. Wykonane wpisy znikają po ``ZACHOWAJ_WYKONANE``.
Kontrolę zaległości daje ``nexus-home-cli usuwanie-sync kontrola``.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, timedelta

import httpx
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.sync import UsuniecieSync

logger = logging.getLogger(__name__)

NAGLOWEK_SEKRETU = "X-Nexus-One-Sekret"
#: Odpowiedzi serwera Sync, które potwierdzają skasowanie danych konta.
POTWIERDZENIA = frozenset({200, 202, 204})
CZAS_ZADANIA_S = 10.0
#: Po tylu nieudanych próbach dziennik dostaje błąd, a kontrola zgłasza wpis; ponawianie trwa dalej.
MAKS_PROB = 20
NAJDLUZSZA_PRZERWA = timedelta(hours=24)
#: Wpis przejęty przez proces nie wraca do innych procesów przez ten czas (dłuższy niż ``CZAS_ZADANIA_S``).
ZAJECIE = timedelta(minutes=5)
#: Wpis oczekujący dłużej (godziny) jest zaległy: kontrola kończy się kodem 1.
ALARM_PO_H = 48
ALARM_PO = timedelta(hours=ALARM_PO_H)
ZACHOWAJ_WYKONANE = timedelta(days=30)
PACZKA = 100


class BladSync(RuntimeError):
    """Serwer Sync nie potwierdził usunięcia danych konta."""


def sekret(settings: Settings) -> str:
    """Sekret współdzielony z serwerem Sync; pusty, gdy pliku nie ma albo nie da się go czytać."""
    try:
        return settings.sync_sekret_plik.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def wlaczone(settings: Settings) -> bool:
    """Czy etap ma adres serwera Sync i sekret — bez nich usunięcia czekają w kolejce."""
    return bool(settings.sync_url) and bool(sekret(settings))


def przerwa(proby: int) -> timedelta:
    """Przerwa przed kolejną próbą po ``proby`` nieudanych: 2, 4, 8… minut, najwyżej doba.

    Od 11 prób (2048 minut) zawsze doba — bez liczenia potęgi, która przy wielu próbach przekroczyłaby
    zakres ``timedelta``.
    """
    return NAJDLUZSZA_PRZERWA if proby >= 11 else timedelta(minutes=2**proby)


async def zglos(session: AsyncSession, owner: uuid.UUID) -> None:
    """Zapisuje usunięcie danych Sync konta w kolejce (w transakcji usunięcia konta).

    Powtórne zgłoszenie tego samego konta przywraca wpis do kolejki z natychmiastowym terminem.
    """
    teraz = utcnow()
    wpis = await session.get(UsuniecieSync, owner)
    if wpis is None:
        session.add(UsuniecieSync(owner_id=owner, utworzone_at=teraz, nastepna_at=teraz))
        return
    wpis.wykonane_at = None
    wpis.nastepna_at = teraz


async def wyslij(
    settings: Settings,
    owner: uuid.UUID,
    wartosc_sekretu: str,
    transport: httpx.AsyncBaseTransport | None = None,
) -> int:
    """Prosi serwer Sync o skasowanie danych konta; zwraca status potwierdzenia albo rzuca ``BladSync``."""
    adres = f"{settings.sync_url}/wewnetrzne/konta/{owner}/usun"
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport) as http:
            odpowiedz = await http.post(adres, headers={NAGLOWEK_SEKRETU: wartosc_sekretu})
    except httpx.HTTPError as blad:
        raise BladSync(f"brak połączenia z serwerem Sync ({type(blad).__name__})") from blad
    if odpowiedz.status_code in POTWIERDZENIA:
        return odpowiedz.status_code
    if odpowiedz.status_code == 404:
        raise BladSync("pod adresem serwera Sync nie ma punktu usuwania konta (404)")
    if odpowiedz.status_code == 403:
        raise BladSync("serwer Sync odrzucił sekret (403)")
    raise BladSync(f"serwer Sync odpowiedział {odpowiedz.status_code}")


async def _przejmij(database: Database, owner: uuid.UUID, teraz: datetime, wszystkie: bool) -> bool:
    """Przesuwa termin wpisu o ``ZAJECIE``, jeśli żaden inny proces go nie przejął."""
    warunki = [UsuniecieSync.owner_id == owner, UsuniecieSync.wykonane_at.is_(None)]
    if not wszystkie:
        warunki.append(UsuniecieSync.nastepna_at <= teraz)
    async with database.session() as session:
        wynik = await session.execute(
            update(UsuniecieSync).where(*warunki).values(nastepna_at=teraz + ZAJECIE)
        )
    return wynik.rowcount == 1


async def _zakoncz(database: Database, owner: uuid.UUID, blad: str | None) -> None:
    async with database.session() as session:
        wpis = await session.get(UsuniecieSync, owner)
        if wpis is None:
            return
        teraz = utcnow()
        if blad is None:
            wpis.wykonane_at = teraz
            wpis.ostatni_blad = ""
            return
        wpis.proby += 1
        wpis.ostatni_blad = blad
        wpis.nastepna_at = teraz + przerwa(wpis.proby)
        if wpis.proby == MAKS_PROB:
            logger.error(
                "Dane Sync konta %s nie zostały skasowane po %d próbach; ponawiam co najwyżej raz na dobę",
                owner,
                wpis.proby,
            )


async def ponow_oczekujace(
    settings: Settings,
    database: Database,
    transport: httpx.AsyncBaseTransport | None = None,
    *,
    wszystkie: bool = False,
) -> dict[str, int]:
    """Wysyła terminowe usunięcia (``wszystkie``: także te w przerwie); zwraca liczby wysłanych i błędów."""
    wynik = {"wykonane": 0, "bledy": 0}
    wartosc_sekretu = sekret(settings)
    if not settings.sync_url or not wartosc_sekretu:
        return wynik
    teraz = utcnow()
    zapytanie = select(UsuniecieSync.owner_id).where(UsuniecieSync.wykonane_at.is_(None))
    if not wszystkie:
        zapytanie = zapytanie.where(UsuniecieSync.nastepna_at <= teraz)
    async with database.session() as session:
        kandydaci = list(
            (await session.scalars(zapytanie.order_by(UsuniecieSync.utworzone_at).limit(PACZKA))).all()
        )
    for owner in kandydaci:
        if not await _przejmij(database, owner, utcnow(), wszystkie):
            continue
        try:
            await wyslij(settings, owner, wartosc_sekretu, transport)
        except BladSync as blad:
            logger.warning("Serwer Sync nie skasował danych konta %s, ponowię: %s", owner, blad)
            await _zakoncz(database, owner, str(blad))
            wynik["bledy"] += 1
            continue
        await _zakoncz(database, owner, None)
        wynik["wykonane"] += 1
    async with database.session() as session:
        await session.execute(
            delete(UsuniecieSync).where(UsuniecieSync.wykonane_at < teraz - ZACHOWAJ_WYKONANE)
        )
    return wynik


async def stan_kolejki(database: Database, teraz: datetime | None = None) -> dict[str, int]:
    """Liczby wpisów: oczekujące, zaległe (dłużej niż ``ALARM_PO``), po ``MAKS_PROB`` próbach, wykonane."""
    teraz = teraz or utcnow()
    oczekujace = UsuniecieSync.wykonane_at.is_(None)
    async with database.session() as session:

        async def policz(*warunki: object) -> int:
            zapytanie = select(func.count()).select_from(UsuniecieSync).where(*warunki)
            return int(await session.scalar(zapytanie) or 0)

        return {
            "oczekujace": await policz(oczekujace),
            "zalegle": await policz(oczekujace, UsuniecieSync.utworzone_at < teraz - ALARM_PO),
            "po_limicie": await policz(oczekujace, UsuniecieSync.proby >= MAKS_PROB),
            "wykonane": await policz(UsuniecieSync.wykonane_at.is_not(None)),
        }


async def sprawdz_serwer(settings: Settings, transport: httpx.AsyncBaseTransport | None = None) -> str:
    """Opis odpowiedzi ``/health/live`` serwera Sync; zaczyna się od „ok”, gdy to serwer Sync."""
    adres = f"{settings.sync_url}/health/live"
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport) as http:
            odpowiedz = await http.get(adres)
    except httpx.HTTPError as blad:
        return f"{adres}: brak połączenia ({type(blad).__name__})"
    try:
        tresc = odpowiedz.json() if odpowiedz.status_code == 200 else None
    except ValueError:
        tresc = None
    if isinstance(tresc, dict) and tresc.get("status") == "ok":
        return f"ok — {adres} → HTTP 200"
    return (
        f"{adres} → HTTP {odpowiedz.status_code}: pod adresem DANACO_NEXUS_1_HOME_SYNC_URL nie "
        f"odpowiada serwer Sync"
    )


async def petla(settings: Settings, database: Database) -> None:
    """Proces roboczy usługi: co ``sync_odstep_s`` wysyła terminowe usunięcia, aż do anulowania."""
    while True:
        await asyncio.sleep(settings.sync_odstep_s)
        try:
            wynik = await ponow_oczekujace(settings, database)
        except Exception:  # noqa: BLE001 - błąd bazy nie może zatrzymać procesu roboczego usługi
            logger.exception("Błąd wysyłki usunięć danych Sync")
            continue
        if any(wynik.values()):
            logger.info("Usuwanie danych Sync: %s", wynik)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
