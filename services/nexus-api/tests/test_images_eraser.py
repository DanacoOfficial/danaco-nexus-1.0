# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_images_eraser.py
# Responsibility:   Implements test_images_eraser.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Gumka z edytora obrazu w Plikach: maska jako data URL PNG → zlecenie 202 → nowy plik."""

from __future__ import annotations

import base64
import io

from fastapi.testclient import TestClient
from PIL import Image
from test_api import HEADERS
from test_creative import _cutout, _wait, client, settings  # noqa: F401


def _maska_data_url(rozmiar: tuple[int, int], prostokat: tuple[int, int, int, int]) -> str:
    """Maska jak z płótna edytora: przezroczyste tło, zamalowany obszar nieprzezroczysty."""
    maska = Image.new("RGBA", rozmiar, (0, 0, 0, 0))
    maska.paste((255, 45, 85, 255), prostokat)
    bufor = io.BytesIO()
    maska.save(bufor, format="PNG")
    return "data:image/png;base64," + base64.b64encode(bufor.getvalue()).decode()


def _wyslij_obraz(client: TestClient) -> str:  # noqa: F811
    bufor = io.BytesIO()
    _cutout().save(bufor, format="PNG")
    odpowiedz = client.post("/api/files", files={"file": ("zdjecie.png", bufor.getvalue())}, headers=HEADERS)
    return odpowiedz.json()["id"]


def test_gumka_z_maska_data_url_zwraca_202_i_tworzy_nowy_plik(client: TestClient) -> None:  # noqa: F811
    plik = _wyslij_obraz(client)
    zlecenie = client.post(
        "/api/images/eraser",
        json={
            "file_id": plik,
            "mask": _maska_data_url((80, 60), (35, 25, 45, 35)),
            "method": "telea",
            "radius": 5,
        },
        headers=HEADERS,
    )
    assert zlecenie.status_code == 202, zlecenie.text
    stan = _wait(client, f"/api/images/tasks/{zlecenie.json()['id']}")
    assert stan["status"] == "done", stan
    wynik = stan["result"]["files"][0]
    assert wynik["name"] == "zdjecie_gumka.png"
    assert wynik["id"] != plik, "wynik jest nowym plikiem, oryginał zostaje"
    assert client.get(f"/api/files/{plik}/download").status_code == 200


def test_gumka_odrzuca_maske_bez_obrazu_i_nieznany_plik(client: TestClient) -> None:  # noqa: F811
    plik = _wyslij_obraz(client)
    zla = client.post(
        "/api/images/eraser", json={"file_id": plik, "mask": "data:image/png;base64,AAAA"}, headers=HEADERS
    )
    assert zla.status_code == 422
    brak = client.post(
        "/api/images/eraser",
        json={
            "file_id": "00000000-0000-0000-0000-000000000000",
            "mask": _maska_data_url((80, 60), (1, 1, 5, 5)),
        },
        headers=HEADERS,
    )
    assert brak.status_code == 404

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
