# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_pending_accounts.py
# Responsibility:   Implements test_pending_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Działania oczekujące (szkice maili, usunięcia wydarzeń) widzi i wykonuje tylko konto, które je zleciło."""

from __future__ import annotations

import asyncio
import uuid
from pathlib import Path

from nexus import pending as oczekujace
from nexus.db import Database


def test_oczekujace_nie_przeciekaja_miedzy_kontami(tmp_path: Path) -> None:
    async def run() -> None:
        database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}")
        await database.create_schema()
        autor, obcy = uuid.uuid4(), uuid.uuid4()
        szkic = await oczekujace.create(
            database, "mail", "Do: zarzad@example.com — wyniki", {"to": ["zarzad@example.com"]}, owner=autor
        )

        assert [r.id for r in await oczekujace.list_pending(database, "mail", autor)] == [szkic.id]
        assert await oczekujace.list_pending(database, "mail", obcy) == []
        assert await oczekujace.get(database, szkic.id, "mail", obcy) is None
        assert await oczekujace.claim(database, szkic.id, "mail", obcy) is None
        assert (await oczekujace.claim(database, szkic.id, "mail", autor)) is not None
        # Przejęte do wysłania: poprawka ani odrzucenie już go nie dotyczą.
        poprawka = await oczekujace.update(database, szkic.id, tylko_ze_stanu="pending", payload={"to": []})
        assert poprawka is None
        zapisany = await oczekujace.get(database, szkic.id, "mail", autor)
        assert zapisany is not None and zapisany.payload == {"to": ["zarzad@example.com"]}
        wykonany = await oczekujace.update(database, szkic.id, tylko_ze_stanu="running", status="done")
        assert wykonany is not None
        await database.close()

    asyncio.run(run())


def test_zadanie_modulu_widzi_tylko_konto_ktore_je_zlecilo(tmp_path: Path) -> None:
    import pytest
    from fastapi import HTTPException

    from nexus.creative import tasks as zadania
    from nexus.models.creative import ZadanieModulu

    async def run() -> None:
        database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'zadania.db').as_posix()}")
        await database.create_schema()
        autor, obcy = uuid.uuid4(), uuid.uuid4()
        zadanie = ZadanieModulu(owner_id=autor, konto_id=autor, kind="remove_background")
        async with database.session() as session:
            session.add(zadanie)

        assert (await zadania.pobierz_zadanie(database, zadanie.id.hex, autor)).id == zadanie.id
        for nieczyje in (obcy, autor):
            numer = zadanie.id.hex if nieczyje == obcy else "to-nie-jest-numer"
            with pytest.raises(HTTPException) as blad:
                await zadania.pobierz_zadanie(database, numer, nieczyje)
            assert blad.value.status_code == 404
        await database.close()

    asyncio.run(run())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
