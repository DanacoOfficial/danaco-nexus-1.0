"""Rejestr zadań modułów twórczych: miejsce zwalniają zadania zakończone, bez limitu na konto."""

from __future__ import annotations

import asyncio
import uuid
from typing import Any

import pytest

from nexus.tworczy import zadania
from nexus.tworczy.zadania import Job, JobRegistry


async def test_trwajace_najstarsze_zadanie_nie_blokuje_rejestru(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(zadania, "MAX_JOBS", 3)
    rejestr = JobRegistry()
    zwolnij = asyncio.Event()

    async def dluga(_zadanie: Job) -> dict[str, Any]:
        await zwolnij.wait()
        return {}

    async def krotka(_zadanie: Job) -> dict[str, Any]:
        return {}

    rejestr.start("upscale_image", dluga, uuid.uuid4())
    zakonczone = [rejestr.start("remove_background", krotka, uuid.uuid4()) for _ in range(2)]
    await asyncio.gather(*(zadanie.task for zadanie in zakonczone if zadanie.task is not None))
    nowe = rejestr.start("remove_background", krotka, uuid.uuid4())
    assert nowe.status == "running"
    zwolnij.set()
    await rejestr.close()


async def test_jedno_konto_moze_prowadzic_wiele_zadan_naraz() -> None:
    rejestr = JobRegistry()
    zwolnij = asyncio.Event()

    async def praca(_zadanie: Job) -> dict[str, Any]:
        await zwolnij.wait()
        return {}

    konto = uuid.uuid4()
    trwajace = [rejestr.start("upscale_image", praca, konto) for _ in range(10)]
    assert all(zadanie.status == "running" for zadanie in trwajace)
    zwolnij.set()
    await rejestr.close()
