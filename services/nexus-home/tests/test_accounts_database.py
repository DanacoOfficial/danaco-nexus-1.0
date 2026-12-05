# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_accounts_database.py
# Responsibility:   Implements test_accounts_database.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Baza programu kont ``nexus_accounts`` (P1 krok 4e): podział tabel, migracje Alembic, przeniesienie danych.

Pusta baza dochodzi migracją do rewizji zgodnej z modelami tabel kont; ``nexus-accounts-cli przenies-dane``
kopiuje tabele kont z bazy Nexus Home raz, do pustej bazy. Wariant PostgreSQL wymaga
``DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL`` (serwer testowy z własnymi bazami próby; nigdy baza etapu).
"""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import func, inspect, select
from test_migrations import POSTGRES_URL, _nowa_baza_postgres, _usun_baze_postgres

from nexus_accounts import cli, migrations
from nexus_accounts.config import AccountsSettings
from nexus_accounts.data_transfer import TransferRefused, transfer_accounts
from nexus_accounts.schema import ACCOUNT_TABLES, HOME_TABLES, accounts_metadata
from nexus_home import migrations as migracje_home
from nexus_home.db import Base, Database, utcnow
from nexus_home.models import extra_columns
from nexus_home.models.accounts import PortalSession, PortalUser
from nexus_home.models.login_two_step import PortalProbaLogowania

INDEKSY_SPOZA_MODELI = {"ix_oidc_rodziny_sesja_hash", "ux_poczta_kolejka_klucz"}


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
    """Adres bazy Nexus Home i bazy programu kont jednego dialektu."""
    if request.param == "sqlite":
        yield tuple(f"sqlite+aiosqlite:///{(tmp_path / f'{n}.db').as_posix()}" for n in ("home", "konta"))  # type: ignore[misc]
        return
    adresy = (_nowa_baza_postgres(), _nowa_baza_postgres())
    try:
        yield adresy
    finally:
        for adres in adresy:
            _usun_baze_postgres(adres)


def _roznice(polaczenie: Any) -> list[Any]:
    wynik = compare_metadata(MigrationContext.configure(polaczenie), accounts_metadata())
    return [r for r in wynik if not (r[0] == "remove_index" and r[1].name in INDEKSY_SPOZA_MODELI)]


def test_kazda_tabela_ma_przypisana_baze() -> None:
    extra_columns()
    assert set(Base.metadata.tables) == set(ACCOUNT_TABLES) | set(HOME_TABLES)
    assert set(ACCOUNT_TABLES) & set(HOME_TABLES) == {"administracja_czynnosci"}
    assert len(ACCOUNT_TABLES) == len(set(ACCOUNT_TABLES))


def test_historia_rewizji_programu_kont_ma_jedna_glowe() -> None:
    assert migrations.rewizja_docelowa() == "0001"
    assert migrations.rewizja_docelowa() != "" and migracje_home.rewizja_docelowa() == "0001"


async def test_pusta_baza_kont_dochodzi_do_rewizji_zgodnej_z_modelami(bazy: tuple[str, str]) -> None:
    baza = Database(bazy[1])
    wynik = await migrations.migruj(baza)
    ponownie = await migrations.migruj(baza)
    async with baza.engine.connect() as polaczenie:
        tabele = await polaczenie.run_sync(lambda p: set(inspect(p).get_table_names()))
        roznice = await polaczenie.run_sync(_roznice)
    await baza.close()
    assert (wynik.przed, wynik.po) == (None, "0001") and not ponownie.zmieniono
    assert tabele == set(ACCOUNT_TABLES) | {"alembic_version"}
    assert roznice == []


async def _baza_home_z_kontem(adres: str) -> uuid.UUID:
    baza = Database(adres)
    await migracje_home.migruj(baza)
    konto_id = uuid.uuid4()
    async with baza.session() as sesja:
        sesja.add(PortalUser(id=konto_id, email="anna@example.com", password_hash="x", name="Anna"))
        await sesja.flush()
        sesja.add(PortalSession(user_id=konto_id, token_hash="a" * 64, expires_at=utcnow()))
        sesja.add_all(PortalProbaLogowania(licznik="logowanie", klucz_hash=f"{n:064d}") for n in range(3))
    await baza.close()
    return konto_id


async def test_przeniesienie_kopiuje_tabele_kont_raz(bazy: tuple[str, str]) -> None:
    konto_id = await _baza_home_z_kontem(bazy[0])
    zrodlo, cel = Database(bazy[0]), Database(bazy[1])
    await migrations.migruj(cel)

    wynik = await transfer_accounts(zrodlo, cel)
    with pytest.raises(TransferRefused, match="nie jest pusta"):
        await transfer_accounts(zrodlo, cel)
    async with cel.session() as sesja:
        konto = await sesja.get(PortalUser, konto_id)
        sesje = await sesja.scalar(select(func.count()).select_from(PortalSession))
        sesja.add(PortalProbaLogowania(licznik="logowanie", klucz_hash="f" * 64))
        await sesja.flush()
        identyfikatory = list(await sesja.scalars(select(PortalProbaLogowania.id)))
    await zrodlo.close()
    await cel.close()

    assert (
        wynik["portal_users"] == 1 and wynik["portal_sessions"] == 1 and wynik["portal_proby_logowania"] == 3
    )
    assert set(wynik) == set(ACCOUNT_TABLES)
    assert konto is not None and konto.email == "anna@example.com" and sesje == 1
    assert len(set(identyfikatory)) == 4


def test_cli_schemat_i_przeniesienie(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    home = f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}"
    konta = f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}"
    settings = AccountsSettings(data_dir=tmp_path / "data", database_url=konta)
    monkeypatch.setattr(cli, "get_accounts_settings", lambda: settings)

    assert cli.main(["przenies-dane"]) == 2
    assert cli.main(["schemat", "--stan"]) == 1
    assert cli.main(["schemat", "--migruj"]) == 0
    assert cli.main(["schemat", "--stan"]) == 0
    capsys.readouterr()
    assert cli.main(["schemat", "--sql"]) == 0
    assert "CREATE TABLE portal_users" in capsys.readouterr().out

    settings = AccountsSettings(data_dir=tmp_path / "data", database_url=konta, home_database_url=home)
    monkeypatch.setattr(cli, "get_accounts_settings", lambda: settings)
    assert cli.main(["przenies-dane"]) == 0
    assert "Przeniesiono 0 wierszy" in capsys.readouterr().out


def test_ustawienia_programu_kont_maja_wlasny_przedrostek(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setenv(
        "DANACO_NEXUS_1_ACCOUNTS_DATABASE_URL", "postgresql+asyncpg://nexus_accounts@127.0.0.1:5433/proba"
    )
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATABASE_URL", "postgresql+asyncpg://nexus_home@127.0.0.1:5433/inna")
    dane = tmp_path / "environments/staging/nexus-accounts/data"
    settings = AccountsSettings(data_dir=dane)
    assert settings.database_url.endswith("/proba")
    assert settings.mfa_klucz_plik.parts[-4:] == ("nexus-accounts", "staging", "secrets", "mfa-klucz")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
