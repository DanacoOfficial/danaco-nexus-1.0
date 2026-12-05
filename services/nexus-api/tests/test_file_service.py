# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_file_service.py
# Responsibility:   Implements test_file_service.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pliki widziane przez narzędzia: tylko pliki konta, dla którego pracuje narzędzie."""

from __future__ import annotations

import asyncio
import uuid
from pathlib import Path

import pytest
from sqlalchemy import event, select

from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, StoredFile
from nexus.file_service import FileService
from nexus.payments import permissions as uprawnienia
from nexus.storage import DiskFileStorage
from nexus.tools.base import OutputFile, ToolError

MB = 1024 * 1024


def _limity(przestrzen_mb: int) -> uprawnienia.Limity:
    return uprawnienia.Limity(
        plan="proba",
        nazwa_planu="Próba",
        status="brak",
        zadania_rownolegle=1,
        plik_mb=10,
        automatyzacje=0,
        konta=1,
        przestrzen_mb=przestrzen_mb,
    )


@pytest.fixture(autouse=True)
def przestrzen_planu(monkeypatch: pytest.MonkeyPatch) -> list[int]:
    """Przestrzeń planu konta w MB (0 = bez limitu) zamiast odpowiedzi Nexus Home."""
    przestrzen = [0]

    async def limity(_settings: Settings, _konto: uuid.UUID) -> uprawnienia.Limity:
        return _limity(przestrzen[0])

    monkeypatch.setattr(uprawnienia, "limity_uzytkownika", limity)
    return przestrzen


def _pliki_magazynu(magazyn: Path) -> list[Path]:
    return [plik for plik in magazyn.rglob("*") if plik.is_file()] if magazyn.exists() else []


def test_wyniki_naleza_do_konta_i_obce_konto_ich_nie_otworzy(tmp_path: Path) -> None:
    async def run() -> None:
        database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'pliki.db').as_posix()}")
        await database.create_schema()
        magazyn = DiskFileStorage(tmp_path / "magazyn")
        klient = uuid.uuid4()
        wynik = tmp_path / "wynik.txt"
        wynik.write_text("wynik zlecenia klienta", encoding="utf-8")

        zapisane = await FileService(database, magazyn, klient, Settings()).store_outputs(
            uuid.uuid4(), None, [OutputFile(wynik, "wynik.txt", "Wynik")]
        )
        identyfikator = uuid.UUID(zapisane[0]["id"])
        async with database.session() as session:
            rekord = await session.get(StoredFile, identyfikator)
        # Plik ma należeć do klienta — inaczej API plików odmawia mu pobrania własnego wyniku.
        assert rekord is not None and rekord.owner_id == klient

        assert (
            await FileService(database, magazyn, klient, Settings()).resolve(identyfikator)
        ).name == "wynik.txt"
        with pytest.raises(ToolError, match="nie istnieje"):
            await FileService(database, magazyn, ADMIN_OWNER, Settings()).resolve(identyfikator)
        with pytest.raises(ToolError, match="nie istnieje"):
            await FileService(database, magazyn, uuid.uuid4(), Settings()).resolve(identyfikator)
        await database.close()

    asyncio.run(run())


def test_wynik_ponad_przestrzen_planu_nie_trafia_do_magazynu(
    tmp_path: Path, przestrzen_planu: list[int]
) -> None:
    async def run() -> None:
        database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'pliki.db').as_posix()}")
        await database.create_schema()
        przestrzen_planu[0] = 1
        wynik = tmp_path / "duzy.bin"
        wynik.write_bytes(b"0" * (2 * MB))
        klient = uuid.uuid4()
        with pytest.raises(ToolError, match="nie mieści się"):
            serwis = FileService(database, DiskFileStorage(tmp_path / "magazyn"), klient, Settings())
            await serwis.store_outputs(uuid.uuid4(), None, [OutputFile(wynik, "duzy.bin", "Wynik")])
        async with database.session() as session:
            zapisane = await session.scalars(select(StoredFile).where(StoredFile.owner_id == klient))
            assert zapisane.all() == []
        assert _pliki_magazynu(tmp_path / "magazyn") == []
        await database.close()

    asyncio.run(run())


def test_nieudany_zapis_rekordu_nie_zostawia_pliku_w_magazynie(tmp_path: Path) -> None:
    def odmowa(*_argumenty: object) -> None:
        raise RuntimeError("zapis rekordu nie powiódł się")

    async def run() -> None:
        database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'pliki.db').as_posix()}")
        await database.create_schema()
        wynik = tmp_path / "wynik.txt"
        wynik.write_text("wynik", encoding="utf-8")
        event.listen(StoredFile, "before_insert", odmowa)
        try:
            with pytest.raises(RuntimeError):
                await FileService(
                    database, DiskFileStorage(tmp_path / "magazyn"), uuid.uuid4(), Settings()
                ).store_outputs(uuid.uuid4(), None, [OutputFile(wynik, "wynik.txt", "Wynik")])
        finally:
            event.remove(StoredFile, "before_insert", odmowa)
        assert _pliki_magazynu(tmp_path / "magazyn") == []
        await database.close()

    asyncio.run(run())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
