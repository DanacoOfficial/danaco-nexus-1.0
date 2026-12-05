# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_queue_tasks.py
# Responsibility:   Implements test_queue_tasks.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka zadań od strony klienta: miejsce zadania w kolejce i czas oczekiwania na start."""

from __future__ import annotations

import asyncio
import uuid
from datetime import timedelta
from pathlib import Path

from fastapi.testclient import TestClient
from test_api import HEADERS, client, login, przygotuj_baze, settings  # noqa: F401

from nexus import queue_tasks as kolejka_zadan
from nexus.checks.waiting import check_oczekiwanie
from nexus.config import Settings
from nexus.db import Conversation, Database, Run, utcnow


def _baza(tmp_path: Path) -> Settings:
    adres = f"sqlite+aiosqlite:///{(tmp_path / 'k.db').as_posix()}"
    return Settings(data_dir=tmp_path / "dane", database_url=adres)


def test_pozycja_i_czas_oczekiwania(tmp_path: Path) -> None:
    ustawienia = _baza(tmp_path)

    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        teraz = utcnow()
        rozmowy = [Conversation(id=uuid.uuid4(), owner_id=uuid.uuid4(), title=f"R{i}") for i in range(4)]
        trwajacy = Run(
            conversation_id=rozmowy[0].id,
            status="running",
            created_at=teraz - timedelta(minutes=5),
            started_at=teraz - timedelta(minutes=5) + timedelta(seconds=7),
        )
        czekajace = [
            Run(
                conversation_id=rozmowy[i + 1].id,
                status="queued",
                created_at=teraz - timedelta(seconds=30 - i),
            )
            for i in range(3)
        ]
        async with database.session() as session:
            session.add_all([*rozmowy, trwajacy, *czekajace])

        assert [await kolejka_zadan.pozycja(database, run) for run in czekajace] == [1, 2, 3]
        assert await kolejka_zadan.pozycja(database, trwajacy) is None
        assert kolejka_zadan.oczekiwanie_s(trwajacy) == 7.0
        assert kolejka_zadan.oczekiwanie_s(czekajace[0]) is None
        await database.close()

    asyncio.run(run())


def test_pozycja_pomija_rozmowy_z_trwajacym_przebiegiem(tmp_path: Path) -> None:
    """Zadanie rozmowy, w której trwa praca, nie stoi przed nikim i samo nie ma miejsca w kolejce."""
    ustawienia = _baza(tmp_path)

    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        teraz = utcnow()
        zajeta = Conversation(id=uuid.uuid4(), owner_id=uuid.uuid4(), title="Zajęta")
        wolna = Conversation(id=uuid.uuid4(), owner_id=uuid.uuid4(), title="Wolna")
        trwajacy = Run(conversation_id=zajeta.id, status="running", created_at=teraz - timedelta(minutes=3))
        czeka_w_zajetej = Run(
            conversation_id=zajeta.id, status="queued", created_at=teraz - timedelta(minutes=2)
        )
        czeka_w_wolnej = Run(
            conversation_id=wolna.id, status="queued", created_at=teraz - timedelta(minutes=1)
        )
        async with database.session() as session:
            session.add_all([zajeta, wolna, trwajacy, czeka_w_zajetej, czeka_w_wolnej])
        try:
            assert await kolejka_zadan.pozycja(database, czeka_w_wolnej) == 1
            assert await kolejka_zadan.pozycja(database, czeka_w_zajetej) is None
        finally:
            await database.close()

    asyncio.run(run())


def test_statystyka_oczekiwania_i_diagnostyka(tmp_path: Path) -> None:
    """Mediana i p90 z przebiegów, które ruszyły w ostatniej dobie; p90 ponad cel — ostrzeżenie."""
    ustawienia = _baza(tmp_path)

    async def przygotuj(czekania: list[int]) -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        teraz = utcnow()
        rozmowa = Conversation(id=uuid.uuid4(), owner_id=uuid.uuid4(), title="Rozmowa")
        przebiegi = [
            Run(
                conversation_id=rozmowa.id,
                status="completed",
                created_at=teraz - timedelta(hours=1, seconds=sekundy),
                started_at=teraz - timedelta(hours=1),
            )
            for sekundy in czekania
        ]
        # Przebieg sprzed doby nie wchodzi do statystyki.
        przebiegi.append(
            Run(
                conversation_id=rozmowa.id,
                status="completed",
                created_at=teraz - timedelta(days=2, hours=1),
                started_at=teraz - timedelta(days=2),
            )
        )
        async with database.session() as session:
            session.add(rozmowa)
            await session.flush()
            session.add_all(przebiegi)
        await database.close()

    async def statystyka() -> dict[str, object]:
        database = Database(ustawienia.database_url)
        try:
            return await kolejka_zadan.statystyka_oczekiwania(database)
        finally:
            await database.close()

    asyncio.run(przygotuj(list(range(10))))
    assert asyncio.run(statystyka()) == {"n": 10, "mediana_s": 4.0, "p90_s": 8.0}
    wynik = asyncio.run(check_oczekiwanie(ustawienia))
    assert wynik.ok and not wynik.ostrzezenie and "p90 8 s" in wynik.detail

    asyncio.run(przygotuj([300] * 10))
    wynik = asyncio.run(check_oczekiwanie(ustawienia))
    assert wynik.ok and wynik.ostrzezenie and "ponad cel 60 s" in wynik.detail


def test_stan_zadania_podaje_miejsce_w_kolejce(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    przygotuj_baze(settings)
    login(client)
    rozmowa = client.post("/api/conversations", json={}, headers=HEADERS).json()
    wyslana = client.post(
        f"/api/conversations/{rozmowa['id']}/messages", json={"text": "Zrób zestawienie"}, headers=HEADERS
    )
    assert wyslana.status_code == 202, wyslana.text

    stan = client.get(f"/api/runs/{wyslana.json()['run_id']}").json()

    assert (stan["status"], stan["pozycja"], stan["oczekiwanie_s"]) == ("queued", 1, None)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
