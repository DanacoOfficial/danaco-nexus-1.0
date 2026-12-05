# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_migrations.py
# Responsibility:   Implements test_migrations.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Migracje schematu Nexus Home (Alembic): pusta baza i baza obecna dochodzą do tej samej rewizji.

Migrację wykonuje hak wydania (``nexus-home-cli schemat --migruj``); start usługi i CLI schematu
PostgreSQL nie zmieniają. Wariant PostgreSQL wymaga ``DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL`` (serwer testowy,
na którym test zakłada i usuwa własne bazy; nigdy baza etapu).
"""

from __future__ import annotations

import asyncio
import os
import secrets
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import inspect, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import create_async_engine

from nexus_home import cli
from nexus_home import migrations as migracje
from nexus_home.db import Base, Database
from nexus_home.models import extra_columns
from nexus_home.models.accounts import PortalUser

POSTGRES_URL = os.environ.get("DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL", "")
INDEKSY_SPOZA_MODELI = {"ix_oidc_rodziny_sesja_hash", "ux_poczta_kolejka_klucz"}
DANACO_NEXUS_1_HOME = Path(migracje.__file__).resolve().parents[1]


async def _wykonaj_bez_transakcji(adres: str, polecenie: str) -> None:
    serwer = create_async_engine(adres, isolation_level="AUTOCOMMIT")
    async with serwer.connect() as polaczenie:
        await polaczenie.execute(text(polecenie))
    await serwer.dispose()


def _nowa_baza_postgres() -> str:
    nazwa = f"nexus_home_migracje_{secrets.token_hex(4)}"
    asyncio.run(_wykonaj_bez_transakcji(POSTGRES_URL, f"CREATE DATABASE {nazwa}"))
    return make_url(POSTGRES_URL).set(database=nazwa).render_as_string(hide_password=False)


def _usun_baze_postgres(adres: str) -> None:
    nazwa = make_url(adres).database
    asyncio.run(_wykonaj_bez_transakcji(POSTGRES_URL, f"DROP DATABASE IF EXISTS {nazwa} WITH (FORCE)"))


@pytest.fixture(
    params=[
        "sqlite",
        pytest.param(
            "postgresql",
            # quality-check: vacuous-test-ok — wariant PostgreSQL wymaga serwera testowego
            marks=pytest.mark.skipif(not POSTGRES_URL, reason="Brak DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL"),
        ),
    ]
)
def bazy(request: pytest.FixtureRequest, tmp_path: Path) -> Iterator[tuple[str, str]]:
    """Adresy dwóch pustych baz jednego dialektu: SQLite w plikach albo własne bazy serwera testowego."""
    if request.param == "sqlite":
        yield tuple(f"sqlite+aiosqlite:///{(tmp_path / f'{n}.db').as_posix()}" for n in ("a", "b"))  # type: ignore[misc]
        return
    adresy = (_nowa_baza_postgres(), _nowa_baza_postgres())
    try:
        yield adresy
    finally:
        for adres in adresy:
            _usun_baze_postgres(adres)


def _tabele(polaczenie: Any) -> set[str]:
    return set(inspect(polaczenie).get_table_names())


def _kolumny_portal_users(polaczenie: Any) -> set[str]:
    return {kolumna["name"] for kolumna in inspect(polaczenie).get_columns("portal_users")}


def _roznice(polaczenie: Any) -> list[Any]:
    """Różnice baza–modele bez indeksów z listy ``INDEXES`` modułów (są w SQL, nie w metadanych)."""
    wynik = compare_metadata(MigrationContext.configure(polaczenie), Base.metadata)
    return [r for r in wynik if not (r[0] == "remove_index" and r[1].name in INDEKSY_SPOZA_MODELI)]


def _schemat(polaczenie: Any) -> dict[str, tuple[set[str], set[str | None]]]:
    inspektor = inspect(polaczenie)
    return {
        tabela: (
            {kolumna["name"] for kolumna in inspektor.get_columns(tabela)},
            {indeks["name"] for indeks in inspektor.get_indexes(tabela)},
        )
        for tabela in inspektor.get_table_names()
        if tabela != "alembic_version"
    }


def test_historia_rewizji_ma_jedna_glowe() -> None:
    skrypty = migracje.katalog_rewizji()
    assert skrypty.get_heads() == [migracje.rewizja_docelowa()]
    pierwsze = [rewizja.revision for rewizja in skrypty.walk_revisions() if rewizja.down_revision is None]
    assert pierwsze == ["0001"]


async def test_pusta_baza_dochodzi_do_rewizji_zgodnej_z_modelami(bazy: tuple[str, str]) -> None:
    extra_columns()
    baza = Database(bazy[0])
    wynik = await migracje.migruj(baza)
    async with baza.engine.connect() as polaczenie:
        tabele = await polaczenie.run_sync(_tabele)
        roznice = await polaczenie.run_sync(_roznice)
    await baza.close()
    assert (wynik.przed, wynik.po) == (None, migracje.rewizja_docelowa())
    assert set(Base.metadata.tables) <= tabele
    assert roznice == [], "rewizje migracji i modele się rozjechały — dopisz rewizję"


async def test_baza_obecna_i_pusta_dochodza_do_tej_samej_rewizji(bazy: tuple[str, str]) -> None:
    """Baza z dawnego ``create_schema`` (bez tabeli rewizji) zachowuje dane i kończy ze schematem pustej."""
    obecna, pusta = Database(bazy[0]), Database(bazy[1])
    await obecna.create_schema()
    async with obecna.session() as sesja:
        sesja.add(PortalUser(email="przetrwa@example.com", password_hash="x"))
    po_obecnej = await migracje.migruj(obecna)
    po_pustej = await migracje.migruj(pusta)
    async with obecna.session() as sesja:
        adres = await sesja.scalar(select(PortalUser.email))
    async with obecna.engine.connect() as polaczenie:
        schemat_obecnej = await polaczenie.run_sync(_schemat)
    async with pusta.engine.connect() as polaczenie:
        schemat_pustej = await polaczenie.run_sync(_schemat)
    await obecna.close()
    await pusta.close()
    assert po_obecnej.przed is None and po_obecnej.po == po_pustej.po == migracje.rewizja_docelowa()
    assert adres == "przetrwa@example.com"
    assert schemat_obecnej == schemat_pustej


async def test_stara_tabela_dostaje_kolumny_dopisywane_dawniej_przez_alter(bazy: tuple[str, str]) -> None:
    baza = Database(bazy[0])
    async with baza.engine.begin() as polaczenie:
        await polaczenie.execute(
            text(
                "CREATE TABLE portal_users (id UUID PRIMARY KEY, email VARCHAR(320) NOT NULL, "
                "password_hash VARCHAR(255) NOT NULL)"
            )
        )
    await migracje.migruj(baza)
    async with baza.engine.connect() as polaczenie:
        kolumny = await polaczenie.run_sync(_kolumny_portal_users)
    await baza.close()
    assert {"nip", "haslo_do_zmiany", "aktywowane_at", "adres_kontaktowy"} <= kolumny


async def test_ponowna_migracja_niczego_nie_zmienia(bazy: tuple[str, str]) -> None:
    baza = Database(bazy[0])
    await migracje.migruj(baza)
    drugi = await migracje.migruj(baza)
    await baza.close()
    assert drugi.przed == drugi.po == migracje.rewizja_docelowa() and not drugi.zmieniono


async def test_wycofanie_rewizji_poczatkowej_wymaga_jawnej_zgody(
    bazy: tuple[str, str], monkeypatch: pytest.MonkeyPatch
) -> None:
    baza = Database(bazy[0])
    await migracje.migruj(baza)
    konf = migracje.konfiguracja()

    def wycofaj(polaczenie: Any) -> None:
        konf.attributes["connection"] = polaczenie
        command.downgrade(konf, "base")

    # Migracje zachowują treść z wydań (tests/migrations), więc czytają dotychczasową nazwę zmiennej.
    monkeypatch.delenv("NEXUS_HOME_ZGODA_NA_USUNIECIE_TABEL", raising=False)
    with pytest.raises(RuntimeError, match="NEXUS_HOME_ZGODA_NA_USUNIECIE_TABEL"):
        async with baza.engine.begin() as polaczenie:
            await polaczenie.run_sync(wycofaj)
    await baza.close()


async def test_start_wymaga_aktualnego_schematu_postgresql(bazy: tuple[str, str]) -> None:
    baza = Database(bazy[0])
    if baza.engine.dialect.name != "postgresql":
        await baza.wymagaj_aktualnego_schematu()
        async with baza.engine.connect() as polaczenie:
            assert "portal_users" in await polaczenie.run_sync(_tabele)
        await baza.close()
        return
    with pytest.raises(migracje.SchematNieaktualny, match="schemat --migruj"):
        await baza.wymagaj_aktualnego_schematu()
    await migracje.migruj(baza)
    await baza.wymagaj_aktualnego_schematu()
    await baza.close()


def test_kod_obsluzy_baze_w_tej_samej_lub_nowszej_rewizji() -> None:
    docelowa = migracje.rewizja_docelowa()
    assert migracje.kod_obsluzy_rewizje(docelowa, docelowa)
    assert migracje.kod_obsluzy_rewizje("9999_nowsza", docelowa)
    assert not migracje.kod_obsluzy_rewizje(None, docelowa)


def test_sql_migracji_dla_postgresql_obejmuje_wszystkie_tabele_modeli() -> None:
    extra_columns()
    sql = migracje.sql_migracji("postgresql+asyncpg://nikt@127.0.0.1:1/brak")
    assert [tabela for tabela in Base.metadata.tables if f"CREATE TABLE {tabela} " not in sql] == []


def test_polecenie_schemat_stan_i_migruj(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    from nexus_home.config import get_settings

    monkeypatch.setenv(
        "DANACO_NEXUS_1_HOME_DATABASE_URL", f"sqlite+aiosqlite:///{(tmp_path / 'cli.db').as_posix()}"
    )
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATA_DIR", str(tmp_path / "dane"))
    get_settings.cache_clear()
    try:
        assert cli.main(["schemat", "--stan"]) == 1
        assert "brak schematu" in capsys.readouterr().out
        assert cli.main(["schemat", "--migruj"]) == 0
        assert f"→ {migracje.rewizja_docelowa()}" in capsys.readouterr().out
        assert cli.main(["schemat", "--stan"]) == 0
    finally:
        get_settings.cache_clear()


@pytest.mark.parametrize(
    "sciezka", ["api/app.py", "cli.py", "../nexus_accounts/account_migration.py", "../nexus_accounts/app.py"]
)
def test_start_procesu_nie_zmienia_schematu(sciezka: str) -> None:
    assert "create_schema()" not in (DANACO_NEXUS_1_HOME / sciezka).read_text(encoding="utf-8")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
