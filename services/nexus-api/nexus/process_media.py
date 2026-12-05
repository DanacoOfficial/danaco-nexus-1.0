# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/process_media.py
# Responsibility:   Implements process_media.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Proces ``media``: wykonuje zadania modułów twórczych z tabeli ``module_jobs`` poza procesem API.

Obróbka obrazu, tłumaczenie dokumentu i wycinanie liczą na procesorze minutami, więc nie mogą
dzielić pętli zdarzeń ze strumieniami API. Proces pobiera zadania ``FOR UPDATE SKIP LOCKED``
(można uruchomić kilka), odnawia ich sygnał życia, odczytuje prośby o anulowanie, a zadania
porzucone przez padnięty proces wracają do kolejki (``zadania.odzyskaj_porzucone``).
"""

from __future__ import annotations

import asyncio
import contextlib
import contextvars
import logging
import os
import shutil
import signal
import socket
import tempfile
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from fastapi.encoders import jsonable_encoder

from nexus import metrics as metryki
from nexus import slady
from nexus.config import Settings, get_settings
from nexus.creative import tasks as zadania
from nexus.db import Database
from nexus.file_service import FileService
from nexus.logging_setup import configure_logging, kontekst_dziennika
from nexus.models.creative import STAN_ANULOWANE, STAN_BLAD, STAN_GOTOWE, ZadanieModulu
from nexus.payments import credits as kredyty
from nexus.pool_connections import ROLA_POMOCNICZA, parametry_puli
from nexus.storage import create_storage
from nexus.tools import registry
from nexus.tools.base import FileRef, ToolCancelled, ToolContext, ToolError

logger = logging.getLogger("nexus.media")

POLL_SEKUND = 1.0
SYGNAL_ZYCIA_CO_SEKUND = 2.0
ODZYSKIWANIE_CO_SEKUND = 60.0
SPRZATANIE_CO_SEKUND = 3600.0
KOMUNIKAT_BLEDU_WEWNETRZNEGO = (
    "Coś poszło nie tak po naszej stronie — zadanie nie zostało wykonane. "
    "Spróbuj jeszcze raz; przy zgłoszeniu podaj numer {numer}."
)


@dataclass(slots=True)
class _Postep:
    tekst: str = ""


class ProcesMedia:
    """Pętla pobierania zadań modułów z ograniczeniem liczby równoległych wykonań."""

    def __init__(self, settings: Settings, database: Database | None = None) -> None:
        self._settings = settings
        self._database = database or Database(
            settings.database_url, **parametry_puli(settings, ROLA_POMOCNICZA)
        )
        self._storage = create_storage(settings)
        self._worker_id = f"{socket.gethostname()}:{os.getpid()}:{uuid.uuid4().hex[:8]}"
        self._wspolbieznosc = max(1, settings.media_wspolbieznosc)
        self._pula = ThreadPoolExecutor(max_workers=self._wspolbieznosc, thread_name_prefix="zadanie-modulu")
        self._miejsca = asyncio.Semaphore(self._wspolbieznosc)
        self._zatrzymanie = asyncio.Event()
        self._zadania: set[asyncio.Task[None]] = set()
        self._wykonywane: set[uuid.UUID] = set()

    def stop(self) -> None:
        """Kończy pobieranie nowych zadań; trwające są dokańczane w czasie ``worker_stop_grace_s``."""
        self._zatrzymanie.set()

    async def run(self) -> None:
        await self._database.wymagaj_aktualnego_schematu()
        logger.info("Proces media %s gotowy (równoległe zadania: %d)", self._worker_id, self._wspolbieznosc)
        konserwacja = asyncio.create_task(self._konserwacja())
        while not self._zatrzymanie.is_set():
            if not await self._zajmij_miejsce():
                continue
            zadanie_id = None
            try:
                zadanie_id = await zadania.pobierz_nastepne(self._database, self._worker_id)
            except Exception:  # noqa: BLE001 - chwilowa niedostępność bazy nie zatrzymuje procesu
                logger.exception("Błąd pobierania zadania modułu z kolejki")
            if zadanie_id is None:
                self._miejsca.release()
                with contextlib.suppress(TimeoutError):
                    await asyncio.wait_for(self._zatrzymanie.wait(), POLL_SEKUND)
                continue
            zadanie = asyncio.create_task(self._wykonaj(zadanie_id))
            self._zadania.add(zadanie)
            zadanie.add_done_callback(self._zadania.discard)
        konserwacja.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await konserwacja
        await self._dokoncz()
        self._pula.shutdown(wait=False, cancel_futures=True)
        await self._database.close()

    async def _zajmij_miejsce(self) -> bool:
        """Czeka na wolne miejsce; ``False``, gdy w międzyczasie zażądano zatrzymania."""
        czekanie = asyncio.create_task(self._miejsca.acquire())
        zatrzymanie = asyncio.create_task(self._zatrzymanie.wait())
        gotowe, _ = await asyncio.wait({czekanie, zatrzymanie}, return_when=asyncio.FIRST_COMPLETED)
        zatrzymanie.cancel()
        if czekanie in gotowe:
            if self._zatrzymanie.is_set():
                self._miejsca.release()
                return False
            return True
        czekanie.cancel()
        return False

    async def _dokoncz(self) -> None:
        """Czeka na trwające zadania; pozostałe zostają w bazie jako „w toku” i wracają po restarcie."""
        if not self._zadania:
            return
        logger.info("Oczekiwanie na zakończenie %d zadań modułów…", len(self._zadania))
        _, niedokonczone = await asyncio.wait(
            set(self._zadania), timeout=max(0, self._settings.worker_stop_grace_s)
        )
        for zadanie in niedokonczone:
            zadanie.cancel()
        await asyncio.gather(*niedokonczone, return_exceptions=True)

    async def _konserwacja(self) -> None:
        """Odzyskiwanie porzuconych zadań i usuwanie starych: pierwsze od razu po starcie."""
        ostatnie_sprzatanie = 0.0
        while not self._zatrzymanie.is_set():
            try:
                odzyskane = await zadania.odzyskaj_porzucone(self._database, set(self._wykonywane))
                if odzyskane:
                    logger.warning(
                        "Zadania modułów przerwane awarią procesu: %d (wznowione albo zamknięte).", odzyskane
                    )
                if time.monotonic() - ostatnie_sprzatanie >= SPRZATANIE_CO_SEKUND:
                    ostatnie_sprzatanie = time.monotonic()
                    usuniete = await zadania.usun_stare(self._database)
                    if usuniete:
                        logger.info("Usunięto zakończone zadania modułów: %d", usuniete)
            except Exception:  # noqa: BLE001 - konserwacja nie może zatrzymać procesu
                logger.exception("Błąd konserwacji zadań modułów")
            with contextlib.suppress(TimeoutError):
                await asyncio.wait_for(self._zatrzymanie.wait(), ODZYSKIWANIE_CO_SEKUND)

    async def _wykonaj(self, zadanie_id: uuid.UUID) -> None:
        self._wykonywane.add(zadanie_id)
        try:
            with kontekst_dziennika(run_id=zadanie_id):
                await self._wykonaj_zadanie(zadanie_id)
        except asyncio.CancelledError:
            raise
        except Exception:  # noqa: BLE001 - zadanie nie może zostać „w toku” do restartu
            logger.exception("Zadanie modułu %s przerwane błędem poza obsługą", zadanie_id)
            await self._zamknij_po_bledzie(zadanie_id)
        finally:
            self._wykonywane.discard(zadanie_id)
            self._miejsca.release()

    async def _zamknij_po_bledzie(self, zadanie_id: uuid.UUID) -> None:
        try:
            await zadania.zakoncz(
                self._database,
                zadanie_id,
                self._worker_id,
                status=STAN_BLAD,
                wynik=None,
                blad=KOMUNIKAT_BLEDU_WEWNETRZNEGO.format(numer=str(zadanie_id)[:8]),
                postep="",
            )
        except Exception:  # noqa: BLE001 - zadanie zamknie odzyskiwanie porzuconych
            logger.exception("Nie udało się zamknąć zadania modułu %s po błędzie", zadanie_id)

    async def _wykonaj_zadanie(self, zadanie_id: uuid.UUID) -> None:
        async with self._database.session() as session:
            zadanie = await session.get(ZadanieModulu, zadanie_id)
        if zadanie is None or zadanie.worker_id != self._worker_id:
            return
        with slady.span(
            "zadanie_modulu",
            rodzic=slady.kontekst_przebiegu(zadanie.id),
            atrybuty={"nexus.narzedzie": zadanie.kind, "nexus.run_id": str(zadanie.id)},
        ) as span:
            status, wynik, blad, postep = await self._uruchom_narzedzie(zadanie)
            span.set_attribute("nexus.status", status)
            if status == STAN_BLAD:
                slady.oznacz_blad(span, blad)
        try:
            zapisane = await zadania.zakoncz(
                self._database,
                zadanie.id,
                self._worker_id,
                status=status,
                wynik=wynik,
                blad=blad,
                postep=postep,
            )
        except BaseException:
            await asyncio.shield(self._usun_pliki_wyniku(zadanie, wynik))
            raise
        if not zapisane:
            logger.warning("Zadanie modułu %s przejął inny proces — wynik pominięty", zadanie.id)
            await self._usun_pliki_wyniku(zadanie, wynik)
            return
        zadania.usun_pliki_pomocnicze(zadanie.extra_files)
        metryki.ZADANIA_MODULOW_ZAKONCZONE.labels(narzedzie=zadanie.kind, status=status).inc()

    async def _usun_pliki_wyniku(self, zadanie: ZadanieModulu, wynik: dict[str, Any] | None) -> None:
        """Pliki wyniku, którego baza nie przyjęła, nie mają rekordu zadania: nikt by ich nie usunął."""
        identyfikatory = [uuid.UUID(str(plik["id"])) for plik in (wynik or {}).get("files", [])]
        if not identyfikatory:
            return
        try:
            files = FileService(self._database, self._storage, zadanie.owner_id, self._settings)
            await files.discard_outputs(identyfikatory)
        except Exception:  # noqa: BLE001 - nieudane sprzątanie nie może przesłonić pierwotnego wyniku zadania
            logger.exception("Nie udało się usunąć plików wyniku zadania %s", zadanie.id)

    async def _uruchom_narzedzie(self, zadanie: ZadanieModulu) -> tuple[str, dict[str, Any] | None, str, str]:
        """Wykonuje narzędzie zadania; zwraca stan końcowy, wynik, komunikat błędu i ostatni postęp."""
        postep = _Postep()
        anulowanie = threading.Event()
        dozor = asyncio.create_task(self._dozoruj(zadanie.id, postep, anulowanie))
        context: ToolContext | None = None
        pobrane: Path | None = None
        try:
            tool = registry.get(zadanie.kind)
            parsed = tool.parse(zadanie.arguments)
            files = FileService(self._database, self._storage, zadanie.owner_id, self._settings)
            dostepne: dict[uuid.UUID, FileRef] = {}
            if zadanie.file_ids:
                self._settings.work_dir.mkdir(parents=True, exist_ok=True)
                pobrane = Path(tempfile.mkdtemp(prefix="pobrane_", dir=self._settings.work_dir))
            for file_id in zadanie.file_ids:
                dostepne[uuid.UUID(file_id)] = await files.resolve(uuid.UUID(file_id), pobrane)
            for plik in zadanie.extra_files:
                pomocniczy = FileRef(
                    uuid.UUID(str(plik["id"])),
                    str(plik["name"]),
                    str(plik["mime"]),
                    int(plik["size"]),
                    Path(str(plik["path"])),
                    {},
                )
                dostepne[pomocniczy.id] = pomocniczy

            def resolve(file_id: uuid.UUID) -> FileRef:
                if file_id not in dostepne:
                    raise ToolError(f"Plik {file_id} nie jest dostępny w tym zadaniu.")
                return dostepne[file_id]

            context = ToolContext(
                self._settings,
                zadanie.id,
                resolve_file=resolve,
                cancel=anulowanie,
                progress=lambda tekst: setattr(postep, "tekst", tekst),
                owner_id=zadanie.owner_id,
            )
            poczatek = time.monotonic()
            petla = asyncio.get_running_loop()
            kontekst_watku = contextvars.copy_context()
            wynik = await petla.run_in_executor(self._pula, kontekst_watku.run, tool.handler, context, parsed)
            zapisane = await files.store_outputs(None, None, wynik.files)
            await self._nalicz(zadanie, time.monotonic() - poczatek)
            status = STAN_ANULOWANE if anulowanie.is_set() else STAN_GOTOWE
            dane = {"summary": wynik.summary, "files": zapisane, "data": wynik.data}
            return status, jsonable_encoder(dane), "", postep.tekst
        except ToolCancelled:
            return STAN_ANULOWANE, None, "Zadanie anulowane.", postep.tekst
        except (ToolError, ValueError) as blad:
            return STAN_BLAD, None, str(blad), postep.tekst
        except Exception:  # noqa: BLE001 - błąd zadania pokazywany w interfejsie
            # Treść wyjątku zostaje w dzienniku: bywa w niej ścieżka serwera, użytkownikowi nic nie mówi.
            logger.exception("Błąd zadania %s (%s)", zadanie.id, zadanie.kind)
            return (
                STAN_BLAD,
                None,
                KOMUNIKAT_BLEDU_WEWNETRZNEGO.format(numer=str(zadanie.id)[:8]),
                postep.tekst,
            )
        finally:
            dozor.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await dozor
            if context is not None:
                await asyncio.to_thread(context.cleanup)
            if pobrane is not None:
                await asyncio.to_thread(shutil.rmtree, pobrane, ignore_errors=True)

    async def _nalicz(self, zadanie: ZadanieModulu, sekundy: float) -> None:
        """Rezerwacja to stawka z góry; dłuższa praca dopłaca czasem, jak u agenta."""
        wywolanie = kredyty.WywolanieNarzedzia(zadanie.kind, int(sekundy * 1000))
        naliczone = max(zadanie.koszt, kredyty.koszt_przebiegu(None, [wywolanie]))
        try:
            await kredyty.obciaz(
                self._settings, self._database, zadanie.owner_id, naliczone, zadanie.id, opis="Zadanie modułu"
            )
        except Exception:  # noqa: BLE001 - brak naliczenia nie może odebrać użytkownikowi wyniku
            logger.exception("Nie udało się naliczyć kredytów za zadanie %s (%s)", zadanie.id, zadanie.kind)

    async def _dozoruj(self, zadanie_id: uuid.UUID, postep: _Postep, anulowanie: threading.Event) -> None:
        """Co kilka sekund zapisuje postęp i sygnał życia oraz odczytuje prośbę o anulowanie."""
        while True:
            await asyncio.sleep(SYGNAL_ZYCIA_CO_SEKUND)
            try:
                if await zadania.sygnal_zycia(self._database, zadanie_id, self._worker_id, postep.tekst):
                    anulowanie.set()
            except Exception:  # noqa: BLE001 - chwilowy błąd bazy nie przerywa narzędzia
                logger.exception("Nie udało się zapisać sygnału życia zadania %s", zadanie_id)


async def main() -> None:
    settings = get_settings()
    configure_logging(settings.logi_dir, "media", json_format=settings.dziennik_json)
    slady.skonfiguruj(settings, "media")
    metryki.uruchom_serwer(settings, "media")
    proces = ProcesMedia(settings)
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
