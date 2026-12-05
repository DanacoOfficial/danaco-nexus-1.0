# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/worker.py
# Responsibility:   Implements worker.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Proces roboczy: pobiera zadania z kolejki PostgreSQL i wykonuje przebiegi agenta.

Kolejka korzysta z ``SELECT … FOR UPDATE SKIP LOCKED``, więc może działać
kilka procesów roboczych jednocześnie. Jeden proces wykonuje do
``worker_concurrency`` przebiegów naraz (wiele sesji równolegle); przebiegi
jednej rozmowy są wykonywane kolejno.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import os
import signal
import socket
import time
import uuid
from collections.abc import Awaitable, Callable, Collection
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

from sqlalchemy import bindparam, or_, select, text, update

from nexus import incognito, slady
from nexus import metrics as metryki
from nexus.agent import sandbox as piaskownica
from nexus.agent.runner import AgentRunner, usun_zapis_sesji
from nexus.config import Settings, get_settings
from nexus.db import Conversation, Database, Run, RunEvent, UtcDateTime, utcnow
from nexus.deletion_accounts import (
    sprzataj_przeterminowane,
    usun_osierocone_miniatury,
    uzgodnij_konta_z_home,
)
from nexus.events import QUEUE_CHANNEL, EventBus
from nexus.home.settlement import ponow_obciazenia
from nexus.logging_setup import configure_logging, kontekst_dziennika
from nexus.mailboxes.reconciliation import PRACA_CO_SEKUND, PracaSkrzynek
from nexus.nexus_one import cloud as oidc_chmura
from nexus.payments import credits as kredyty
from nexus.payments.publishing import wycofaj_ponad_limit
from nexus.pool_connections import ROLA_PROCES_ROBOCZY, parametry_puli
from nexus.portal import queue_mail as kolejka_poczty
from nexus.portal.zgloszenia import usun_obsluzone
from nexus.tools import registry

logger = logging.getLogger("nexus.worker")

POLL_SECONDS = 1.0
STALE_AFTER = timedelta(minutes=3)
RECOVER_EVERY_SECONDS = 60.0
# Przeterminowane sesje, logowania w toku i kolejka poczty: co godzinę, bez obciążania bazy.
SPRZATANIE_CO_SEKUND = 3600.0
# Kolejka poczty (wycofanie publikacji, zgłoszenia) — osobna pętla, żeby zajęte
# miejsca na przebiegi agenta nie wstrzymywały wysyłki.
KOLEJKA_POCZTY_CO_SEKUND = 10.0
# Publikacje stron ponad limit planu: karencja liczy się w dniach, godzina wystarcza.
WYCOFANIE_STRON_CO_SEKUND = 3600.0
PONAWIANIE_OBCIAZEN_CO_SEKUND = 60.0
# Jeden bieg sprawdza do 200 kont; każde konto co dobę (``usuwanie_konta.SPRAWDZANIE_KONTA_CO``).
UZGODNIENIE_KONT_CO_SEKUND = 3600.0
# Rozmowy incognito po bezczynności: przy kroku co godzinę rozmowa z limitem 2 h żyłaby do 3 h.
SPRZATANIE_INCOGNITO_CO_SEKUND = 300.0


@dataclass(frozen=True, slots=True)
class PetlaProdukcyjna:
    """Praca w tle procesu roboczego, która zmienia wspólne dane — tylko na produkcji.

    ``krok`` dostaje ustawienia i bazę; wyjątek kroku trafia do dziennika i nie zatrzymuje
    pętli, a następny krok przychodzi po ``co_sekund``.
    """

    nazwa: str
    co_sekund: float
    krok: Callable[[Settings, Database], Awaitable[object]]


#: Pętle tylko dla produkcji. Dopisuje je zadanie, któremu potrzebna jest praca w tle na
#: wspólnej bazie; uruchamia je ``petle_produkcyjne`` wyłącznie przy DANACO_NEXUS_1_LOOPS_PRODUCTION=1.
PETLE_PRODUKCYJNE: tuple[PetlaProdukcyjna, ...] = (
    # Obciążenia kredytów, których Nexus Home nie przyjął (przerwa w Home): wykonana praca nie znika.
    PetlaProdukcyjna("ponawianie obciążeń w Nexus Home", PONAWIANIE_OBCIAZEN_CO_SEKUND, ponow_obciazenia),
    # Publikacje stron ponad limit planu (wygasły albo niższy plan): zapowiedź, po karencji
    # wycofanie. Bez DANACO_NEXUS_1_PAGES_LIMITS krok nic nie robi.
    PetlaProdukcyjna("wycofanie stron ponad limit planu", WYCOFANIE_STRON_CO_SEKUND, wycofaj_ponad_limit),
    # Obsłużone zgłoszenia z formularza kontaktowego po okresie przechowywania (rejestr czynności);
    # bez DANACO_NEXUS_1_PORTAL_CONTACT_RETENTION_DAYS krok nic nie robi.
    PetlaProdukcyjna("usuwanie obsłużonych zgłoszeń", WYCOFANIE_STRON_CO_SEKUND, usun_obsluzone),
    # Konta usunięte w Nexus Home: dane w Nexusie znikają (RODO — przechowywanie do usunięcia konta).
    PetlaProdukcyjna(
        "usuwanie danych kont usuniętych w Home", UZGODNIENIE_KONT_CO_SEKUND, uzgodnij_konta_z_home
    ),
)


def petle_produkcyjne(settings: Settings) -> tuple[PetlaProdukcyjna, ...]:
    """Pętle tylko dla produkcji, które ten proces roboczy ma uruchomić — poza produkcją żadna.

    Przedsionek dzieli z produkcją bazę (i Valkey), więc pętla zmieniająca stan — ponawianie
    obciążeń w Home, wycofywanie publikacji — szłaby z dwóch procesów naraz, na dwóch wersjach
    kodu. Przełącznik jest domyślnie wyłączony: brak wpisu w konfiguracji to brak pętli.
    """
    return PETLE_PRODUKCYJNE if settings.petle_produkcyjne else ()


#: Zadanie jest gotowe, gdy nie czeka na ponowienie, a jego rozmowa albo nie ma puli, albo ma pulę tego
#: procesu, albo czeka dłużej niż ``pula_przejecie_s`` (wtedy przejmuje je każda pula).
_CLAIM_TEMPLATE = """
UPDATE runs SET status = 'running', worker_id = :worker, started_at = COALESCE(started_at, {now}),
    heartbeat_at = {now}
WHERE id = (
    SELECT r.id FROM runs r
    JOIN conversations c ON c.id = r.conversation_id
    WHERE r.status = 'queued'
      AND (r.nastepna_proba_at IS NULL OR r.nastepna_proba_at <= :teraz)
      AND (CAST(:pula AS text) = '' OR c.pula = '' OR c.pula = CAST(:pula AS text)
           OR r.created_at <= :przejecie_od)
      AND NOT EXISTS (SELECT 1 FROM runs o WHERE o.conversation_id = r.conversation_id
                      AND o.status = 'running')
    ORDER BY {kolejnosc}
    {lock}
    LIMIT 1
)
RETURNING id
"""
_WIEK_WIRTUALNY = "r.created_at - make_interval(secs => r.priorytet * CAST(:waga AS double precision))"
_PARAMETRY_CZASU = (
    bindparam("teraz", type_=UtcDateTime()),
    bindparam("przejecie_od", type_=UtcDateTime()),
)
CLAIM_SQL = text(
    _CLAIM_TEMPLATE.format(now="now()", kolejnosc=_WIEK_WIRTUALNY, lock="FOR UPDATE OF r SKIP LOCKED")
).bindparams(*_PARAMETRY_CZASU)
# SQLite (testy, rozwój) nie zna blokad wierszy – zapisy i tak są szeregowane przez bazę. Zamiast
# wirtualnego wieku liczy się sam priorytet, a potem czas utworzenia.
CLAIM_SQL_SQLITE = text(
    _CLAIM_TEMPLATE.format(
        now="CURRENT_TIMESTAMP", kolejnosc="r.priorytet DESC, r.created_at", lock=""
    )
).bindparams(*_PARAMETRY_CZASU)
#: Blokada doradcza PostgreSQL szeregująca pobieranie zadań.
KOLEJKA_LOCK_ID = 7_314_227


async def claim_next(
    database: Database,
    worker_id: str,
    *,
    pula: str = "",
    waga_priorytetu_s: float = 0.0,
    przejecie_s: float = 180.0,
) -> uuid.UUID | None:
    """Pobiera oczekujące zadanie o najwcześniejszym „wirtualnym wieku” (lub ``None``).

    Wiek wirtualny to czas utworzenia pomniejszony o priorytet razy ``waga_priorytetu_s``.
    Proces z pulą ``pula`` pobiera zadania rozmów bez puli, rozmów swojej puli i rozmów
    czekających dłużej niż ``przejecie_s``; ostatnie przenosi rozmowę do tej puli.
    """
    sqlite = database.engine.dialect.name == "sqlite"
    teraz = utcnow()
    parametry: dict[str, Any] = {
        "worker": worker_id,
        "pula": pula,
        "teraz": teraz,
        "przejecie_od": teraz - timedelta(seconds=przejecie_s),
    }
    if not sqlite:
        parametry["waga"] = waga_priorytetu_s
    async with database.session() as session:
        if not sqlite:
            # Warunek „rozmowa bez trwającego przebiegu” widzi tylko zatwierdzone zmiany: bez
            # blokady dwa procesy robocze podjęłyby naraz dwa zadania tej samej rozmowy.
            await session.execute(text("SELECT pg_advisory_xact_lock(:id)"), {"id": KOLEJKA_LOCK_ID})
        value = await session.scalar(CLAIM_SQL_SQLITE if sqlite else CLAIM_SQL, parametry)
        if value is None:
            return None
        run_id = value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))
        if pula:
            await session.execute(
                update(Conversation)
                .where(
                    Conversation.id == select(Run.conversation_id).where(Run.id == run_id).scalar_subquery(),
                    Conversation.pula != pula,
                )
                .values(pula=pula)
            )
    return run_id


async def recover_stale_runs(
    database: Database, worker_id: str = "", wznowien: int = 0, aktywne: Collection[uuid.UUID] = ()
) -> int:
    """Zadania, których proces roboczy przestał działać: wracają do kolejki albo są przerwane.

    Przebieg „running” bez sygnału życia od ``STALE_AFTER`` należał do procesu, który padł.
    Wraca do kolejki i kontynuuje ten sam zapis sesji CLI — najwyżej ``wznowien`` razy,
    potem jest oznaczany jako przerwany. Przebiegi, które proces ``worker_id`` wciąż wykonuje
    (``aktywne``), są pomijane: spóźniony sygnał życia nie może skończyć się drugim wykonaniem.
    Własny przebieg, którego proces już nie wykonuje, wraca tak samo jak przebieg innego procesu.
    """
    stare = [Run.status == "running", Run.heartbeat_at < utcnow() - STALE_AFTER]
    if worker_id:
        stare.append(or_(Run.worker_id != worker_id, Run.id.not_in(list(aktywne))))
    async with database.session() as session:
        wznowione = await session.execute(
            update(Run)
            .where(*stare, Run.wznowienia < wznowien)
            .values(status="queued", worker_id="", heartbeat_at=utcnow(), wznowienia=Run.wznowienia + 1)
        )
        przerwane = await session.execute(
            update(Run)
            .where(*stare)
            .values(
                status="failed", error="Zadanie przerwane (restart procesu roboczego).", finished_at=utcnow()
            )
        )
        return (wznowione.rowcount or 0) + (przerwane.rowcount or 0)


async def zwolnij_sesje_bez_kredytow(settings: Settings, database: Database) -> int:
    """Kasuje stan pracy rozmów zatrzymanych z braku kredytów, gdy konta nie doładowano.

    Zatrzymana rozmowa czeka ``sesja_po_kredytach_h`` godzin: doładowanie i nowa wiadomość
    wznawiają pracę z pełnym kontekstem. Potem znika zapis sesji CLI; rozmowa, wiadomości
    i pliki zostają, a kolejna praca zaczyna się od streszczenia rozmowy. Zwraca liczbę
    rozmów, którym skasowano zapis.
    """
    granica = utcnow() - timedelta(hours=settings.sesja_po_kredytach_h)
    async with database.session() as session:
        zatrzymane = (
            await session.execute(
                select(Run.id, Run.conversation_id, Run.finished_at).where(
                    Run.powod_konca == "kredyty", Run.finished_at < granica
                )
            )
        ).all()
    skasowane = 0
    for run_id, conversation_id, finished_at in zatrzymane:
        async with database.session() as session:
            rozmowa = await session.get(Conversation, conversation_id)
            kontynuowana = await session.scalar(
                select(Run.id)
                .where(Run.conversation_id == conversation_id, Run.created_at > finished_at)
                .limit(1)
            )
        wynik = "kredyty_doladowane"
        if rozmowa is not None and kontynuowana is None:
            if (await kredyty.stan(settings, rozmowa.owner_id)).saldo < kredyty.PROG_ZLECENIA:
                if rozmowa.claude_session_id:
                    usun_zapis_sesji(settings.claude_profile_dir, rozmowa.claude_session_id)
                wynik = "kredyty_sesja_usunieta"
                skasowane += 1
        async with database.session() as session:
            await session.execute(update(Run).where(Run.id == run_id).values(powod_konca=wynik))
    return skasowane


class Worker:
    """Pętla pobierania zadań z ograniczeniem liczby równoległych przebiegów."""

    def __init__(self, settings: Settings, database: Database | None = None) -> None:
        self._settings = settings
        self._database = database or Database(
            settings.database_url, **parametry_puli(settings, ROLA_PROCES_ROBOCZY)
        )
        self._events = EventBus(settings.redis_url)
        self._runner = AgentRunner(settings, self._database, self._events)
        # Składnik losowy: po restarcie serwera nowy proces bywa z tym samym PID co poprzedni.
        self._worker_id = f"{socket.gethostname()}:{os.getpid()}:{uuid.uuid4().hex[:8]}"
        self._concurrency = max(1, settings.worker_concurrency)
        self._slots = asyncio.Semaphore(self._concurrency)
        self._stopping = asyncio.Event()
        self._tasks: set[asyncio.Task[None]] = set()
        #: Przebiegi, które ten proces wykonuje — odzyskiwanie ich nie rusza.
        self._wykonywane: set[uuid.UUID] = set()
        # Skrzynki w domenie Nexusa: bez ustawień serwera poczty ``krok`` nic nie robi.
        self._skrzynki = PracaSkrzynek(settings, self._database)

    @property
    def active(self) -> int:
        """Liczba trwających przebiegów."""
        return len(self._tasks)

    def stop(self) -> None:
        """Kończy pobieranie nowych zadań (bieżące są dokańczane w czasie ``worker_stop_grace_s``)."""
        self._stopping.set()

    def _sprawdz_programy_narzedzi(self) -> None:
        """Gotowość procesu: każdy program wołany przez narzędzia musi być na ścieżce usługi."""
        from nexus.doctor import check_programy_narzedzi

        wynik = check_programy_narzedzi()
        if wynik.ok:
            return
        if self._settings.worker_wymaga_programow:
            raise RuntimeError(f"Proces roboczy nie jest gotowy: {wynik.detail}")
        logger.error("Brakuje programów narzędzi (start mimo to): %s", wynik.detail)

    async def run(self) -> None:
        """Główna pętla procesu roboczego."""
        await self._database.wymagaj_aktualnego_schematu()
        self._sprawdz_programy_narzedzi()
        # Sprawdzenie bwrap i lista sekretów łańcucha w tle, zanim ruszą przebiegi (też wznowione).
        asyncio.get_running_loop().run_in_executor(None, piaskownica.przygotuj)
        recovered = await recover_stale_runs(self._database, self._worker_id, self._settings.run_resume_max)
        if recovered:
            logger.warning(
                "Zadania przerwane awarią procesu roboczego: %d (wznowione albo zamknięte).", recovered
            )
        logger.info(
            "Proces roboczy %s gotowy (CLI: %s, model: %s, równoległe przebiegi: %d, narzędzia: %d: %s)",
            self._worker_id,
            self._settings.claude_bin,
            self._settings.claude_model,
            self._concurrency,
            len(registry.agent_names()),
            ", ".join(registry.agent_names()),
        )
        last_recover = time.monotonic()
        poczta = asyncio.create_task(self._petla_poczty())
        metryki_stanu = asyncio.create_task(
            metryki.odswiezaj_stan(self._settings, self._database, self._stopping)
        )
        petle = petle_produkcyjne(self._settings)
        if PETLE_PRODUKCYJNE and not petle:
            logger.info(
                "Pętle tylko dla produkcji wyłączone (DANACO_NEXUS_1_LOOPS_PRODUCTION nie jest ustawione): "
                "%s",
                ", ".join(petla.nazwa for petla in PETLE_PRODUKCYJNE),
            )
        produkcyjne = [asyncio.create_task(self._petla_produkcyjna(petla)) for petla in petle]
        ostatnie_sprzatanie = 0.0
        sprzatanie: asyncio.Task[None] | None = None
        ostatnie_skrzynki = 0.0
        skrzynki: asyncio.Task[None] | None = None
        ostatnie_incognito = 0.0
        sprzatanie_incognito: asyncio.Task[None] | None = None
        # Powiadomienie o nowym zadaniu (Redis) budzi pętlę od razu; baza jest i tak
        # odpytywana co POLL_SECONDS (zadania z innych źródeł, brak Redisa).
        async with self._events.listener(QUEUE_CHANNEL) as wait:
            while not self._stopping.is_set():
                if time.monotonic() - last_recover >= RECOVER_EVERY_SECONDS:
                    # Zadania innych (zatrzymanych awaryjnie) procesów roboczych blokowałyby rozmowy.
                    last_recover = time.monotonic()
                    try:
                        recovered = await recover_stale_runs(
                            self._database,
                            self._worker_id,
                            self._settings.run_resume_max,
                            aktywne=set(self._wykonywane),
                        )
                        if recovered:
                            logger.warning(
                                "Zadania przerwane awarią procesu roboczego: %d (wznowione albo zamknięte).",
                                recovered,
                            )
                    except Exception:  # noqa: BLE001
                        logger.exception("Błąd odzyskiwania przerwanych zadań")
                # Sprzątanie idzie obok kolejki: pierwsze po wdrożeniu obejmuje dziesiątki kont
                # i każde pyta chmurę, a zadania agenta nie mogą w tym czasie stać.
                if time.monotonic() - ostatnie_sprzatanie >= SPRZATANIE_CO_SEKUND and (
                    sprzatanie is None or sprzatanie.done()
                ):
                    ostatnie_sprzatanie = time.monotonic()
                    sprzatanie = asyncio.create_task(self._sprzataj_przeterminowane())
                if time.monotonic() - ostatnie_skrzynki >= PRACA_CO_SEKUND and (
                    skrzynki is None or skrzynki.done()
                ):
                    ostatnie_skrzynki = time.monotonic()
                    skrzynki = asyncio.create_task(self._praca_skrzynek())
                if time.monotonic() - ostatnie_incognito >= SPRZATANIE_INCOGNITO_CO_SEKUND and (
                    sprzatanie_incognito is None or sprzatanie_incognito.done()
                ):
                    ostatnie_incognito = time.monotonic()
                    sprzatanie_incognito = asyncio.create_task(self._sprzataj_incognito())
                if not await self._acquire_slot():
                    continue
                run_id = None
                try:
                    run_id = await claim_next(
                        self._database,
                        self._worker_id,
                        pula=self._settings.pula_robocza,
                        waga_priorytetu_s=self._settings.kolejka_waga_priorytetu_s,
                        przejecie_s=self._settings.pula_przejecie_s,
                    )
                except Exception:  # noqa: BLE001 - chwilowa niedostępność bazy nie zatrzymuje procesu
                    logger.exception("Błąd pobierania zadania z kolejki")
                if run_id is None:
                    self._slots.release()
                    await wait(POLL_SECONDS)
                    continue
                task = asyncio.create_task(self._execute(run_id))
                self._tasks.add(task)
                task.add_done_callback(self._tasks.discard)
        # Wysyłka poczty kończy bieżącą wiadomość (reszta paczki wraca do kolejki) — przerwana
        # w połowie wyszłaby drugi raz po odzyskaniu zawieszonych wierszy.
        with contextlib.suppress(TimeoutError, asyncio.CancelledError):
            await asyncio.wait_for(poczta, max(1, self._settings.worker_stop_grace_s))
        with contextlib.suppress(TimeoutError, asyncio.CancelledError):
            await asyncio.wait_for(metryki_stanu, max(1, self._settings.worker_stop_grace_s))
        # Pętla produkcyjna kończy bieżący krok tak jak poczta: przerwana w połowie zostawiłaby
        # wpis w stanie przejściowym, który i tak wróci przy następnym przebiegu.
        for zadanie in produkcyjne:
            with contextlib.suppress(TimeoutError, asyncio.CancelledError):
                await asyncio.wait_for(zadanie, max(1, self._settings.worker_stop_grace_s))
        # Sprzątanie przerwane w połowie wraca przy następnym starcie — nic nie ginie, a baza
        # nie może zostać zamknięta pod pracującym zadaniem.
        for zadanie in (sprzatanie, skrzynki, sprzatanie_incognito):
            if zadanie is not None and not zadanie.done():
                zadanie.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await zadanie
        await self._drain()
        await self._events.close()
        await self._database.close()

    async def _sprzataj_przeterminowane(self) -> None:
        try:
            usuniete = await sprzataj_przeterminowane(self._database)
            if any(usuniete.values()):
                logger.info("Sprzątanie przeterminowanych wpisów: %s", usuniete)
        except Exception:  # noqa: BLE001 - sprzątanie nie może zatrzymać procesu roboczego
            logger.exception("Błąd sprzątania przeterminowanych wpisów")
        try:
            miniatury = await usun_osierocone_miniatury(self._settings, self._database)
            if miniatury:
                logger.info("Usunięto miniatury plików, których już nie ma: %d", miniatury)
        except Exception:  # noqa: BLE001 - sprzątanie nie może zatrzymać procesu roboczego
            logger.exception("Błąd sprzątania miniatur usuniętych plików")
        try:
            hasla = await oidc_chmura.cofnij_oznaczone(self._settings, self._database)
            if any(hasla.values()):
                logger.info("Hasła aplikacji chmury Nexus One: %s", hasla)
        except Exception:  # noqa: BLE001 - sprzątanie nie może zatrzymać procesu roboczego
            logger.exception("Błąd usuwania haseł aplikacji chmury Nexus One")
        try:
            skasowane = await zwolnij_sesje_bez_kredytow(self._settings, self._database)
            if skasowane:
                logger.info("Skasowano stan pracy %d rozmów bez doładowania kredytów", skasowane)
        except Exception:  # noqa: BLE001 - sprzątanie nie może zatrzymać procesu roboczego
            logger.exception("Błąd kasowania stanu pracy rozmów bez kredytów")

    async def _sprzataj_incognito(self) -> None:
        try:
            usuniete = await incognito.sprzataj_bezczynne(self._settings, self._database)
            if usuniete:
                logger.info("Usunięto bezczynne rozmowy incognito: %d", usuniete)
        except Exception:  # noqa: BLE001 - sprzątanie nie może zatrzymać procesu roboczego
            logger.exception("Błąd sprzątania rozmów incognito")

    async def _petla_poczty(self) -> None:
        while not self._stopping.is_set():
            try:
                wynik = await kolejka_poczty.wyslij_oczekujace(
                    self._settings, self._database, zatrzymaj=self._stopping
                )
                if wynik:
                    logger.info("Kolejka poczty: %s", wynik)
            except Exception:  # noqa: BLE001 - awaria poczty nie może zatrzymać procesu roboczego
                logger.exception("Błąd wysyłki kolejki poczty")
            with contextlib.suppress(TimeoutError):
                await asyncio.wait_for(self._stopping.wait(), KOLEJKA_POCZTY_CO_SEKUND)

    async def _petla_produkcyjna(self, petla: PetlaProdukcyjna) -> None:
        logger.info("Pętla tylko dla produkcji: %s (co %.0f s)", petla.nazwa, petla.co_sekund)
        while not self._stopping.is_set():
            try:
                await petla.krok(self._settings, self._database)
            except Exception:  # noqa: BLE001 - błąd pętli nie może zatrzymać procesu roboczego
                logger.exception("Błąd pętli „%s”", petla.nazwa)
            with contextlib.suppress(TimeoutError):
                await asyncio.wait_for(self._stopping.wait(), petla.co_sekund)

    async def _praca_skrzynek(self) -> None:
        try:
            await self._skrzynki.krok()
        except Exception:  # noqa: BLE001 - uzgodnienie skrzynek nie może zatrzymać procesu roboczego
            logger.exception("Błąd uzgodnienia skrzynek pocztowych")

    async def _acquire_slot(self) -> bool:
        """Czeka na wolne miejsce; ``False``, gdy w międzyczasie zażądano zatrzymania."""
        acquire = asyncio.create_task(self._slots.acquire())
        stopping = asyncio.create_task(self._stopping.wait())
        done, _ = await asyncio.wait({acquire, stopping}, return_when=asyncio.FIRST_COMPLETED)
        stopping.cancel()
        if acquire in done:
            if self._stopping.is_set():
                self._slots.release()
                return False
            return True
        acquire.cancel()
        return False

    async def _drain(self) -> None:
        """Dokańcza bieżące przebiegi; po czasie ``worker_stop_grace_s`` przerywa pozostałe."""
        if not self._tasks:
            return
        logger.info("Oczekiwanie na zakończenie %d zadań…", len(self._tasks))
        _, pending = await asyncio.wait(set(self._tasks), timeout=max(0, self._settings.worker_stop_grace_s))
        if pending:
            logger.warning("Przerywanie %d niezakończonych zadań.", len(pending))
            self._runner.interrupt_all()
            await asyncio.gather(*pending, return_exceptions=True)

    async def _execute(self, run_id: uuid.UUID) -> None:
        self._wykonywane.add(run_id)
        try:
            with kontekst_dziennika(run_id=run_id):
                logger.info(
                    "Start przebiegu %s (trwające: %d/%d)", run_id, len(self._tasks), self._concurrency
                )
                await self._runner.execute(run_id)
        except Exception:  # noqa: BLE001 - przebieg nie może zostać w stanie „running” do restartu
            logger.exception("Przebieg %s przerwany błędem poza obsługą przebiegu", run_id)
            self._runner.zapomnij_koszt(run_id)
            await self._zamknij_porzucony(run_id)
        finally:
            self._wykonywane.discard(run_id)
            self._slots.release()

    async def _zamknij_porzucony(self, run_id: uuid.UUID) -> None:
        """Przebieg przerwany wyjątkiem poza obsługą w ``AgentRunner.execute`` kończy się błędem.

        Gdy i ten zapis się nie uda, przebieg zamknie ``recover_stale_runs`` po ``STALE_AFTER``.
        """
        komunikat = (
            "Coś poszło nie tak po naszej stronie — zadanie nie zostało wykonane. "
            f"Spróbuj jeszcze raz; jeśli wróci, podaj przy zgłoszeniu numer {str(run_id)[:8]}."
        )
        try:
            async with self._database.session() as session:
                zamkniete = await session.execute(
                    update(Run)
                    .where(Run.id == run_id, Run.status == "running", Run.worker_id == self._worker_id)
                    .values(status="failed", error=komunikat, finished_at=utcnow())
                )
                if zamkniete.rowcount:
                    session.add(RunEvent(run_id=run_id, type="run.failed", data={"error": komunikat}))
            if zamkniete.rowcount:
                await self._events.notify(run_id)
        except Exception:  # noqa: BLE001 - przebieg zamknie odzyskiwanie przerwanych zadań
            logger.exception("Nie udało się zamknąć przebiegu %s po błędzie", run_id)


async def main() -> None:
    """Uruchamia proces roboczy z obsługą sygnałów zakończenia."""
    settings = get_settings()
    configure_logging(settings.logi_dir, "worker", json_format=settings.dziennik_json)
    slady.skonfiguruj(settings, "worker")
    metryki.uruchom_serwer(settings, "worker")
    worker = Worker(settings)
    loop = asyncio.get_running_loop()
    for signum in (signal.SIGTERM, signal.SIGINT):
        try:
            loop.add_signal_handler(signum, worker.stop)
        except NotImplementedError:
            pass
    await worker.run()


if __name__ == "__main__":
    asyncio.run(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
