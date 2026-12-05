# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_owner_required.py
# Responsibility:   Implements test_owner_required.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pominięte konto w usłudze plików, bazie wiedzy i kontekście narzędzia to błąd wywołania.

Wcześniej brak konta dawał przestrzeń administratora (narzędzia, pliki) albo wyszukiwanie
w całej kolekcji bazy wiedzy, czyli we wszystkich kontach naraz.
"""

from __future__ import annotations

import asyncio
import threading
import uuid
from pathlib import Path

import pytest

from nexus.config import Settings
from nexus.db import Database, StoredFile
from nexus.file_service import FileService
from nexus.knowledge import KnowledgeBase
from nexus.storage import DiskFileStorage
from nexus.tools.base import OutputFile, ToolContext


def test_usluga_plikow_wymaga_konta_i_nie_oznacza_cudzego_pliku(tmp_path: Path) -> None:
    async def run() -> None:
        database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'pliki.db').as_posix()}")
        await database.create_schema()
        magazyn = DiskFileStorage(tmp_path / "magazyn")
        with pytest.raises(TypeError):
            FileService(database, magazyn)  # type: ignore[call-arg]
        wynik = tmp_path / "wynik.txt"
        wynik.write_text("dokument", encoding="utf-8")
        zapisane = await FileService(database, magazyn, uuid.uuid4(), Settings()).store_outputs(
            uuid.uuid4(), None, [OutputFile(wynik, "wynik.txt", "Wynik")]
        )
        identyfikator = uuid.UUID(zapisane[0]["id"])
        await FileService(database, magazyn, uuid.uuid4(), Settings()).mark_indexed(identyfikator)
        async with database.session() as session:
            rekord = await session.get(StoredFile, identyfikator)
        assert rekord is not None and rekord.indexed is False
        await database.close()

    asyncio.run(run())


def test_baza_wiedzy_i_kontekst_narzedzia_wymagaja_konta(tmp_path: Path, harness) -> None:  # type: ignore[no-untyped-def]
    baza = KnowledgeBase("http://127.0.0.1:1", "nexus_documents", "model", tmp_path)
    with pytest.raises(TypeError):
        baza.search("umowa najmu")  # type: ignore[call-arg]
    with pytest.raises(TypeError):
        baza.index(uuid.uuid4(), "umowa.txt", None, [(None, "Umowa najmu")])  # type: ignore[call-arg]
    with pytest.raises(TypeError):
        ToolContext(  # type: ignore[call-arg]
            harness.settings,
            uuid.uuid4(),
            resolve_file=harness._resolve,
            cancel=threading.Event(),
            progress=lambda _tekst: None,
        )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
