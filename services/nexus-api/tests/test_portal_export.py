# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_portal_export.py
# Responsibility:   Implements test_portal_export.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Eksport opublikowanych treści portalu do budowy witryny rodziny Nexus (osobne repozytorium)."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

from nexus.db import Database
from nexus.portal import repository as repozytorium
from nexus.portal.repository import DaneTresci


def _dane(kind: str, slug: str, status: str = "opublikowany", position: int = 0) -> DaneTresci:
    return DaneTresci(
        kind=kind,
        slug=slug,
        title=slug.capitalize(),
        excerpt="Zajawka.",
        body="# Nagłówek\n\nTreść pozycji.\n",
        author="",
        tags=["poradnik"],
        status=status,
        seo={"meta_description": "Opis dla wyszukiwarek."},
        position=position,
    )


def _eksport(tmp_path: Path, pozycje: list[DaneTresci]) -> dict[str, Any]:
    async def run() -> dict[str, Any]:
        database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}")
        await database.create_schema()
        async with database.session() as session:
            for dane in pozycje:
                await repozytorium.utworz(session, dane)
        async with database.session() as session:
            wynik = await repozytorium.eksport_dla_witryny(session)
        await database.close()
        return wynik

    return asyncio.run(run())


def test_eksport_ma_tylko_opublikowane_w_kolejnosci_spisu(tmp_path: Path) -> None:
    wynik = _eksport(
        tmp_path,
        [
            _dane("dokumentacja", "druga", position=2),
            _dane("dokumentacja", "pierwsza", position=1),
            _dane("blog", "wpis"),
            _dane("blog", "szkic", status="szkic"),
        ],
    )

    assert wynik["wersja"] == 1
    assert set(wynik["rodzaje"]) == set(repozytorium.RODZAJE_EKSPORTU)
    assert [p["slug"] for p in wynik["rodzaje"]["dokumentacja"]] == ["pierwsza", "druga"]
    assert [p["slug"] for p in wynik["rodzaje"]["blog"]] == ["wpis"], "szkic nie trafia na witrynę"
    wpis = wynik["rodzaje"]["blog"][0]
    assert wpis["body"].startswith("# Nagłówek") and wpis["seo"]["meta_description"]
    assert wpis["published_at"]
    json.loads(json.dumps(wynik, ensure_ascii=False))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
