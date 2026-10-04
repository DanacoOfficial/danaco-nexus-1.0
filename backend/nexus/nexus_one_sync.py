"""Usuwanie danych synchronizacji konta w serwerze Sync Nexus One.

Po usunięciu konta Nexus woła ``POST <adres Sync>/wewnetrzne/konta/<sub>/usun`` z sekretem
współdzielonym w nagłówku ``X-Nexus-One-Sekret``. Błąd serwera Sync nie blokuje usunięcia konta:
trafia do dziennika, a konto do kolejki ponawianej przez cogodzinne sprzątanie procesu roboczego.

Usunięcie potwierdza wyłącznie odpowiedź 200, 202 albo 204: serwer Sync jest idempotentny i dla konta
bez danych też odpowiada 204. Odpowiedź 404 znaczy, że pod adresem nie ma punktu usuwania (na porcie
działa inna usługa), więc wpis zostaje w kolejce. Wpis nie wypada z kolejki po żadnej liczbie prób.
"""

from __future__ import annotations

import logging
import uuid
from datetime import timedelta

import httpx
from sqlalchemy import select

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.models.nexus_one import UsuniecieSync

logger = logging.getLogger(__name__)

NAGLOWEK_SEKRETU = "X-Nexus-One-Sekret"
#: Po tylu nieudanych próbach dziennik dostaje błąd, a kontrola „usuwanie danych Sync” alarmuje;
#: wpis zostaje w kolejce i jest ponawiany raz na dobę.
MAKS_PROB = 40
CZAS_ZADANIA_S = 10.0
#: Odpowiedzi serwera Sync, które potwierdzają skasowanie danych konta.
POTWIERDZENIA = frozenset({200, 202, 204})


def sekret(settings: Settings) -> str:
    """Sekret współdzielony z serwerem Sync; pusty, gdy etap nie ma skonfigurowanej integracji."""
    try:
        return settings.sync_nexus_one_sekret_file.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


async def usun_konto(
    settings: Settings, owner: uuid.UUID, transport: httpx.AsyncBaseTransport | None = None
) -> None:
    """Prosi serwer Sync o skasowanie danych konta; wyjątek oznacza, że trzeba ponowić."""
    adres = f"{settings.sync_nexus_one_url.rstrip('/')}/wewnetrzne/konta/{owner}/usun"
    async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport) as http:
        odpowiedz = await http.post(adres, headers={NAGLOWEK_SEKRETU: sekret(settings)})
    if odpowiedz.status_code == 404:
        raise RuntimeError("pod adresem serwera Sync nie ma punktu usuwania konta (404)")
    if odpowiedz.status_code not in POTWIERDZENIA:
        raise RuntimeError(f"serwer Sync odpowiedział {odpowiedz.status_code}")


def _blad(blad: Exception) -> str:
    return (str(blad) or type(blad).__name__)[:300]


async def zglos_usuniecie(
    settings: Settings,
    database: Database,
    owner: uuid.UUID,
    transport: httpx.AsyncBaseTransport | None = None,
) -> bool:
    """Usuwa dane konta w serwerze Sync; przy błędzie zapisuje konto w kolejce ponowień.

    Bez sekretu integracja jest wyłączona (etap bez Nexus One) i nic się nie dzieje.
    """
    if not sekret(settings) or not settings.sync_nexus_one_url:
        return False
    try:
        await usun_konto(settings, owner, transport)
    except (httpx.HTTPError, RuntimeError) as blad:
        logger.warning("Serwer Sync nie skasował danych konta %s, ponowię: %s", owner, _blad(blad))
        async with database.session() as session:
            wpis = await session.get(UsuniecieSync, owner)
            if wpis is None:
                session.add(
                    UsuniecieSync(
                        owner_id=owner,
                        ostatni_blad=_blad(blad),
                        nastepna_at=utcnow() + timedelta(hours=1),
                    )
                )
        return False
    return True


async def ponow_oczekujace(
    settings: Settings, database: Database, transport: httpx.AsyncBaseTransport | None = None
) -> dict[str, int]:
    """Ponawia usunięcia, których termin minął; zwraca liczby wykonanych i nadal oczekujących."""
    wykonane = 0
    terminowe: list[UsuniecieSync] = []
    if sekret(settings):
        async with database.session() as session:
            terminowe = list(
                (
                    await session.scalars(select(UsuniecieSync).where(UsuniecieSync.nastepna_at <= utcnow()))
                ).all()
            )
    for wpis in terminowe:
        try:
            await usun_konto(settings, wpis.owner_id, transport)
        except (httpx.HTTPError, RuntimeError) as blad:
            logger.warning(
                "Ponowne usunięcie danych Sync konta %s nie powiodło się: %s", wpis.owner_id, _blad(blad)
            )
            await _odloz(database, wpis.owner_id, _blad(blad))
            continue
        async with database.session() as session:
            rekord = await session.get(UsuniecieSync, wpis.owner_id)
            if rekord is not None:
                await session.delete(rekord)
        wykonane += 1
    async with database.session() as session:
        pozostale = len((await session.scalars(select(UsuniecieSync.owner_id))).all())
    return {"wykonane": wykonane, "oczekujace": pozostale}


async def _odloz(database: Database, owner: uuid.UUID, blad: str) -> None:
    async with database.session() as session:
        wpis = await session.get(UsuniecieSync, owner)
        if wpis is None:
            return
        wpis.proby += 1
        wpis.ostatni_blad = blad
        if wpis.proby == MAKS_PROB:
            logger.error(
                "Dane Sync konta %s nie zostały skasowane po %d próbach; ponawiam raz na dobę",
                owner,
                wpis.proby,
            )
        wpis.nastepna_at = utcnow() + timedelta(hours=min(2**wpis.proby, 24))
