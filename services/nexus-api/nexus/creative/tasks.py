# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/creative/tasks.py
# Responsibility:   Implements tasks.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zadania modułów twórczych (obróbka obrazów, tłumaczenie dokumentów) zlecane z API.

Moduły wywołują te same narzędzia co agent, ale bezpośrednio – bez rozmowy i modelu. API tylko
zleca zadanie (wiersz w ``module_jobs``), podaje jego stan i przyjmuje anulowanie; narzędzie
wykonuje osobny proces ``media`` (``nexus.process_media``). Stan, postęp i wynik żyją w bazie,
więc restart API ani procesu ``media`` nie gubi zleconej pracy. Wynikowe pliki trafiają do
magazynu jak wyniki narzędzi agenta i są rozliczane tą samą tabelą kosztu narzędzi.
"""

from __future__ import annotations

import logging
import uuid
from datetime import timedelta
from pathlib import Path
from typing import Any

from fastapi import HTTPException, Request, status
from sqlalchemy import delete, func, or_, select, text, update

from nexus.api.auth import require_session
from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.file_service import FileService
from nexus.home.settlement import konto_rozliczeniowe
from nexus.models.creative import (
    STAN_ANULOWANE,
    STAN_BLAD,
    STAN_OCZEKUJE,
    STAN_WYKONYWANE,
    STANY_TRWAJACE,
    ZadanieModulu,
)
from nexus.payments import credits as kredyty
from nexus.tools.base import FileRef, ToolError

logger = logging.getLogger(__name__)

#: Najwięcej zadań czekających albo wykonywanych naraz w całej instalacji.
MAX_ZADAN_W_TOKU = 200
#: Jak długo zakończone zadanie zostaje w bazie dla interfejsu, który odpytuje jego stan.
ZAKONCZONE_PRZECHOWYWANE = timedelta(hours=6)
#: Zadanie „w toku” bez sygnału życia przez tyle należało do procesu, który padł.
BEZ_SYGNALU_PO = timedelta(minutes=3)
#: Ile razy zadanie przerwane restartem wraca do kolejki, zanim zostanie uznane za nieudane.
MAX_WZNOWIEN = 2
POWOD_PRZERWANIA = "Zadanie przerwane (restart procesu przetwarzania mediów) — uruchom je jeszcze raz."


def stan_dla_klienta(zadanie: ZadanieModulu) -> str:
    """Stan w kontrakcie REST: oczekiwanie w kolejce jest dla klienta pracą w toku."""
    return STAN_WYKONYWANE if zadanie.status in STANY_TRWAJACE else zadanie.status


def payload(zadanie: ZadanieModulu) -> dict[str, Any]:
    """Zadanie w postaci zwracanej przez API modułów (kontrakt bez zmian od rejestru w pamięci)."""
    return {
        "id": zadanie.id.hex,
        "kind": zadanie.kind,
        "status": stan_dla_klienta(zadanie),
        "progress": zadanie.progress,
        "result": zadanie.result,
        "error": zadanie.error,
    }


def _klucz_blokady_konta(konto: uuid.UUID) -> int:
    return int.from_bytes(konto.bytes[:8], "big", signed=True)


def usun_pliki_pomocnicze(pliki: list[dict[str, Any]]) -> None:
    for plik in pliki:
        Path(str(plik["path"])).unlink(missing_ok=True)


async def start_tool_job(
    request: Request,
    tool_name: str,
    arguments: dict[str, Any],
    file_ids: list[str],
    extra_files: list[FileRef] | None = None,
) -> dict[str, Any]:
    """Zleca narzędzie agenta jako zadanie modułu i zwraca jego stan (``id`` do odpytywania).

    ``extra_files`` to pliki pomocnicze spoza magazynu (np. maska gumki) – usuwa je proces
    ``media`` po zadaniu albo to API, gdy zadanie nie zostało przyjęte.
    """
    from nexus.tools import registry

    try:
        tool = registry.get(tool_name)
        tool.parse(arguments)
    except ToolError as error:
        raise HTTPException(422, str(error)) from error
    app = request.app
    database: Database = app.state.database
    settings = app.state.settings
    wlasciciel = (await require_session(request)).owner_id
    # Członek grupy pracuje na puli założyciela, tak jak przy zleceniach w rozmowie.
    konto = await konto_rozliczeniowe(settings, wlasciciel)
    koszt = kredyty.koszt_przebiegu(None, [tool_name])
    files = FileService(database, app.state.storage, wlasciciel, settings)
    for file_id in file_ids:
        try:
            await files.ensure_exists(uuid.UUID(str(file_id)))
        except (ValueError, ToolError) as error:
            raise HTTPException(status.HTTP_404_NOT_FOUND, f"Nie znaleziono pliku: {file_id}") from error
    pomocnicze = [
        {"id": str(plik.id), "name": plik.name, "mime": plik.mime, "size": plik.size, "path": str(plik.path)}
        for plik in extra_files or []
    ]
    zadanie = ZadanieModulu(
        id=uuid.uuid4(),
        owner_id=wlasciciel,
        konto_id=konto,
        koszt=koszt,
        kind=tool_name,
        arguments=arguments,
        file_ids=[str(file_id) for file_id in file_ids],
        extra_files=pomocnicze,
    )
    try:
        await _przyjmij(database, settings, zadanie)
    except BaseException:
        usun_pliki_pomocnicze(pomocnicze)
        raise
    return payload(zadanie)


async def _przyjmij(database: Database, settings: Settings, zadanie: ZadanieModulu) -> None:
    """Zapisuje zadanie, jeśli konto ma na nie kredyty; sprawdzenie i zapis są jedną kolejką per konto."""
    async with database.session() as session:
        if database.engine.dialect.name == "postgresql":
            # Saldo liczone razem z kosztem zadań w toku: obciążenie przychodzi po wykonaniu, więc
            # dwa zlecenia naraz widziałyby to samo saldo. Blokada jest wspólna dla wszystkich replik.
            await session.execute(
                text("SELECT pg_advisory_xact_lock(:klucz)"),
                {"klucz": _klucz_blokady_konta(zadanie.konto_id)},
            )
        w_toku = await session.scalar(
            select(func.count()).select_from(ZadanieModulu).where(ZadanieModulu.status.in_(STANY_TRWAJACE))
        )
        if (w_toku or 0) >= MAX_ZADAN_W_TOKU:
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Zbyt wiele trwających zadań.")
        try:
            await kredyty.sprawdz_przed_zleceniem(settings, zadanie.owner_id)
        except kredyty.BrakKredytow as brak:
            raise HTTPException(
                status.HTTP_402_PAYMENT_REQUIRED, str(brak), headers=kredyty.NAGLOWEK_BRAKU_SRODKOW
            ) from brak
        zarezerwowane = await session.scalar(
            select(func.coalesce(func.sum(ZadanieModulu.koszt), 0)).where(
                ZadanieModulu.konto_id == zadanie.konto_id, ZadanieModulu.status.in_(STANY_TRWAJACE)
            )
        )
        saldo = (await kredyty.stan(settings, zadanie.owner_id)).saldo
        if saldo < zadanie.koszt + int(zarezerwowane or 0):
            raise HTTPException(
                status.HTTP_402_PAYMENT_REQUIRED,
                str(kredyty.BrakKredytow(saldo, zadanie.koszt)),
                headers=kredyty.NAGLOWEK_BRAKU_SRODKOW,
            )
        session.add(zadanie)


async def pobierz_zadanie(database: Database, job_id: str, owner: uuid.UUID) -> ZadanieModulu:
    """Zadanie po numerze; zadanie innego konta jest jak nieistniejące."""
    try:
        identyfikator = uuid.UUID(job_id)
    except ValueError:
        identyfikator = None
    zadanie = None
    if identyfikator is not None:
        async with database.session() as session:
            zadanie = await session.get(ZadanieModulu, identyfikator)
    if zadanie is None or zadanie.owner_id != owner:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono zadania (mogło wygasnąć).")
    return zadanie


async def stan_zadania(request: Request, job_id: str) -> dict[str, Any]:
    """Stan zadania konta zalogowanego: running, done (z plikami), failed albo cancelled."""
    wlasciciel = (await require_session(request)).owner_id
    return payload(await pobierz_zadanie(request.app.state.database, job_id, wlasciciel))


async def anuluj_zadanie(request: Request, job_id: str) -> dict[str, Any]:
    """Anuluje zadanie: oczekujące od razu, wykonywane przez znacznik, który proces ``media`` odczyta."""
    database: Database = request.app.state.database
    wlasciciel = (await require_session(request)).owner_id
    zadanie = await pobierz_zadanie(database, job_id, wlasciciel)
    async with database.session() as session:
        anulowane = await session.execute(
            update(ZadanieModulu)
            .where(ZadanieModulu.id == zadanie.id, ZadanieModulu.status == STAN_OCZEKUJE)
            .values(status=STAN_ANULOWANE, error="Zadanie anulowane.", finished_at=utcnow())
        )
        if not anulowane.rowcount:
            await session.execute(
                update(ZadanieModulu)
                .where(ZadanieModulu.id == zadanie.id, ZadanieModulu.status == STAN_WYKONYWANE)
                .values(cancel_requested=True)
            )
    if anulowane.rowcount:
        usun_pliki_pomocnicze(zadanie.extra_files)
    return payload(await pobierz_zadanie(database, job_id, wlasciciel))


async def pobierz_nastepne(database: Database, worker_id: str) -> uuid.UUID | None:
    """Przejmuje najstarsze oczekujące zadanie (``FOR UPDATE SKIP LOCKED``: kilka procesów naraz)."""
    kandydat = (
        select(ZadanieModulu.id)
        .where(ZadanieModulu.status == STAN_OCZEKUJE)
        .order_by(ZadanieModulu.created_at)
        .limit(1)
        .with_for_update(skip_locked=True)
        .scalar_subquery()
    )
    teraz = utcnow()
    async with database.session() as session:
        return await session.scalar(
            update(ZadanieModulu)
            .where(ZadanieModulu.id == kandydat)
            .values(
                status=STAN_WYKONYWANE,
                worker_id=worker_id,
                started_at=func.coalesce(ZadanieModulu.started_at, teraz),
                heartbeat_at=teraz,
            )
            .returning(ZadanieModulu.id)
        )


async def sygnal_zycia(database: Database, zadanie_id: uuid.UUID, worker_id: str, postep: str) -> bool:
    """Odnawia sygnał życia i postęp zadania; zwraca, czy użytkownik poprosił o anulowanie."""
    async with database.session() as session:
        anulowane = await session.scalar(
            update(ZadanieModulu)
            .where(
                ZadanieModulu.id == zadanie_id,
                ZadanieModulu.worker_id == worker_id,
                ZadanieModulu.status == STAN_WYKONYWANE,
            )
            .values(heartbeat_at=utcnow(), progress=postep)
            .returning(ZadanieModulu.cancel_requested)
        )
    return bool(anulowane)


async def zakoncz(
    database: Database,
    zadanie_id: uuid.UUID,
    worker_id: str,
    *,
    status: str,
    wynik: dict[str, Any] | None,
    blad: str,
    postep: str,
) -> bool:
    """Zapisuje stan końcowy zadania; ``False``, gdy zadanie przejął już inny proces (po odzyskaniu)."""
    async with database.session() as session:
        zapisane = await session.execute(
            update(ZadanieModulu)
            .where(
                ZadanieModulu.id == zadanie_id,
                ZadanieModulu.worker_id == worker_id,
                ZadanieModulu.status == STAN_WYKONYWANE,
            )
            .values(status=status, result=wynik, error=blad, progress=postep, finished_at=utcnow())
        )
    return bool(zapisane.rowcount)


async def odzyskaj_porzucone(database: Database, wykonywane: set[uuid.UUID]) -> int:
    """Zadania bez sygnału życia: wracają do kolejki (do ``MAX_WZNOWIEN`` razy) albo kończą się błędem.

    Zadania, które ten proces wciąż wykonuje (``wykonywane``), są pomijane: spóźniony sygnał życia
    nie może skończyć się drugim wykonaniem tego samego zadania.
    """
    stare = [
        ZadanieModulu.status == STAN_WYKONYWANE,
        or_(ZadanieModulu.heartbeat_at.is_(None), ZadanieModulu.heartbeat_at < utcnow() - BEZ_SYGNALU_PO),
    ]
    if wykonywane:
        stare.append(ZadanieModulu.id.not_in(list(wykonywane)))
    async with database.session() as session:
        wznowione = await session.execute(
            update(ZadanieModulu)
            .where(*stare, ZadanieModulu.wznowienia < MAX_WZNOWIEN)
            .values(
                status=STAN_OCZEKUJE,
                worker_id="",
                heartbeat_at=utcnow(),
                wznowienia=ZadanieModulu.wznowienia + 1,
            )
        )
        przerwane = await session.execute(
            update(ZadanieModulu)
            .where(*stare)
            .values(status=STAN_BLAD, error=POWOD_PRZERWANIA, finished_at=utcnow())
        )
    return (wznowione.rowcount or 0) + (przerwane.rowcount or 0)


async def usun_stare(database: Database) -> int:
    """Usuwa zakończone zadania starsze niż ``ZAKONCZONE_PRZECHOWYWANE``."""
    async with database.session() as session:
        usuniete = await session.execute(
            delete(ZadanieModulu).where(
                ZadanieModulu.finished_at.is_not(None),
                ZadanieModulu.finished_at < utcnow() - ZAKONCZONE_PRZECHOWYWANE,
            )
        )
    return usuniete.rowcount or 0

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
