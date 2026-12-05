# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/queue_tasks.py
# Responsibility:   Implements queue_tasks.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka zadań agenta: priorytety, ponowienia, zadania martwe, widok kolejki i pozycja zadania.

Plany obiecują 4–8 zadań naraz na konto, a proces roboczy ma wspólną liczbę miejsc dla
wszystkich (``DANACO_NEXUS_1_WORKER_CONCURRENCY``). Gdy miejsca są zajęte, zadanie czeka w stanie
``queued``. Kolejność podejmowania ustala ``worker.CLAIM_SQL``: priorytet zadania skraca jego
„wirtualny wiek” o ``kolejka_waga_priorytetu_s`` sekund za punkt, więc zadanie głosowe wyprzedza
długie badanie, a badanie nie czeka w nieskończoność.

Czas oczekiwania to różnica ``started_at - created_at`` przebiegu: ``started_at`` ustawia
proces roboczy przy pierwszym podjęciu zadania, więc wartość jest zapisana dla każdego przebiegu.
"""

from __future__ import annotations

import math
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.orm import aliased

from nexus.config import Settings
from nexus.db import Conversation, Database, Run, utcnow

#: Cel z planu lejka: 90% zadań rusza w ciągu minuty.
CEL_P90_S = 60.0

RODZAJ_PRZEJSCIOWY = "przejsciowy"
RODZAJ_MODEL = "model"
RODZAJ_ZLECENIE = "zlecenie"
RODZAJ_WEWNETRZNY = "wewnetrzny"
#: Klucz priorytetu rozmowy głosowej w ``Settings.kolejka_priorytety``.
KLUCZ_PRIORYTETU_GLOSU = "glos"
PRIORYTET_DOMYSLNY = 0


def oczekiwanie_s(run: Run) -> float | None:
    """Ile sekund zadanie czekało na start (``None``, dopóki nie ruszyło)."""
    if run.started_at is None or run.created_at is None:
        return None
    return max(0.0, (run.started_at - run.created_at).total_seconds())


def _pary(tekst: str) -> dict[str, int]:
    wynik: dict[str, int] = {}
    for fragment in tekst.split(","):
        klucz, rozdzielnik, wartosc = fragment.partition("=")
        if rozdzielnik:
            wynik[klucz.strip()] = int(wartosc)
    return wynik


def priorytet_przebiegu(settings: Settings, tryb: str, glos: bool) -> int:
    """Priorytet nowego przebiegu: rozmowa głosowa ma własną wartość, reszta zależy od trybu rozmowy."""
    priorytety = _pary(settings.kolejka_priorytety)
    if glos and KLUCZ_PRIORYTETU_GLOSU in priorytety:
        return priorytety[KLUCZ_PRIORYTETU_GLOSU]
    return priorytety.get(tryb, PRIORYTET_DOMYSLNY)


def opoznienie_ponowienia(settings: Settings, proby: int) -> timedelta:
    """Opóźnienie przed kolejną próbą: podwajane z każdą, do ``ponowienie_opoznienie_max_s``."""
    sekundy = settings.ponowienie_opoznienie_s * 2 ** max(proby, 0)
    return timedelta(seconds=min(sekundy, settings.ponowienie_opoznienie_max_s))


def mozna_ponowic(settings: Settings, run: Run) -> bool:
    """Czy przebieg z błędem przejściowym ma jeszcze próby i miejsce w limicie wznowień."""
    return run.proby < settings.ponowienia_max and run.wznowienia < settings.run_resume_max


async def pozycja(database: Database, run: Run, waga_priorytetu_s: float = 0.0) -> int | None:
    """Miejsce zadania w kolejce (1 — następne do podjęcia); ``None`` poza stanem ``queued``.

    Liczą się te same zadania, które proces roboczy może podjąć (``worker.CLAIM_SQL``): zadanie
    rozmowy z trwającym przebiegiem czeka na jego koniec, więc nie stoi przed nikim, a samo
    nie ma miejsca w kolejce (``None``), dopóki praca w jego rozmowie trwa. Kolejność wynika
    z wirtualnego wieku (wiek pomniejszony o priorytet razy waga), tak jak przy podejmowaniu.
    """
    if run.status != "queued":
        return None
    trwajacy = aliased(Run)

    def zablokowana(rozmowa: Any) -> Any:
        return (
            select(trwajacy.id)
            .where(trwajacy.conversation_id == rozmowa, trwajacy.status == "running")
            .exists()
        )

    def klucz(utworzone: datetime, priorytet: int) -> float:
        return utworzone.timestamp() - priorytet * waga_priorytetu_s

    async with database.session() as session:
        if await session.scalar(select(zablokowana(run.conversation_id))):
            return None
        czekajace = (
            await session.execute(
                select(Run.created_at, Run.priorytet).where(
                    Run.status == "queued",
                    Run.id != run.id,
                    or_(Run.nastepna_proba_at.is_(None), Run.nastepna_proba_at <= utcnow()),
                    ~zablokowana(Run.conversation_id),
                )
            )
        ).all()
    wlasny = klucz(run.created_at, run.priorytet or 0)
    przed = sum(1 for utworzone, priorytet in czekajace if klucz(utworzone, priorytet or 0) < wlasny)
    return przed + 1


def _percentyl(wartosci: list[float], udzial: float) -> float:
    """Percentyl metodą najbliższej rangi (bez interpolacji) — dla listy posortowanej."""
    indeks = max(0, min(len(wartosci) - 1, math.ceil(udzial * len(wartosci)) - 1))
    return wartosci[indeks]


async def statystyka_oczekiwania(database: Database, okres: timedelta = timedelta(days=1)) -> dict[str, Any]:
    """Mediana i p90 czasu oczekiwania przebiegów, które ruszyły w ``okres`` wstecz."""
    od: datetime = utcnow() - okres
    async with database.session() as session:
        wiersze = (
            await session.execute(
                select(Run.created_at, Run.started_at).where(
                    Run.started_at.is_not(None), Run.started_at >= od
                )
            )
        ).all()
    czasy = sorted(
        max(0.0, (start - utworzone).total_seconds()) for utworzone, start in wiersze if utworzone and start
    )
    if not czasy:
        return {"n": 0, "mediana_s": None, "p90_s": None}
    return {"n": len(czasy), "mediana_s": _percentyl(czasy, 0.5), "p90_s": _percentyl(czasy, 0.9)}


@dataclass(frozen=True, slots=True)
class MigawkaKolejki:
    """Stan całej kolejki: głębokość i wiek gotowych do podjęcia zadań, podział i zadania martwe."""

    glebokosc: int
    najstarsze_s: float
    opoznione: int
    martwe: int
    martwe_doba: int
    wedlug_priorytetu: dict[int, int] = field(default_factory=dict)
    wedlug_puli: dict[str, int] = field(default_factory=dict)

    def jako_slownik(self) -> dict[str, Any]:
        return {
            "glebokosc": self.glebokosc,
            "najstarsze_s": round(self.najstarsze_s, 1),
            "opoznione": self.opoznione,
            "martwe": self.martwe,
            "martwe_doba": self.martwe_doba,
            "wedlug_priorytetu": {str(klucz): liczba for klucz, liczba in self.wedlug_priorytetu.items()},
            "wedlug_puli": self.wedlug_puli,
        }


async def migawka_kolejki(database: Database) -> MigawkaKolejki:
    """Odczyt kolejki: zadania czekające na ponowienie (``nastepna_proba_at`` w przyszłości) są osobno."""
    teraz = utcnow()
    gotowe = and_(
        Run.status == "queued", or_(Run.nastepna_proba_at.is_(None), Run.nastepna_proba_at <= teraz)
    )
    async with database.session() as session:
        glebokosc, najstarsze = (
            await session.execute(select(func.count(), func.min(Run.created_at)).where(gotowe))
        ).one()
        opoznione = await session.scalar(
            select(func.count()).select_from(Run).where(Run.status == "queued", Run.nastepna_proba_at > teraz)
        )
        priorytety = (
            await session.execute(select(Run.priorytet, func.count()).where(gotowe).group_by(Run.priorytet))
        ).tuples()
        wedlug_priorytetu = {int(priorytet): int(liczba) for priorytet, liczba in priorytety}
        pule = (
            await session.execute(
                select(Conversation.pula, func.count())
                .select_from(Run)
                .join(Conversation, Conversation.id == Run.conversation_id)
                .where(gotowe)
                .group_by(Conversation.pula)
            )
        ).tuples()
        wedlug_puli = {str(pula): int(liczba) for pula, liczba in pule}
        martwe = await session.scalar(select(func.count()).select_from(Run).where(Run.martwe_at.is_not(None)))
        martwe_doba = await session.scalar(
            select(func.count())
            .select_from(Run)
            .where(Run.martwe_at.is_not(None), Run.martwe_at > teraz - timedelta(days=1))
        )
    return MigawkaKolejki(
        glebokosc=glebokosc or 0,
        najstarsze_s=(teraz - najstarsze).total_seconds() if najstarsze is not None else 0.0,
        opoznione=opoznione or 0,
        martwe=martwe or 0,
        martwe_doba=martwe_doba or 0,
        wedlug_priorytetu=wedlug_priorytetu,
        wedlug_puli=wedlug_puli,
    )


async def zadania_martwe(database: Database, limit: int = 50) -> list[Run]:
    """Przebiegi z kolejki zadań martwych, od ostatnio zakończonych."""
    async with database.session() as session:
        return list(
            (
                await session.scalars(
                    select(Run).where(Run.martwe_at.is_not(None)).order_by(Run.martwe_at.desc()).limit(limit)
                )
            ).all()
        )


async def ponow_martwe(database: Database, run_id: uuid.UUID) -> bool:
    """Zadanie martwe wraca do kolejki z nowym zestawem prób; ``False``, gdy nie jest martwe.

    Przebieg zostaje przy tej samej sesji CLI (``wznowienia`` ≥ 1), więc kontynuuje pracę
    poleceniem wznowienia zamiast powtarzać treść zlecenia.
    """
    async with database.session() as session:
        wynik = await session.execute(
            update(Run)
            .where(Run.id == run_id, Run.martwe_at.is_not(None), Run.status == "failed")
            .values(
                status="queued",
                error="",
                finished_at=None,
                martwe_at=None,
                rodzaj_bledu=None,
                proby=0,
                nastepna_proba_at=None,
                worker_id="",
                heartbeat_at=utcnow(),
                wznowienia=func.greatest(Run.wznowienia, 1)
                if database.engine.dialect.name == "postgresql"
                else func.max(Run.wznowienia, 1),
            )
        )
    return bool(wynik.rowcount)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
