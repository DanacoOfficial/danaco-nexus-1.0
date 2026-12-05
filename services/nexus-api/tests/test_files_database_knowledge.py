# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_files_database_knowledge.py
# Responsibility:   Implements test_files_database_knowledge.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usunięcie zaindeksowanego pliku w module Pliki usuwa też jego fragmenty z bazy wiedzy."""

from __future__ import annotations

import asyncio
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update
from test_api import HEADERS, client, settings  # noqa: F401
from test_files import przygotuj, wyslij

from nexus.config import Settings
from nexus.db import Database, StoredFile


class AtrapaBazyWiedzy:
    """Baza wiedzy zapamiętująca usunięte pliki (albo niedostępna, gdy ``awaria``)."""

    def __init__(self, awaria: bool = False) -> None:
        self.usuniete: list[uuid.UUID] = []
        self.awaria = awaria

    def delete(self, file_id: uuid.UUID) -> None:
        if self.awaria:
            raise ConnectionError("Qdrant nie odpowiada")
        self.usuniete.append(file_id)


def _zaindeksuj(ustawienia: Settings, *pliki: str) -> None:
    identyfikatory = [uuid.UUID(plik) for plik in pliki]

    async def oznacz() -> None:
        baza = Database(ustawienia.database_url)
        async with baza.session() as sesja:
            await sesja.execute(
                update(StoredFile).where(StoredFile.id.in_(identyfikatory)).values(indexed=True)
            )
        await baza.close()

    asyncio.run(oznacz())


def test_usuniecie_zaindeksowanego_pliku_kasuje_jego_fragmenty_z_bazy_wiedzy(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch  # noqa: F811
) -> None:
    przygotuj(client, settings, "wiedza@example.com")
    pojedynczy = wyslij(client, "umowa.txt", b"Umowa najmu lokalu", "text/plain")
    zaznaczony = wyslij(client, "aneks.txt", b"Aneks do umowy", "text/plain")
    w_katalogu = wyslij(client, "regulamin.txt", b"Regulamin lokalu", "text/plain")
    _zaindeksuj(settings, pojedynczy, zaznaczony, w_katalogu)
    katalog = client.post("/api/storage/directories", json={"nazwa": "Najem"}, headers=HEADERS).json()["id"]
    przypisanie = client.post(
        "/api/storage/assign", json={"pliki": [w_katalogu], "katalog_id": katalog}, headers=HEADERS
    )
    assert przypisanie.status_code == 200
    wiedza = AtrapaBazyWiedzy()
    monkeypatch.setattr(client.app.state, "knowledge", wiedza)

    assert client.delete(f"/api/storage/{pojedynczy}", headers=HEADERS).status_code == 200
    assert client.post("/api/storage/delete", json={"ids": [zaznaczony]}, headers=HEADERS).status_code == 200
    usuniecie_katalogu = client.delete(f"/api/storage/directories/{katalog}?z_plikami=true", headers=HEADERS)
    assert usuniecie_katalogu.status_code == 200

    assert wiedza.usuniete == [uuid.UUID(pojedynczy), uuid.UUID(zaznaczony), uuid.UUID(w_katalogu)]


def test_plik_zostaje_gdy_baza_wiedzy_nie_usunie_jego_fragmentow(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch  # noqa: F811
) -> None:
    przygotuj(client, settings, "awaria-wiedzy@example.com")
    plik = wyslij(client, "umowa.txt", b"Umowa najmu lokalu", "text/plain")
    _zaindeksuj(settings, plik)
    monkeypatch.setattr(client.app.state, "knowledge", AtrapaBazyWiedzy(awaria=True))

    usuniecie = client.delete(f"/api/storage/{plik}", headers=HEADERS)

    assert usuniecie.status_code == 503
    assert client.get(f"/api/files/{plik}/download").status_code == 200

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
