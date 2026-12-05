# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_account_tables_removal.py
# Responsibility:   Implements test_account_tables_removal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usunięcie tabel kont z bazy Nexus Home (krok 4e, część 2c): kontrola zgodności, osobny łańcuch, wycofanie.

Wariant PostgreSQL wymaga ``DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL`` (serwer testowy z bazami próby; nigdy baza
etapu).
"""

from __future__ import annotations

from pathlib import Path

import pytest
from sqlalchemy import inspect
from test_accounts_database import _baza_home_z_kontem, bazy

from nexus_accounts import migrations as migracje_kont
from nexus_accounts.data_transfer import transfer_accounts
from nexus_home import account_tables_removal as usuniecie
from nexus_home import cli
from nexus_home import migrations as migracje_home
from nexus_home.api.app import BEZ_PROGRAMU_KONT, create_app
from nexus_home.config import Settings
from nexus_home.db import Database

__all__ = ["bazy"]


async def _tabele(baza: Database) -> set[str]:
    async with baza.engine.connect() as polaczenie:
        return await polaczenie.run_sync(lambda p: set(inspect(p).get_table_names()))


def test_lancuch_usuniecia_nie_nalezy_do_haka_wydania() -> None:
    assert migracje_home.rewizja_docelowa() == "0001"
    assert [r.revision for r in migracje_home.katalog_rewizji().walk_revisions()] == ["0001"]
    katalog = usuniecie.konfiguracja().get_main_option("version_locations")
    assert katalog == str(usuniecie.KATALOG_REWIZJI) and "administracja_czynnosci" not in usuniecie.TABELE


async def test_usuniecie_po_kontroli_zgodnosci_i_odtworzenie(bazy: tuple[str, str]) -> None:
    await _baza_home_z_kontem(bazy[0])
    home, konta = Database(bazy[0]), Database(bazy[1])
    try:
        with pytest.raises(usuniecie.BladUsuniecia, match="ostatniej rewizji"):
            await usuniecie.usun_tabele_kont(home, konta, wykonaj=True)
        await migracje_kont.migruj(konta)
        przed = await usuniecie.usun_tabele_kont(home, konta, wykonaj=True)
        assert not przed.zgodne and not przed.wykonano and przed.brakujace_konta == 1
        assert "portal_users" in await _tabele(home)

        await transfer_accounts(home, konta)
        proba = await usuniecie.usun_tabele_kont(home, konta, wykonaj=False)
        assert proba.zgodne and not proba.wykonano and "portal_users" in await _tabele(home)
        wynik = await usuniecie.usun_tabele_kont(home, konta, wykonaj=True)
        tabele = await _tabele(home)
        assert wynik.wykonano and not set(usuniecie.TABELE) & tabele
        assert {"administracja_czynnosci", "platnosci_subskrypcje", "alembic_version"} <= tabele
        assert await usuniecie.tabele_kont_usuniete(home)
        assert await migracje_home.rewizja_bazy(home) == "0001"
        assert (await usuniecie.usun_tabele_kont(home, konta, wykonaj=True)).juz_usuniete

        assert await usuniecie.odtworz_tabele_kont(home)
        assert set(usuniecie.TABELE) <= await _tabele(home)
        assert not await usuniecie.tabele_kont_usuniete(home)
        assert not await usuniecie.odtworz_tabele_kont(home)
    finally:
        await home.close()
        await konta.close()


async def test_usuniecie_mimo_roznic(tmp_path: Path) -> None:
    adresy = [f"sqlite+aiosqlite:///{(tmp_path / f'{n}.db').as_posix()}" for n in ("home", "konta")]
    await _baza_home_z_kontem(adresy[0])
    home, konta = Database(adresy[0]), Database(adresy[1])
    try:
        await migracje_kont.migruj(konta)
        wynik = await usuniecie.usun_tabele_kont(home, konta, wykonaj=True, mimo_roznic=True)
        assert wynik.wykonano and not wynik.zgodne
        assert "MNIEJ" in usuniecie.opis(wynik) and "Usunięto" in usuniecie.opis(wynik)
    finally:
        await home.close()
        await konta.close()


def test_polecenie_i_start_bez_programu_kont(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    import asyncio

    home = f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}"
    konta = f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}"
    settings = Settings(
        data_dir=tmp_path / "dane", database_url=home, cookie_secure=False, cookie_domain="", public_url=""
    )
    monkeypatch.setattr(cli, "get_settings", lambda: settings)
    monkeypatch.delenv(cli.ZMIENNA_BAZY_KONT, raising=False)
    asyncio.run(_baza_home_z_kontem(home))
    assert cli.main(["schemat", "--usun-tabele-kont"]) == 2
    asyncio.run(migracje_kont.migruj(Database(konta)))
    assert cli.main(["schemat", "--usun-tabele-kont", "--baza-kont", konta]) == 1
    assert "portal_users: Home 1, program kont 0 — MNIEJ" in capsys.readouterr().err
    asyncio.run(transfer_accounts(Database(home), Database(konta)))
    assert cli.main(["schemat", "--usun-tabele-kont", "--baza-kont", konta, "--wykonaj"]) == 0
    assert "Usunięto" in capsys.readouterr().out

    with pytest.raises(RuntimeError, match="DANACO_NEXUS_1_HOME_ACCOUNTS_URL"):
        asyncio.run(_start(create_app(settings, dzienniki=False)))
    assert BEZ_PROGRAMU_KONT.startswith("Tabele kont")
    assert cli.main(["schemat", "--odtworz-tabele-kont", "--wykonaj"]) == 0
    assert "Odtworzono" in capsys.readouterr().out


async def _start(app: object) -> None:
    async with app.router.lifespan_context(app):  # type: ignore[attr-defined]
        pass

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
