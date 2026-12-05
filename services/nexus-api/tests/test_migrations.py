# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_migrations.py
# Responsibility:   Implements test_migrations.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Migracje schematu (Alembic): pusta baza, baza sprzed migracji, zgodność z modelami, start procesów.

Migrację wykonuje krok wdrożenia (``nexus-cli schemat --migruj``); procesy usług schematu nie zmieniają.
Testy używają SQLite w pliku tymczasowym — rewizje są niezależne od dialektu, a SQL dla PostgreSQL
sprawdza wariant offline (``--sql``).
"""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Any

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import func, inspect, select, text

from nexus import indexes as indeksy
from nexus import migrations as migracje
from nexus.db import Base, Database
from nexus.models import zaladuj_modele

NEXUS = Path(migracje.__file__).resolve().parents[1]
#: Moduły, od których startują procesy: żaden nie może zmieniać schematu.
MODULY_STARTU = (
    "api/app.py",
    "worker.py",
    "cli.py",
    "doctor.py",
    "process_media.py",
    "process_notifications.py",
    "mcp_server.py",
)


@pytest.fixture
def baza(tmp_path: Path) -> Database:
    return Database(f"sqlite+aiosqlite:///{tmp_path}/migracje.db")


def _tabele(polaczenie: Any) -> set[str]:
    return set(inspect(polaczenie).get_table_names())


def _kolumny(polaczenie: Any, tabela: str) -> set[str]:
    return {kolumna["name"] for kolumna in inspect(polaczenie).get_columns(tabela)}


def _roznice(polaczenie: Any) -> list[Any]:
    return compare_metadata(MigrationContext.configure(polaczenie), Base.metadata)


def test_historia_rewizji_ma_jedna_glowe() -> None:
    skrypty = migracje.katalog_rewizji()
    assert skrypty.get_heads() == [migracje.rewizja_docelowa()]
    pierwsza = [rewizja for rewizja in skrypty.walk_revisions() if rewizja.down_revision is None]
    assert [rewizja.revision for rewizja in pierwsza] == ["0001"]


async def test_pusta_baza_dochodzi_do_ostatniej_rewizji_zgodnej_z_modelami(baza: Database) -> None:
    zaladuj_modele()
    wynik = await migracje.migruj(baza)

    assert wynik.przed is None
    assert wynik.po == migracje.rewizja_docelowa()
    async with baza.engine.connect() as polaczenie:
        tabele = await polaczenie.run_sync(_tabele)
        roznice = await polaczenie.run_sync(_roznice)
    assert set(Base.metadata.tables) <= tabele
    # Indeksy istniejących tabel zakłada ``schemat --indeksy``, nie migracja.
    assert {(rodzaj, indeks.name) for rodzaj, indeks in roznice} == {("add_index", "ix_runs_kolejka")}
    await indeksy.uzgodnij(baza)
    async with baza.engine.connect() as polaczenie:
        roznice = await polaczenie.run_sync(_roznice)
    assert roznice == [], "rewizje migracji i modele się rozjechały — dopisz rewizję"
    await baza.close()


async def test_wycofanie_rewizji_poczatkowej_wymaga_jawnej_zgody(
    baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    await migracje.migruj(baza)
    konf = migracje.konfiguracja()

    def wycofaj(polaczenie: Any) -> None:
        konf.attributes["connection"] = polaczenie
        command.downgrade(konf, "base")

    # Migracje zachowują treść z wydań (tests/migrations), więc czytają dotychczasową nazwę zmiennej.
    monkeypatch.delenv("NEXUS_ZGODA_NA_USUNIECIE_TABEL", raising=False)
    with pytest.raises(RuntimeError, match="NEXUS_ZGODA_NA_USUNIECIE_TABEL"):
        async with baza.engine.begin() as polaczenie:
            await polaczenie.run_sync(wycofaj)
    await baza.close()


async def test_ponowna_migracja_niczego_nie_zmienia(baza: Database) -> None:
    await migracje.migruj(baza)
    drugi = await migracje.migruj(baza)

    assert drugi.przed == drugi.po == migracje.rewizja_docelowa()
    assert not drugi.zmieniono
    await baza.close()


async def test_baza_sprzed_migracji_dochodzi_do_rewizji_bez_utraty_danych(baza: Database) -> None:
    """Baza założona dawnym ``create_all`` (bez tabeli rewizji) dostaje tylko to, czego jej brakuje."""
    from nexus.db import Setting

    # Stan sprzed migracji: schemat rewizji 0001 (jak po dawnym ``create_all``) bez tabeli rewizji.
    konf = migracje.konfiguracja()

    def do_bazowej(polaczenie: Any) -> None:
        konf.attributes["connection"] = polaczenie
        command.upgrade(konf, "0001")

    async with baza.engine.begin() as polaczenie:
        await polaczenie.run_sync(do_bazowej)
        await polaczenie.execute(text("DROP TABLE alembic_version"))
    async with baza.engine.connect() as polaczenie:
        assert "module_jobs" not in await polaczenie.run_sync(_tabele)
        assert "utrata_sesji" not in await polaczenie.run_sync(_kolumny, "runs")
    async with baza.session() as sesja:
        sesja.add(Setting(key="przetrwa", value="tak"))

    wynik = await migracje.migruj(baza)

    assert wynik.przed is None and wynik.po == migracje.rewizja_docelowa()
    async with baza.session() as sesja:
        assert (await sesja.get(Setting, "przetrwa")).value == "tak"
    async with baza.engine.connect() as polaczenie:
        assert "module_jobs" in await polaczenie.run_sync(_tabele)
        assert "utrata_sesji" in await polaczenie.run_sync(_kolumny, "runs")
    await baza.close()


async def test_stara_tabela_dostaje_kolumny_dopisywane_dawniej_przez_alter(baza: Database) -> None:
    async with baza.engine.begin() as polaczenie:
        await polaczenie.execute(
            text(
                "CREATE TABLE conversations (id CHAR(32) PRIMARY KEY, title VARCHAR(200) NOT NULL, "
                "claude_session_id VARCHAR(64), created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)"
            )
        )

    await migracje.migruj(baza)

    async with baza.engine.connect() as polaczenie:
        assert {"owner_id", "meta", "incognito"} <= await polaczenie.run_sync(_kolumny, "conversations")
    await baza.close()


async def test_konta_home_traci_kolumne_konta_probnego_z_dawnego_create_all(baza: Database) -> None:
    from nexus.models.accounts_home import KontoHome

    # Tabela jak w bazach produkcji i stagingu: kolumna ``konto_probne NOT NULL`` bez odpowiednika w modelu.
    async with baza.engine.begin() as polaczenie:
        await polaczenie.execute(
            text(
                "CREATE TABLE konta_home (sub CHAR(32) PRIMARY KEY, email VARCHAR(320) NOT NULL, "
                "nazwa VARCHAR(200) NOT NULL, plan VARCHAR(40) NOT NULL, aktywne BOOLEAN NOT NULL, "
                "grupa_id CHAR(32), rola VARCHAR(20) NOT NULL, utworzone_at DATETIME NOT NULL, "
                "sprawdzono_at DATETIME NOT NULL, konto_probne BOOLEAN NOT NULL)"
            )
        )

    await migracje.migruj(baza)

    async with baza.engine.connect() as polaczenie:
        assert "konto_probne" not in await polaczenie.run_sync(_kolumny, "konta_home")
    async with baza.session() as sesja:
        sesja.add(KontoHome(sub=uuid.uuid4(), email="nowe@example.com"))
    async with baza.session() as sesja:
        assert await sesja.scalar(select(func.count()).select_from(KontoHome)) == 1
    await baza.close()


def test_kod_obsluzy_baze_w_tej_samej_lub_nowszej_rewizji() -> None:
    docelowa = migracje.rewizja_docelowa()
    assert migracje.kod_obsluzy_rewizje(docelowa, docelowa)
    assert migracje.kod_obsluzy_rewizje("9999", docelowa), "rewizja nieznana kodowi to nowsze wydanie"
    assert not migracje.kod_obsluzy_rewizje(None, docelowa)
    assert not migracje.kod_obsluzy_rewizje("0001", docelowa) or docelowa == "0001"


async def test_sqlite_dostaje_tabele_z_modeli_bez_migracji(baza: Database) -> None:
    await baza.wymagaj_aktualnego_schematu()

    async with baza.engine.connect() as polaczenie:
        assert set(Base.metadata.tables) <= await polaczenie.run_sync(_tabele)
    await baza.close()


def test_sql_migracji_dla_postgresql_obejmuje_wszystkie_tabele_modeli() -> None:
    zaladuj_modele()
    sql = migracje.sql_migracji("postgresql+asyncpg://u:p@127.0.0.1:1/nexus")

    for tabela in Base.metadata.tables:
        assert f"CREATE TABLE {tabela} (" in sql, tabela
    assert "JSONB" in sql
    assert f"UPDATE alembic_version SET version_num='{migracje.rewizja_docelowa()}'" in sql


@pytest.mark.parametrize("sciezka", MODULY_STARTU)
def test_start_procesu_nie_zmienia_schematu(sciezka: str) -> None:
    zrodlo = (NEXUS / sciezka).read_text(encoding="utf-8")
    assert "create_schema" not in zrodlo, f"{sciezka} tworzy schemat przy starcie — to robi tylko migracja"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
