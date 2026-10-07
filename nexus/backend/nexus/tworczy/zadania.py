"""Zadania w tle modułów twórczych (obróbka obrazów, tłumaczenie dokumentów) uruchamiane z API.

Moduły wywołują te same narzędzia co agent, ale bezpośrednio – bez rozmowy i modelu.
Zadanie działa w procesie API (własna pula wątków), jego stan jest w pamięci; wynikowe pliki
trafiają do magazynu jak wyniki narzędzi agenta i są rozliczane tą samą tabelą kosztu narzędzi.
Interfejs odpytuje stan zadania.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import os
import threading
import time
import uuid
from collections.abc import Awaitable, Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Any

from fastapi import FastAPI, HTTPException, Request, status

from nexus.api.auth import require_session
from nexus.file_service import FileService
from nexus.home.rozliczenie import konto_rozliczeniowe
from nexus.platnosci import kredyty
from nexus.tools.base import FileRef, ToolCancelled, ToolContext, ToolError

logger = logging.getLogger(__name__)

MAX_JOBS = 200
FINISHED_TTL_SECONDS = 6 * 3600
#: Wątki zadań modułów: tyle, ile ma domyślna pula Pythona, ale osobno od niej. Powiększanie
#: i usuwanie tła liczą na procesorze minutami; w domyślnej puli pętli zajęłyby wątki zapisu
#: plików, miniatur i archiwów wszystkich kont.
WATKI_ZADAN = min(32, (os.cpu_count() or 1) + 4)


@dataclass
class Job:
    """Zadanie modułu: stan, postęp, wynik albo błąd."""

    kind: str
    owner: uuid.UUID | None = None
    id: str = field(default_factory=lambda: uuid.uuid4().hex)
    status: str = "running"
    progress: str = ""
    result: dict[str, Any] | None = None
    error: str = ""
    created: float = field(default_factory=time.time)
    finished: float | None = None
    cancel: threading.Event = field(default_factory=threading.Event)
    task: asyncio.Task[None] | None = None
    #: Konto rozliczeniowe i koszt zarezerwowany na nim do końca zadania.
    konto: uuid.UUID | None = None
    koszt: int = 0

    def payload(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "kind": self.kind,
            "status": self.status,
            "progress": self.progress,
            "result": self.result,
            "error": self.error,
        }


class JobRegistry:
    """Zadania w tle jednego procesu API."""

    def __init__(self) -> None:
        self._jobs: dict[str, Job] = {}
        self.pula = ThreadPoolExecutor(max_workers=WATKI_ZADAN, thread_name_prefix="zadanie-modulu")
        self._zamki: dict[uuid.UUID, asyncio.Lock] = {}

    def zamek_konta(self, konto: uuid.UUID) -> asyncio.Lock:
        """Sprawdzenie salda i start zadania jednego konta po kolei — rezerwacja widzi poprzednie."""
        return self._zamki.setdefault(konto, asyncio.Lock())

    def koszt_w_toku(self, konto: uuid.UUID) -> int:
        """Koszt trwających zadań konta rozliczeniowego, jeszcze nieobciążony."""
        return sum(job.koszt for job in self._jobs.values() if job.finished is None and job.konto == konto)

    def _prune(self) -> None:
        now = time.time()
        for job_id, job in list(self._jobs.items()):
            if job.finished and now - job.finished > FINISHED_TTL_SECONDS:
                del self._jobs[job_id]
        # Miejsce zwalniają zadania zakończone, od najdawniej zakończonego — trwające zadanie
        # jednego konta nie blokuje rejestru wszystkim.
        zakonczone = sorted(
            (job for job in self._jobs.values() if job.finished), key=lambda job: job.finished or 0.0
        )
        while len(self._jobs) >= MAX_JOBS and zakonczone:
            del self._jobs[zakonczone.pop(0).id]
        if len(self._jobs) >= MAX_JOBS:
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Zbyt wiele trwających zadań.")

    def start(
        self,
        kind: str,
        work: Callable[[Job], Awaitable[dict[str, Any]]],
        owner: uuid.UUID | None = None,
        *,
        konto: uuid.UUID | None = None,
        koszt: int = 0,
    ) -> Job:
        """Uruchamia zadanie konta ``owner``; ``work`` zwraca wynik (słownik) albo zgłasza błąd."""
        self._prune()
        job = Job(kind, owner, konto=konto, koszt=koszt)
        self._jobs[job.id] = job

        async def runner() -> None:
            try:
                job.result = await work(job)
                job.status = "cancelled" if job.cancel.is_set() else "done"
            except ToolCancelled:
                job.status, job.error = "cancelled", "Zadanie anulowane."
            except (ToolError, ValueError) as error:
                job.status, job.error = "failed", str(error)
            except Exception:  # noqa: BLE001 - błąd zadania pokazywany w interfejsie
                # Treść wyjątku zostaje w dzienniku: bywa w niej ścieżka na serwerze albo
                # nazwa pliku producenta, a użytkownikowi i tak nic nie mówi.
                logger.exception("Błąd zadania %s (%s)", job.id, kind)
                job.status = "failed"
                job.error = (
                    "Coś poszło nie tak po naszej stronie — zadanie nie zostało wykonane. "
                    f"Spróbuj jeszcze raz; przy zgłoszeniu podaj numer {str(job.id)[:8]}."
                )
            finally:
                job.finished = time.time()

        job.task = asyncio.get_running_loop().create_task(runner())
        return job

    def get(self, job_id: str, owner: uuid.UUID | None = None) -> Job:
        """Zadanie po numerze; zadanie innego konta jest jak nieistniejące."""
        job = self._jobs.get(job_id)
        if job is None or (owner is not None and job.owner != owner):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono zadania (mogło wygasnąć).")
        return job

    def cancel(self, job_id: str, owner: uuid.UUID | None = None) -> Job:
        job = self.get(job_id, owner)
        job.cancel.set()
        return job

    async def close(self) -> None:
        for job in self._jobs.values():
            job.cancel.set()
            if job.task is not None and not job.task.done():
                job.task.cancel()
                with contextlib.suppress(BaseException):
                    await job.task
        self.pula.shutdown(wait=False, cancel_futures=True)


def job_registry(app: FastAPI) -> JobRegistry:
    """Rejestr zadań aplikacji (tworzony przy pierwszym użyciu)."""
    registry = getattr(app.state, "tworczy_jobs", None)
    if registry is None:
        registry = JobRegistry()
        app.state.tworczy_jobs = registry
    return registry


async def start_tool_job(
    request: Request,
    tool_name: str,
    arguments: dict[str, Any],
    file_ids: list[str],
    extra_files: list[FileRef] | None = None,
) -> Job:
    """Uruchamia narzędzie agenta jako zadanie modułu; pliki wynikowe trafiają do magazynu.

    ``extra_files`` to pliki pomocnicze spoza magazynu (np. maska gumki) – usuwane po zadaniu.
    """
    from nexus.tools import registry

    try:
        tool = registry.get(tool_name)
        parsed = tool.parse(arguments)
    except ToolError as error:
        raise HTTPException(422, str(error)) from error
    app = request.app
    database = app.state.database
    rejestr = job_registry(app)
    wlasciciel = (await require_session(request)).owner_id
    # Członek grupy pracuje na puli założyciela, tak jak przy zleceniach w rozmowie.
    konto = await konto_rozliczeniowe(app.state.settings, wlasciciel)
    koszt = kredyty.koszt_przebiegu(None, [tool_name])
    files = FileService(database, app.state.storage, wlasciciel, app.state.settings)
    resolved: dict[uuid.UUID, FileRef] = {}
    for file_id in file_ids:
        try:
            parsed_id = uuid.UUID(str(file_id))
            resolved[parsed_id] = await files.resolve(parsed_id)
        except (ValueError, ToolError) as error:
            raise HTTPException(status.HTTP_404_NOT_FOUND, f"Nie znaleziono pliku: {file_id}") from error
    for extra in extra_files or []:
        resolved[extra.id] = extra

    def resolve(file_id: uuid.UUID) -> FileRef:
        if file_id not in resolved:
            raise ToolError(f"Plik {file_id} nie jest dostępny w tym zadaniu.")
        return resolved[file_id]

    async def work(job: Job) -> dict[str, Any]:
        context = ToolContext(
            app.state.settings,
            uuid.uuid4(),
            resolve_file=resolve,
            cancel=job.cancel,
            progress=lambda text: setattr(job, "progress", text),
            owner_id=wlasciciel,
        )
        poczatek = time.monotonic()
        try:
            petla = asyncio.get_running_loop()
            result = await petla.run_in_executor(rejestr.pula, tool.handler, context, parsed)
            stored = await files.store_outputs(None, None, result.files)  # type: ignore[arg-type]
        finally:
            await asyncio.to_thread(context.cleanup)
            for extra in extra_files or []:
                extra.path.unlink(missing_ok=True)
        # Rezerwacja to stawka z góry; dłuższa praca dopłaca czasem, jak u agenta.
        czas_ms = int((time.monotonic() - poczatek) * 1000)
        wywolanie = kredyty.WywolanieNarzedzia(tool_name, czas_ms)
        naliczone = max(koszt, kredyty.koszt_przebiegu(None, [wywolanie]))
        try:
            await kredyty.obciaz(
                app.state.settings, database, wlasciciel, naliczone, uuid.UUID(job.id), opis="Zadanie modułu"
            )
        except Exception:  # noqa: BLE001 - brak naliczenia nie może odebrać użytkownikowi wyniku
            logger.exception("Nie udało się naliczyć kredytów za zadanie %s (%s)", job.id, tool_name)
        return {"summary": result.summary, "files": stored, "data": result.data}

    # Saldo liczone razem z kosztem trwających zadań konta: obciążenie przychodzi po wykonaniu.
    async with rejestr.zamek_konta(konto):
        try:
            await kredyty.sprawdz_przed_zleceniem(app.state.settings, wlasciciel)
        except kredyty.BrakKredytow as brak:
            raise HTTPException(
                status.HTTP_402_PAYMENT_REQUIRED, str(brak), headers=kredyty.NAGLOWEK_BRAKU_SRODKOW
            ) from brak
        saldo = (await kredyty.stan(app.state.settings, wlasciciel)).saldo
        if saldo < koszt + rejestr.koszt_w_toku(konto):
            raise HTTPException(
                status.HTTP_402_PAYMENT_REQUIRED,
                str(kredyty.BrakKredytow(saldo, koszt)),
                headers=kredyty.NAGLOWEK_BRAKU_SRODKOW,
            )
        return rejestr.start(tool_name, work, wlasciciel, konto=konto, koszt=koszt)
