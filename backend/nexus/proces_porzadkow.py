"""Proces porządków: egzekwuje cykl życia danych (ARCHITEKTURA-DOCELOWA 8.3), poza procesem API.

Usuwa pełną treść starych zdarzeń przebiegów (zostają zdarzenia kluczowe), katalogi robocze narzędzi
po czasie zadania i pliki w magazynie, do których nie prowadzi żaden rekord w bazie. Proces można
uruchomić w kilku egzemplarzach: dzierżawę (``nexus.dzierzawa``) ma jeden, reszta czeka.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import shutil
import signal
import time
from collections.abc import Awaitable, Callable
from datetime import timedelta

from sqlalchemy import delete, select

from nexus import metryki, slady
from nexus.config import Settings, get_settings
from nexus.db import Database, Run, RunEvent, StoredFile, utcnow
from nexus.dzierzawa import Dzierzawa
from nexus.logging_setup import configure_logging
from nexus.pula_polaczen import ROLA_POMOCNICZA, parametry_puli
from nexus.storage import FileStorage, create_storage, file_keys

logger = logging.getLogger("nexus.porzadki")

#: Numer blokady doradczej dzierżawy (po 7_314_228 procesu powiadomień).
KLUCZ_DZIERZAWY = 7_314_229
SPRAWDZANIE_DZIERZAWY_CO_SEKUND = 5.0
PARTIA_ZDARZEN = 5000
#: Zdarzenia, które zostają po okresie pełnej treści: początek i koniec przebiegu.
ZDARZENIA_KLUCZOWE = ("run.started", "run.completed", "run.failed", "run.cancelled")
#: Zapas ponad czas najdłuższego zadania, zanim katalog roboczy uznamy za porzucony.
ZAPAS_KATALOGU_ROBOCZEGO = timedelta(hours=1)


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
    """Kasuje katalogi w ``work_dir`` nietknięte dłużej niż najdłuższe zadanie plus zapas."""
    katalog = settings.work_dir
    if not katalog.is_dir():
        return 0
    minuty = max(settings.run_timeout_minutes, settings.run_timeout_research_minutes)
    granica = time.time() - (timedelta(minutes=minuty) + ZAPAS_KATALOGU_ROBOCZEGO).total_seconds()
    usuniete = 0
    for wpis in katalog.iterdir():
        try:
            if wpis.is_dir() and not wpis.is_symlink() and wpis.stat().st_mtime < granica:
                shutil.rmtree(wpis, ignore_errors=True)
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
    kandydaci = await asyncio.to_thread(lambda: [k for k, zmiana in file_keys(storage) if zmiana < granica])
    if not kandydaci:
        return 0
    async with database.session() as session:
        znane = set((await session.scalars(select(StoredFile.storage_path))).all())
    osierocone = [klucz for klucz in kandydaci if klucz not in znane]
    for klucz in osierocone:
        await asyncio.to_thread(storage.delete_key, klucz)
    return len(osierocone)


async def wykonaj_porzadki(settings: Settings, database: Database, storage: FileStorage) -> dict[str, int]:
    """Jeden przebieg porządków; błąd jednego kroku trafia do dziennika i nie wstrzymuje reszty."""
    wynik: dict[str, int] = {}
    kroki: list[tuple[str, Callable[[], Awaitable[int]]]] = [
        ("zdarzenia", lambda: usun_stare_zdarzenia(settings, database)),
        ("katalogi_robocze", lambda: asyncio.to_thread(usun_stare_katalogi_robocze, settings)),
        ("osierocone_pliki", lambda: usun_osierocone_pliki(settings, database, storage)),
    ]
    if settings.migawki_sesji:
        from nexus import migawki_sesji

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
