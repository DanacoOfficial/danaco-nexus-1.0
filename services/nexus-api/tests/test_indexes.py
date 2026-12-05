# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_indexes.py
# Responsibility:   Implements test_indexes.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Uzgadnianie indeksów schematu poza startem usług (``nexus-cli schemat --indeksy``).

SQLite zawsze; PostgreSQL przy ``DANACO_NEXUS_1_TEST_POSTGRES_URL`` (pusta baza testowa) — tam budowa
idzie ``CONCURRENTLY``, która w transakcji w ogóle by nie przeszła.
"""

from __future__ import annotations

import importlib.util
import os
import uuid
from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from sqlalchemy import inspect, text
from sqlalchemy.dialects import postgresql, sqlite

from nexus import indexes as indeksy
from nexus.checks.indexes import check_indeksy_schematu
from nexus.config import Settings
from nexus.db import Base, Database, DeviceToken
from nexus.models import zaladuj_modele

POSTGRES_URL = os.environ.get("DANACO_NEXUS_1_TEST_POSTGRES_URL", "")
#: Indeksy, których na produkcji brakowało (tabele sprzed kolumny ``owner_id``).
#: Indeksy kluczy obcych tabel research (OPS-05), zakładane rewizją 0012.
INDEKSY_RESEARCH = (
    ("ix_research_sources_file_id", "research_sources"),
    ("ix_research_notes_source_id", "research_notes"),
    ("ix_research_reports_collection_id", "research_reports"),
)
USUWANE = ("ix_conversations_owner_id", "ix_files_owner_id", "ix_files_katalog_id", "ix_sessions_owner_id")


@pytest.fixture(params=["sqlite", "postgres"])
async def baza(request: pytest.FixtureRequest, tmp_path: Path) -> AsyncIterator[Database]:
    if request.param == "postgres":
        if not POSTGRES_URL:
            pytest.skip("Brak DANACO_NEXUS_1_TEST_POSTGRES_URL")
        database = Database(POSTGRES_URL)
        zaladuj_modele()
        async with database.engine.begin() as polaczenie:
            await polaczenie.run_sync(Base.metadata.drop_all)
    else:
        database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}")
    await database.create_schema()
    yield database
    await database.close()


async def _usun_indeksy(database: Database, nazwy: tuple[str, ...]) -> None:
    async with database.engine.begin() as polaczenie:
        for nazwa in nazwy:
            await polaczenie.execute(text(f"DROP INDEX {nazwa}"))


async def test_uzgodnienie_indeksow_dodaje_brakujace(baza: Database) -> None:
    """Tabela, która istniała przed deklaracją indeksu, dostaje go z uzgodnienia — i tylko go.

    Świeży schemat ma komplet: gdyby porównanie z bazą myliło nazwy albo indeksy unikalne,
    wyszłyby tu „braki”, których nie ma.
    """
    assert await indeksy.brakujace(baza) == []
    await _usun_indeksy(baza, USUWANE)

    assert {str(indeks.name) for indeks in await indeksy.brakujace(baza)} == set(USUWANE)
    wynik = await indeksy.uzgodnij(baza)

    assert wynik.udane, wynik
    assert {pozycja.nazwa for pozycja in wynik.wyniki} == set(USUWANE)
    assert all(pozycja.stan == "zalozony" for pozycja in wynik.wyniki)
    assert await indeksy.brakujace(baza) == [] and await indeksy.niewazne(baza) == []
    # Drugi przebieg nie ma nic do zrobienia.
    assert (await indeksy.uzgodnij(baza)).wyniki == []


async def test_uzgodnienie_nie_w_transakcji_startu(baza: Database) -> None:
    """Start usługi (``create_schema``) nie buduje indeksów na istniejących tabelach.

    Budowa na dużej tabeli trwa, a start API i procesu roboczego nie może na nią czekać ani
    trzymać transakcji z blokadą doradczą. Indeks zakłada osobne polecenie.
    """
    await _usun_indeksy(baza, ("ix_conversations_owner_id",))
    await baza.create_schema()
    assert "ix_conversations_owner_id" in {str(indeks.name) for indeks in await indeksy.brakujace(baza)}

    wynik = await indeksy.uzgodnij(baza)
    assert [pozycja.nazwa for pozycja in wynik.wyniki] == ["ix_conversations_owner_id"]


def test_instrukcja_postgres_concurrently_bez_transakcji() -> None:
    """W PostgreSQL indeks powstaje CONCURRENTLY (bez blokady zapisu); SQLite — zwykłe IF NOT EXISTS."""
    zaladuj_modele()
    wszystkie = {str(pozycja.name): pozycja for pozycja in indeksy.zadeklarowane()}
    indeks = wszystkie["ix_conversations_owner_id"]
    assert (
        indeksy.instrukcja(indeks, postgresql.dialect())
        == "CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_conversations_owner_id ON conversations (owner_id)"
    )
    assert indeksy.instrukcja(indeks, sqlite.dialect()) == (
        "CREATE INDEX IF NOT EXISTS ix_conversations_owner_id ON conversations (owner_id)"
    )
    assert indeksy.instrukcja(wszystkie["ix_device_tokens_token_hash"], postgresql.dialect()).startswith(
        "CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS ix_device_tokens_token_hash"
    )
    # Częściowy indeks unikalny: warunek WHERE przechodzi do instrukcji PostgreSQL.
    from sqlalchemy import Column, Index, MetaData, String, Table

    tabela = Table("ruchy", MetaData(), Column("klucz", String))
    czesciowy = Index(
        "ix_ruchy_klucz", tabela.c.klucz, unique=True, postgresql_where=tabela.c.klucz.isnot(None)
    )
    assert indeksy.instrukcja(czesciowy, postgresql.dialect()) == (
        "CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS ix_ruchy_klucz "
        "ON ruchy (klucz) WHERE klucz IS NOT NULL"
    )


@pytest.mark.skipif(not POSTGRES_URL, reason="Brak DANACO_NEXUS_1_TEST_POSTGRES_URL")
async def test_nieudana_budowa_nie_zostawia_niewaznego_indeksu() -> None:
    """Budowa CONCURRENTLY, która się nie uda, zostawia indeks nieważny — ten znika po dwóch próbach.

    Nieważny indeks jest utrzymywany przy każdym zapisie, a zapytania z niego nie korzystają;
    uzgodnienie usuwa go, próbuje drugi raz i kończy ostrzeżeniem zamiast nieważnego indeksu.
    """
    database = Database(POSTGRES_URL)
    zaladuj_modele()
    async with database.engine.begin() as polaczenie:
        await polaczenie.run_sync(Base.metadata.drop_all)
    await database.create_schema()
    try:
        await _usun_indeksy(database, ("ix_device_tokens_token_hash",))
        async with database.session() as session:
            for _ in range(2):
                session.add(DeviceToken(id=uuid.uuid4(), token_hash="ten-sam", name="telefon"))

        wynik = await indeksy.uzgodnij(database)

        (pozycja,) = wynik.wyniki
        assert pozycja.nazwa == "ix_device_tokens_token_hash" and pozycja.stan == "blad"
        assert pozycja.opis
        assert wynik.niewazne == [] and not wynik.udane
        assert await indeksy.niewazne(database) == []
        assert [str(indeks.name) for indeks in await indeksy.brakujace(database)] == [
            "ix_device_tokens_token_hash"
        ]
    finally:
        await database.close()


async def test_kontrola_indeksow_zglasza_braki(baza: Database, tmp_path: Path) -> None:
    """Doctor liczy brakujące indeksy — ostrzeżenie z nazwami i poleceniem, nie błąd."""
    ustawienia = Settings(database_url=str(baza.engine.url.render_as_string(hide_password=False)))
    pelna = await check_indeksy_schematu(ustawienia)
    assert pelna.ok and not pelna.ostrzezenie and "0 brakujących" in pelna.detail

    await _usun_indeksy(baza, ("ix_sessions_owner_id",))
    brak = await check_indeksy_schematu(ustawienia)
    assert brak.ok and brak.ostrzezenie
    assert "ix_sessions_owner_id" in brak.detail and "schemat --indeksy" in brak.detail


def test_polecenie_schemat_indeksy(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """``nexus-cli schemat --indeksy``: podgląd kończy się kodem 1 przy brakach, uzgodnienie — 0."""
    import asyncio

    from nexus import cli
    from nexus.config import get_settings

    adres = f"sqlite+aiosqlite:///{(tmp_path / 'cli.db').as_posix()}"
    monkeypatch.setenv("DANACO_NEXUS_1_DATABASE_URL", adres)
    get_settings.cache_clear()
    try:
        database = Database(adres)
        asyncio.run(database.create_schema())
        asyncio.run(_usun_indeksy(database, ("ix_files_owner_id",)))
        asyncio.run(database.close())

        assert cli.main(["schemat", "--indeksy", "--podglad"]) == 1
        assert cli.main(["schemat", "--indeksy"]) == 0
        assert cli.main(["schemat", "--indeksy", "--podglad"]) == 0
    finally:
        get_settings.cache_clear()


def test_modele_research_deklaruja_indeksy_kluczy_obcych() -> None:
    zadeklarowane = {(indeks.name, indeks.table.name) for indeks in indeksy.zadeklarowane()}
    assert set(INDEKSY_RESEARCH) <= zadeklarowane


def test_rewizja_0012_zaklada_te_same_indeksy_co_modele() -> None:
    plik = Path(indeksy.__file__).resolve().parent / "migrations" / "versions" / "0012_indexes_research.py"
    specyfikacja = importlib.util.spec_from_file_location("rewizja_0012", plik)
    assert specyfikacja is not None and specyfikacja.loader is not None
    modul = importlib.util.module_from_spec(specyfikacja)
    specyfikacja.loader.exec_module(modul)

    assert modul.down_revision == "0011"
    assert {(nazwa, tabela) for nazwa, tabela, _kolumna in modul.INDEKSY} == set(INDEKSY_RESEARCH)


async def test_indeksy_research_powstaja_razem_ze_schematem(baza: Database) -> None:
    async with baza.engine.connect() as polaczenie:
        istniejace = await polaczenie.run_sync(
            lambda sync: {
                indeks["name"]
                for _nazwa, tabela in INDEKSY_RESEARCH
                for indeks in inspect(sync).get_indexes(tabela)
            }
        )
    assert {nazwa for nazwa, _tabela in INDEKSY_RESEARCH} <= istniejace

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
