# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_thumbnails_deletion.py
# Responsibility:   Implements test_thumbnails_deletion.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usunięcie pliku kasuje też jego miniaturę; sprzątanie usuwa miniatury plików, których już nie ma."""

from __future__ import annotations

import asyncio
import io
import uuid

from fastapi.testclient import TestClient
from PIL import Image
from test_api import HEADERS, client, settings  # noqa: F401
from test_files import przygotuj, wyslij

from nexus.config import Settings
from nexus.db import Database


def _png() -> bytes:
    bufor = io.BytesIO()
    Image.new("RGB", (64, 48), (200, 40, 40)).save(bufor, format="PNG")
    return bufor.getvalue()


def test_usuniecie_pliku_kasuje_jego_miniature(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings, "miniatury@example.com")
    plik = wyslij(client, "zdjecie.png", _png(), "image/png")
    assert client.get(f"/api/files/{plik}/thumbnail").status_code == 200
    miniatura = settings.cache_dir / "thumbnails" / f"{uuid.UUID(plik).hex}.jpg"
    assert miniatura.is_file()

    assert client.delete(f"/api/storage/{plik}", headers=HEADERS).status_code == 200

    assert not miniatura.exists(), "pomniejszony obraz usuniętego pliku nie może zostać na serwerze"


def test_sprzatanie_usuwa_wylacznie_miniatury_bez_pliku(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """Miniatury z czasów, gdy usunięcie pliku ich nie kasowało, znikają przy sprzątaniu."""
    from nexus.deletion_accounts import usun_osierocone_miniatury

    przygotuj(client, settings, "sprzatanie@example.com")
    plik = wyslij(client, "zdjecie.png", _png(), "image/png")
    assert client.get(f"/api/files/{plik}/thumbnail").status_code == 200
    katalog = settings.cache_dir / "thumbnails"
    zywa = katalog / f"{uuid.UUID(plik).hex}.jpg"
    osierocona = katalog / f"{uuid.uuid4().hex}.jpg"
    osierocona.write_bytes(b"\xff\xd8\xff")

    async def sprzataj() -> int:
        baza = Database(settings.database_url)
        try:
            return await usun_osierocone_miniatury(settings, baza)
        finally:
            await baza.close()

    assert asyncio.run(sprzataj()) == 1
    assert zywa.is_file()
    assert not osierocona.exists()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
