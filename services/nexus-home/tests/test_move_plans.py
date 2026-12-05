# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_move_plans.py
# Responsibility:   Implements test_move_plans.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Przejście bazy na plany platformy z 07.10.2026: ``nexus-home-cli plany-platformy``."""

from __future__ import annotations

import asyncio
import uuid
from pathlib import Path

import pytest
from sqlalchemy import inspect, select, text

from nexus_home import cli
from nexus_home.config import get_settings
from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser
from nexus_home.move_plans import przenies_plany
from nexus_home.payments.credits import RuchKredytow, SaldoKredytow
from nexus_home.payments.model import Subskrypcja
from nexus_home.payments.plans import obecny_kod

GOSC = "probny-1@goscie.danaco-nexus.local"
GOSC_Z_PLATNOSCIA = "probny-2@goscie.danaco-nexus.local"


async def _przygotuj(adres: str) -> None:
    """Baza sprzed zmiany planów: dawne plany, okres próbny, konta gości, grupy i kolumna miejsc."""
    baza = Database(adres)
    await baza.create_schema()
    konta = {
        "osobisty@example.com": ("osobisty", "aktywna", "start"),
        "pro@example.com": ("pro", "zalegla", "pro"),
        "grupa@example.com": ("zespol", "aktywna", "zespol"),
        "probna@example.com": ("osobisty", "probna", "start"),
        "wlasciciel@example.com": ("bez_limitu", "aktywna", "start"),
    }
    async with baza.session() as session:
        for email, (plan, status, plan_konta) in konta.items():
            konto = PortalUser(email=email, password_hash="x", plan=plan_konta)
            session.add(konto)
            await session.flush()
            session.add(Subskrypcja(uzytkownik=str(konto.id), plan_kod=plan, status=status))
        gosc = PortalUser(email=GOSC, password_hash="x", plan="probny")
        z_platnoscia = PortalUser(email=GOSC_Z_PLATNOSCIA, password_hash="x", plan="probny")
        session.add_all([gosc, z_platnoscia])
        await session.flush()
        session.add_all(
            [
                SaldoKredytow(owner_id=gosc.id, saldo=300, przydzielone=300, zuzyte=0),
                RuchKredytow(owner_id=gosc.id, zmiana=300, saldo_po=300, powod="start"),
                Subskrypcja(uzytkownik=str(z_platnoscia.id), plan_kod="osobisty", stripe_customer_id="cus_1"),
            ]
        )
    async with baza.engine.begin() as polaczenie:
        await polaczenie.execute(
            text("ALTER TABLE platnosci_subskrypcje ADD COLUMN miejsca INTEGER DEFAULT 1")
        )
        await polaczenie.execute(text("CREATE TABLE grupy (id VARCHAR(36) PRIMARY KEY, nazwa VARCHAR(120))"))
        await polaczenie.execute(text("CREATE TABLE grupy_czlonkowie (id VARCHAR(36) PRIMARY KEY)"))
        await polaczenie.execute(text("CREATE TABLE grupy_zaproszenia (token_hash VARCHAR(64) PRIMARY KEY)"))
        await polaczenie.execute(text("INSERT INTO grupy VALUES ('g1', 'Biuro')"))
        await polaczenie.execute(text("INSERT INTO grupy_czlonkowie VALUES ('c1'), ('c2')"))
    await baza.close()


async def _stan(adres: str) -> dict[str, object]:
    baza = Database(adres)
    try:
        async with baza.session() as session:
            konta = {k.id: k for k in (await session.scalars(select(PortalUser))).all()}
            plany = {
                konta[uuid.UUID(s.uzytkownik)].email: (s.plan_kod, s.status)
                for s in (await session.scalars(select(Subskrypcja))).all()
            }
            ruchy = len((await session.scalars(select(RuchKredytow))).all())
        async with baza.engine.connect() as polaczenie:
            tabele = await polaczenie.run_sync(lambda p: set(inspect(p).get_table_names()))
            kolumny = await polaczenie.run_sync(
                lambda p: {k["name"] for k in inspect(p).get_columns("platnosci_subskrypcje")}
            )
    finally:
        await baza.close()
    return {
        "plany": plany,
        "plany_kont": {k.email: k.plan for k in konta.values()},
        "ruchy": ruchy,
        "grupy": sorted(t for t in tabele if t.startswith("grupy")),
        "miejsca": "miejsca" in kolumny,
    }


def _uruchom(adres: str, wykonaj: bool):  # type: ignore[no-untyped-def]
    async def run():  # type: ignore[no-untyped-def]
        baza = Database(adres)
        try:
            return await przenies_plany(baza, wykonaj)
        finally:
            await baza.close()

    return asyncio.run(run())


@pytest.fixture
def adres(tmp_path: Path) -> str:
    wynik = f"sqlite+aiosqlite:///{(tmp_path / 'nexus-home.db').as_posix()}"
    asyncio.run(_przygotuj(wynik))
    return wynik


def test_tryb_probny_niczego_nie_zmienia(adres: str) -> None:
    przed = asyncio.run(_stan(adres))
    wynik = _uruchom(adres, wykonaj=False)
    assert wynik.subskrypcje == {"osobisty → premium": 3, "pro → professional": 1, "zespol → professional": 1}
    assert wynik.konta == {"pro → professional": 1, "zespol → professional": 1}
    assert (wynik.probne_na_aktywne, wynik.goscie_usunieci, wynik.goscie_z_platnoscia) == (1, 1, 1)
    assert wynik.tabele_grup == {"grupy_zaproszenia": 0, "grupy_czlonkowie": 2, "grupy": 1}
    assert wynik.kolumna_miejsc is True
    assert asyncio.run(_stan(adres)) == przed


def test_wykonanie_przenosi_konta_testowe_i_porzadkuje_baze(adres: str) -> None:
    _uruchom(adres, wykonaj=True)
    stan = asyncio.run(_stan(adres))
    assert stan["plany"] == {
        "osobisty@example.com": ("premium", "aktywna"),
        "pro@example.com": ("professional", "zalegla"),
        "grupa@example.com": ("professional", "aktywna"),
        "probna@example.com": ("premium", "aktywna"),
        "wlasciciel@example.com": ("bez_limitu", "aktywna"),
        GOSC_Z_PLATNOSCIA: ("premium", "brak"),
    }
    assert stan["plany_kont"]["pro@example.com"] == "professional"
    assert stan["plany_kont"]["grupa@example.com"] == "professional"
    assert GOSC not in stan["plany_kont"] and GOSC_Z_PLATNOSCIA in stan["plany_kont"]
    assert (stan["ruchy"], stan["grupy"], stan["miejsca"]) == (0, [], False)
    # Ponowne uruchomienie niczego już nie znajduje.
    drugi = _uruchom(adres, wykonaj=True)
    assert (drugi.subskrypcje, drugi.konta, drugi.probne_na_aktywne, drugi.goscie_usunieci) == ({}, {}, 0, 0)
    assert (drugi.tabele_grup, drugi.kolumna_miejsc) == ({}, False)


def test_polecenie_plany_platformy(
    adres: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATA_DIR", str(tmp_path / "dane"))
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATABASE_URL", adres)
    get_settings.cache_clear()
    try:
        assert cli.main(["plany-platformy"]) == 0
        wyjscie = capsys.readouterr().out
        assert "osobisty → premium: 3" in wyjscie and "Tryb próbny: nic nie zostało zapisane." in wyjscie
        assert "@" not in wyjscie
        assert asyncio.run(_stan(adres))["grupy"] == ["grupy", "grupy_czlonkowie", "grupy_zaproszenia"]
        assert cli.main(["plany-platformy", "--wykonaj"]) == 0
        wyjscie = capsys.readouterr().out
        assert "Tryb próbny" not in wyjscie and "Konta próbne gości usunięte: 1" in wyjscie
        assert asyncio.run(_stan(adres))["grupy"] == []
    finally:
        get_settings.cache_clear()


def test_dawne_kody_planow_maja_odpowiedniki() -> None:
    assert [obecny_kod(kod) for kod in ("osobisty", "pro", "zespol", "PREMIUM", "bez_limitu")] == [
        "premium",
        "professional",
        "professional",
        "premium",
        "bez_limitu",
    ]
    assert obecny_kod("business") == "" and obecny_kod("") == ""

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
