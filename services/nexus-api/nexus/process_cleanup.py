# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/process_cleanup.py
# Responsibility:   Implements process_cleanup.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Proces porządków: egzekwuje cykl życia danych (ARCHITEKTURA-DOCELOWA 8.3), poza procesem API.

Usuwa pełną treść starych zdarzeń przebiegów (zostają zdarzenia kluczowe), katalogi robocze narzędzi
po czasie zadania i pliki w magazynie, do których nie prowadzi żaden rekord w bazie. Proces można
uruchomić w kilku egzemplarzach: dzierżawę (``nexus.lease``) ma jeden, reszta czeka.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import re
import signal
import time
import uuid
from collections.abc import Awaitable, Callable
from datetime import timedelta

from sqlalchemy import delete, select

from nexus import metrics as metryki
from nexus import slady
from nexus.config import Settings, get_settings
from nexus.db import Database, Run, RunEvent, StoredFile, utcnow
from nexus.events_sse import ZDARZENIA_KLUCZOWE
from nexus.lease import Dzierzawa
from nexus.logging_setup import configure_logging
from nexus.pool_connections import ROLA_POMOCNICZA, parametry_puli
from nexus.storage import FileStorage, create_storage, file_keys
from nexus.tree_removal import remove_or_raise
from nexus.workdir_cleanup import cleanup_default

logger = logging.getLogger("nexus.porzadki")

#: Numer blokady doradczej dzierżawy (po 7_314_228 procesu powiadomień).
KLUCZ_DZIERZAWY = 7_314_229
SPRAWDZANIE_DZIERZAWY_CO_SEKUND = 5.0
PARTIA_ZDARZEN = 5000
PARTIA_PLIKOW = 500
#: Klucz w ``StoredFile.meta`` z chwilą oznaczenia pliku bez rozmowy (oznaczenie niczego nie usuwa).
ZNACZNIK_BEZ_ROZMOWY = "porzadki_bez_rozmowy_at"
#: Zapas ponad czas najdłuższego zadania, zanim katalog roboczy uznamy za porzucony.
ZAPAS_KATALOGU_ROBOCZEGO = timedelta(hours=1)
#: Przedrostki katalogów tymczasowych zakładanych w ``work_dir``: przebieg narzędzi (``tools/base.py``),
#: przebieg CLI (``agent/runner.py``), pobrane pliki zadania mediów (``process_media.py``) i pobranie z chmury
#: (``api/modules/cloud.py``). Reszta ``work_dir`` (``terminal-*`` z projektami modułu Kod, ``tworczy-maski``,
#: ``tlumacz``) to dane trwałe albo współdzielone i porządki ich nie dotykają.
PRZEDROSTKI_KATALOGOW_TYMCZASOWYCH = ("run_", "cli-", "pobrane_", "chmura_")
#: Kształt klucza pliku konta z ``storage.new_location_key``: ``ab/<uuid.hex>[.<rozszerzenie>]``, gdzie ``ab``
#: to początek identyfikatora. Tylko takie obiekty porządki uznają za swoje i mogą skasować jako osierocone.
KSZTALT_KLUCZA_PLIKU = re.compile(r"([0-9a-f]{2})/\1[0-9a-f]{30}(\.[^/]{0,19})?")


async def usun_stare_zdarzenia(settings: Settings, database: Database) -> int:
    """Kasuje zdarzenia zakończonych przebiegów starsze niż ``porzadki_zdarzenia_dni``, poza kluczowymi."""
    granica = utcnow() - timedelta(days=settings.porzadki_zdarzenia_dni)
    zakonczone = select(Run.id).where(Run.status.not_in(("queued", "running")))
    razem = 0
    while True:
        partia = (
            select(RunEvent.id)
            .where(
                RunEvent.created_at < granica,
                RunEvent.type.not_in(ZDARZENIA_KLUCZOWE),
                RunEvent.run_id.in_(zakonczone),
            )
            .limit(PARTIA_ZDARZEN)
        )
        async with database.session() as session:
            wynik = await session.execute(delete(RunEvent).where(RunEvent.id.in_(partia)))
        usuniete = wynik.rowcount or 0
        razem += usuniete
        if usuniete < PARTIA_ZDARZEN:
            return razem
        await asyncio.sleep(0)


def usun_stare_katalogi_robocze(settings: Settings) -> int:
    """Kasuje tymczasowe katalogi w ``work_dir`` nietknięte dłużej niż najdłuższe zadanie plus zapas.

    Tylko katalogi o przedrostkach z ``PRZEDROSTKI_KATALOGOW_TYMCZASOWYCH``; pozostałe wpisy zostają.
    """
    katalog = settings.work_dir
    if not katalog.is_dir():
        return 0
    minuty = max(settings.run_timeout_minutes, settings.run_timeout_research_minutes)
    granica = time.time() - (timedelta(minutes=minuty) + ZAPAS_KATALOGU_ROBOCZEGO).total_seconds()
    usuniete = 0
    for wpis in katalog.iterdir():
        try:
            if (
                wpis.name.startswith(PRZEDROSTKI_KATALOGOW_TYMCZASOWYCH)
                and wpis.is_dir()
                and not wpis.is_symlink()
                and wpis.stat().st_mtime < granica
            ):
                remove_or_raise(wpis)
                usuniete += 1
        except OSError as blad:
            logger.warning("Nie udało się usunąć katalogu roboczego %s: %s", wpis, blad)
    return usuniete


async def usun_osierocone_pliki(settings: Settings, database: Database, storage: FileStorage) -> int:
    """Kasuje obiekty magazynu bez rekordu w bazie, starsze niż ``porzadki_osierocone_h``.

    Zapas wieku chroni plik, który właśnie przyszedł: zapis do magazynu poprzedza zapis rekordu.
    Rekordy czytane są po spisie obiektów, więc plik dodany w międzyczasie jest młodszy niż granica.
    """
    granica = time.time() - settings.porzadki_osierocone_h * 3600
    kandydaci = await asyncio.to_thread(
        lambda: [
            klucz
            for klucz, zmiana in file_keys(storage)
            if zmiana < granica and KSZTALT_KLUCZA_PLIKU.fullmatch(klucz)
        ]
    )
    if not kandydaci:
        return 0
    async with database.session() as session:
        znane = set((await session.scalars(select(StoredFile.storage_path))).all())
    osierocone = [klucz for klucz in kandydaci if klucz not in znane]
    for klucz in osierocone:
        await asyncio.to_thread(storage.delete_key, klucz)
    return len(osierocone)


async def oznacz_pliki_bez_rozmowy(settings: Settings, database: Database) -> int:
    """Oznacza w metadanych pliki bez rozmowy i bez katalogu, starsze niż ``porzadki_pliki_bez_rozmowy_dni``.

    Oznaczenie niczego nie usuwa: usunięcie pliku wymaga potwierdzenia właściciela konta, a mechanizmu
    takiego potwierdzenia nie ma, więc plików nie kasuje się wcale (pliki zostają na dysku).
    """
    granica = utcnow() - timedelta(days=settings.porzadki_pliki_bez_rozmowy_dni)
    oznaczone = 0
    przesuniecie = 0
    while True:
        async with database.session() as session:
            partia = (
                await session.scalars(
                    select(StoredFile)
                    .where(
                        StoredFile.conversation_id.is_(None),
                        StoredFile.katalog_id.is_(None),
                        StoredFile.created_at < granica,
                    )
                    .order_by(StoredFile.created_at, StoredFile.id)
                    .offset(przesuniecie)
                    .limit(PARTIA_PLIKOW)
                )
            ).all()
            for plik in partia:
                if ZNACZNIK_BEZ_ROZMOWY not in (plik.meta or {}):
                    plik.meta = {**(plik.meta or {}), ZNACZNIK_BEZ_ROZMOWY: utcnow().isoformat()}
                    oznaczone += 1
        if len(partia) < PARTIA_PLIKOW:
            return oznaczone
        przesuniecie += PARTIA_PLIKOW


async def usun_wektory_bez_pliku(settings: Settings, database: Database) -> int:
    """Usuwa z bazy wiedzy fragmenty plików, których nie ma w bazie (wektory odtwarza ponowne
    indeksowanie)."""
    from nexus.knowledge import baza_wiedzy

    wiedza = baza_wiedzy(settings)
    w_indeksie = await asyncio.to_thread(wiedza.file_ids)
    if not w_indeksie:
        return 0
    async with database.session() as session:
        znane = {str(identyfikator) for identyfikator in (await session.scalars(select(StoredFile.id))).all()}
    bez_pliku = sorted(w_indeksie - znane)
    for identyfikator in bez_pliku:
        await asyncio.to_thread(wiedza.delete, uuid.UUID(identyfikator))
    return len(bez_pliku)


async def wykonaj_porzadki(settings: Settings, database: Database, storage: FileStorage) -> dict[str, int]:
    """Jeden przebieg porządków; błąd jednego kroku trafia do dziennika i nie wstrzymuje reszty."""
    wynik: dict[str, int] = {}
    kroki: list[tuple[str, Callable[[], Awaitable[int]]]] = [
        ("zdarzenia", lambda: usun_stare_zdarzenia(settings, database)),
        ("katalogi_robocze", lambda: asyncio.to_thread(usun_stare_katalogi_robocze, settings)),
        ("workdir_cleanup", lambda: asyncio.to_thread(cleanup_default)),
        ("osierocone_pliki", lambda: usun_osierocone_pliki(settings, database, storage)),
        ("pliki_bez_rozmowy_oznaczone", lambda: oznacz_pliki_bez_rozmowy(settings, database)),
        ("wektory_bez_pliku", lambda: usun_wektory_bez_pliku(settings, database)),
    ]
    if settings.migawki_sesji:
        from nexus import snapshots_session as migawki_sesji

        kroki.append(("migawki_sesji", lambda: migawki_sesji.sprzataj(settings, database, storage)))
    for nazwa, krok in kroki:
        try:
            wynik[nazwa] = await krok()
        except Exception:  # noqa: BLE001 - jeden krok porządków nie może zatrzymać pozostałych
            logger.exception("Porządki: krok „%s” nie powiódł się", nazwa)
            wynik[nazwa] = -1
        else:
            metryki.PORZADKI_USUNIETE.labels(rodzaj=nazwa).inc(wynik[nazwa])
    return wynik


class ProcesPorzadkow:
    def __init__(self, settings: Settings, database: Database | None = None) -> None:
        self._settings = settings
        self._database = database or Database(
            settings.database_url, **parametry_puli(settings, ROLA_POMOCNICZA)
        )
        self._storage = create_storage(settings)
        self._dzierzawa = Dzierzawa(self._database, KLUCZ_DZIERZAWY)
        self._zatrzymanie = asyncio.Event()

    def stop(self) -> None:
        self._zatrzymanie.set()

    async def run(self) -> None:
        await self._database.wymagaj_aktualnego_schematu()
        ostatni: float | None = None
        try:
            while not self._zatrzymanie.is_set():
                if await self._dzierzawa.zdobadz() and await self._dzierzawa.trwa():
                    if ostatni is None or time.monotonic() - ostatni >= self._settings.porzadki_co_s:
                        ostatni = time.monotonic()
                        wynik = await wykonaj_porzadki(self._settings, self._database, self._storage)
                        logger.info("Porządki wykonane: %s", wynik)
                with contextlib.suppress(TimeoutError):
                    await asyncio.wait_for(self._zatrzymanie.wait(), SPRAWDZANIE_DZIERZAWY_CO_SEKUND)
        finally:
            await self._dzierzawa.zwolnij()
            await self._database.close()


async def main() -> None:
    settings = get_settings()
    configure_logging(settings.logi_dir, "porzadki", json_format=settings.dziennik_json)
    slady.skonfiguruj(settings, "porzadki")
    metryki.uruchom_serwer(settings, "porzadki")
    proces = ProcesPorzadkow(settings)
    petla = asyncio.get_running_loop()
    for numer in (signal.SIGTERM, signal.SIGINT):
        with contextlib.suppress(NotImplementedError):
            petla.add_signal_handler(numer, proces.stop)
    await proces.run()


if __name__ == "__main__":
    asyncio.run(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
