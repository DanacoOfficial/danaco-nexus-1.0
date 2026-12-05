# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_pitfalls.py
# Responsibility:   Implements test_pitfalls.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pułap kredytów jednego zadania według krotności pracy agenta z planu Nexus Home."""

from __future__ import annotations

import asyncio
import uuid
from pathlib import Path

import pytest
from home_mock import AtrapaHome
from test_agent import prepare

from nexus.agent.runner import AgentRunner, run_timeout_minutes
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, Run
from nexus.payments import pitfalls as pulapy

# --- pułap kredytów jednego zadania -------------------------------------------------------


def test_odczyt_pulapow_z_ustawien() -> None:
    assert pulapy.odczytaj_pulapy("osobisty=300, probny=600;pro=4000,*=9000") == {
        "osobisty": 300,
        "probny": 600,
        "pro": 4000,
        "*": 9000,
    }
    assert pulapy.odczytaj_pulapy("") == {} and pulapy.odczytaj_pulapy("pro=duzo") == {}
    assert pulapy.pulap_dla({"pro": 10, "*": 5}, "grupa") == 5
    assert pulapy.pulap_dla({"pro": 10}, "grupa") == 0


async def test_pulap_wedlug_krotnosci_planu(home: AtrapaHome, tmp_path: Path) -> None:
    """Podstawa („osobisty”) razy krotność pracy agenta z Home; bez krotności — klucz planu."""
    database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'p.db').as_posix()}")
    await database.create_schema()
    premium = home.konto(plan="premium", krotnosc_agenta=1).sub
    professional = home.konto(plan="professional", krotnosc_agenta=5).sub
    ultra = home.konto(plan="ultra", krotnosc_agenta=20).sub
    bez_planu = home.bez_planu().sub
    sprzed_umowy = home.konto(plan="pro", uslugi=None, krotnosc_agenta=None).sub
    ustawienia = Settings(pulap_przebiegu="osobisty=30,probny=10,pro=70")
    try:
        assert await pulapy.pulap_przebiegu(ustawienia, database, premium) == 30
        assert await pulapy.pulap_przebiegu(ustawienia, database, professional) == 150
        assert await pulapy.pulap_przebiegu(ustawienia, database, ultra) == 600
        assert await pulapy.pulap_przebiegu(ustawienia, database, bez_planu) == 10
        assert await pulapy.pulap_przebiegu(ustawienia, database, sprzed_umowy) == 70
        assert await pulapy.pulap_przebiegu(ustawienia, database, ADMIN_OWNER) == 0
        assert await pulapy.pulap_przebiegu(Settings(pulap_przebiegu=""), database, ultra) == 0
        assert await pulapy.klucz_planu(ustawienia, bez_planu) == "probny"
        assert await pulapy.klucz_planu(ustawienia, ADMIN_OWNER) == ""
    finally:
        await database.close()


async def test_straznik_zatrzymuje_po_pulapie_przebiegu(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, home: AtrapaHome
) -> None:
    """Duże saldo, mały pułap planu: zadanie staje z powodem „pulap”, a nie po zużyciu salda.

    Strażnik zatrzymywał pracę dopiero przy wyczerpanym saldzie — jedno zadanie mogło zużyć
    cały przydział okresu. Naliczone jest to, co zadanie zdążyło zużyć.
    """
    settings, database, _conversation_id, run_id, _file_id, _log = await prepare(
        tmp_path, monkeypatch, "zuzycie"
    )
    wlasciciel = home.konto(saldo=10_000, przydzielone=10_000)
    settings = settings.model_copy(
        update={"run_check_s": 0.2, "pulap_przebiegu": "pro=50,*=100000", "admin_sub": str(wlasciciel.sub)}
    )

    async def plan_pro(_settings: Settings, _owner: uuid.UUID) -> str:
        return "pro"

    # Atrapa CLI pracuje poza piaskownicą, więc zadanie należy do właściciela instalacji (jego konto
    # Home to ``DANACO_NEXUS_1_ADMIN_SUB``) — plan ustawiamy wprost (klucze kont sprawdza test wyżej).
    monkeypatch.setattr(pulapy, "klucz_planu", plan_pro)
    await asyncio.wait_for(AgentRunner(settings, database).execute(run_id), 30)
    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "failed" and run.powod_konca == "pulap"
    assert "górną granicę pracy jednego zadania" in run.error
    assert wlasciciel.saldo == 10_000 - 100
    assert [obciazenie["kredyty"] for obciazenie in home.obciazenia] == [100]
    await database.close()


def test_limit_czasu_zadania_wedlug_trybu() -> None:
    ustawienia = Settings(run_timeout_minutes=120, run_timeout_research_minutes=360)
    assert run_timeout_minutes(ustawienia, "chat") == 120
    assert run_timeout_minutes(ustawienia, "research") == 360


def test_pulapy_w_diagnostyce() -> None:
    from nexus.checks.pitfalls import check_pulapy

    bez = check_pulapy(Settings(pulap_przebiegu=""))
    assert bez.ok and bez.ostrzezenie and "bez pułapu" in bez.detail
    z = check_pulapy(Settings(pulap_przebiegu="osobisty=300,probny=100"))
    assert z.ok and not z.ostrzezenie
    assert "osobisty=300" in z.detail and "probny=100" in z.detail

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
