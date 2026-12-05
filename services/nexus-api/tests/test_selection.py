# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_selection.py
# Responsibility:   Implements test_selection.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zaznaczanie obiektu myszką: prośba agenta (``ask_user_selection``) i moduł „Wycinanie”."""

from __future__ import annotations

import threading
import time
import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from conftest import ToolHarness
from fastapi.testclient import TestClient
from PIL import Image
from test_api import HEADERS, login, przygotuj_baze
from test_api import settings as settings  # noqa: F401 — fikstura

from nexus import selection as zaznaczenia
from nexus.api.app import create_app
from nexus.api.auth import ADMIN_OWNER
from nexus.api.modules import cutting as wycinanie_api
from nexus.config import Settings
from nexus.tools import registry
from nexus.tools.base import ToolContext, ToolError


def _prosba(data_dir: Path, wlasciciel: uuid.UUID = ADMIN_OWNER) -> dict[str, Any]:
    return zaznaczenia.utworz(
        data_dir,
        wlasciciel=str(wlasciciel),
        run_id="r",
        file_id="f",
        szerokosc=200,
        wysokosc=100,
        rodzaj="zdjecie",
    )


# --- zapis odpowiedzi ------------------------------------------------------------------------------


def test_odpowiedz_sprawdza_wlasciciela_i_granice(tmp_path: Path) -> None:
    prosba = _prosba(tmp_path)
    with pytest.raises(zaznaczenia.BladZaznaczenia):
        zaznaczenia.odpowiedz(tmp_path, prosba["id"], uuid.uuid4(), [[10, 10]], [], None)
    with pytest.raises(zaznaczenia.BladZaznaczenia, match="poza obrazem"):
        zaznaczenia.odpowiedz(tmp_path, prosba["id"], ADMIN_OWNER, [[250, 10]], [], None)
    with pytest.raises(zaznaczenia.BladZaznaczenia, match="Kliknij"):
        zaznaczenia.odpowiedz(tmp_path, prosba["id"], ADMIN_OWNER, [], [[5, 5]], None)
    with pytest.raises(zaznaczenia.BladZaznaczenia):
        zaznaczenia.odpowiedz(tmp_path, "../../etc", ADMIN_OWNER, [[1, 1]], [], None)

    wynik = zaznaczenia.odpowiedz(tmp_path, prosba["id"], ADMIN_OWNER, [[10.4, 20.6]], [], [150, 90, 20, -5])
    assert wynik["punkty"] == [[10, 21]]
    # Ramka uporządkowana i przycięta do obrazu.
    assert wynik["ramka"] == [20, 0, 150, 90]
    assert zaznaczenia.czekaj(tmp_path, prosba["id"], lambda: False, 1)["punkty"] == [[10, 21]]


def test_czekanie_konczy_sie_po_czasie_albo_zatrzymaniu(tmp_path: Path) -> None:
    prosba = _prosba(tmp_path)
    assert zaznaczenia.czekaj(tmp_path, prosba["id"], lambda: True, 5) is None
    start = time.monotonic()
    assert zaznaczenia.czekaj(tmp_path, prosba["id"], lambda: False, 0.2) is None
    assert time.monotonic() - start < 2


# --- narzędzie agenta ------------------------------------------------------------------------------


def _kontekst(harness: ToolHarness, zdarzenia: list[tuple[str, dict]] | None) -> ToolContext:
    return ToolContext(
        harness.settings,
        uuid.uuid4(),
        resolve_file=harness._resolve,
        cancel=harness.cancel,
        progress=harness.progress.append,
        owner_id=ADMIN_OWNER,
        zdarzenie=None if zdarzenia is None else lambda typ, dane: zdarzenia.append((typ, dane)),
    )


def test_narzedzie_pokazuje_obraz_i_oddaje_polecenie_sam3(harness: ToolHarness, tmp_path: Path) -> None:
    zdjecie = tmp_path / "kurtka (1).png"
    Image.new("RGB", (320, 240), "white").save(zdjecie)
    file_id = harness.add(zdjecie)
    zdarzenia: list[tuple[str, dict]] = []
    narzedzie = registry.get("ask_user_selection")
    wynik: dict[str, Any] = {}

    def uruchom() -> None:
        wynik["r"] = narzedzie.handler(_kontekst(harness, zdarzenia), narzedzie.parse({"file_id": file_id}))

    watek = threading.Thread(target=uruchom)
    watek.start()
    for _ in range(100):
        if zdarzenia:
            break
        time.sleep(0.02)
    typ, dane = zdarzenia[0]
    assert typ == "zaznaczenie"
    assert (dane["szerokosc"], dane["wysokosc"], dane["rodzaj"]) == (320, 240, "zdjecie")
    zaznaczenia.odpowiedz(harness.settings.data_dir, dane["id"], ADMIN_OWNER, [[100, 50]], [[5, 5]], None)
    watek.join(10)

    oddane = wynik["r"].data
    assert oddane["punkty"] == [[100, 50]] and oddane["pominiete"] == [[5, 5]]
    assert "--image 'kurtka (1).png'" in oddane["sam3"]
    assert "--point 100,50" in oddane["sam3"] and "--neg 5,5" in oddane["sam3"]
    assert "--frames" not in oddane["sam3"]


def test_narzedzie_poza_rozmowa_i_zly_format(harness: ToolHarness, tmp_path: Path) -> None:
    narzedzie = registry.get("ask_user_selection")
    zdjecie = tmp_path / "a.png"
    Image.new("RGB", (10, 10)).save(zdjecie)
    with pytest.raises(ToolError, match="oknie rozmowy"):
        narzedzie.handler(_kontekst(harness, None), narzedzie.parse({"file_id": harness.add(zdjecie)}))
    gif = tmp_path / "a.gif"
    Image.new("RGB", (10, 10)).save(gif)
    with pytest.raises(ToolError, match="PNG"):
        narzedzie.handler(_kontekst(harness, []), narzedzie.parse({"file_id": harness.add(gif)}))


def test_narzedzie_widzi_agent() -> None:
    assert "ask_user_selection" in registry.agent_names()


# --- API ---------------------------------------------------------------------------------------------


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    przygotuj_baze(settings)
    with TestClient(create_app(settings)) as test_client:
        login(test_client)
        yield test_client


def test_api_odpowiedzi_na_prosbe(client: TestClient, settings: Settings) -> None:
    prosba = _prosba(settings.data_dir)
    zla = client.post(f"/api/zaznaczenia/{prosba['id']}", json={"punkty": [[500, 5]]}, headers=HEADERS)
    assert zla.status_code == 422
    obca = _prosba(settings.data_dir, uuid.uuid4())
    assert (
        client.post(f"/api/zaznaczenia/{obca['id']}", json={"punkty": [[5, 5]]}, headers=HEADERS).status_code
        == 422
    )
    dobra = client.post(f"/api/zaznaczenia/{prosba['id']}", json={"ramka": [10, 10, 90, 60]}, headers=HEADERS)
    assert dobra.status_code == 200, dobra.text
    assert dobra.json()["ramka"] == [10, 10, 90, 60]


def test_api_maski_sklada_polecenie_sam3(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    zlecone: list[tuple[str, dict]] = []

    async def atrapa(_request: Any, nazwa: str, argumenty: dict, _pliki: list) -> dict:
        zlecone.append((nazwa, argumenty))
        return {"id": "z1", "status": "running"}

    monkeypatch.setattr(wycinanie_api, "start_tool_job", atrapa)
    pusta = client.post("/api/wycinanie/maska", json={"file_id": "x", "nazwa": "a.png"}, headers=HEADERS)
    assert pusta.status_code == 422
    # Punkt o złym kształcie albo nieskończona współrzędna to błąd danych (422), nie awaria (500).
    for punkty in ([[1]], [[1, 2, 3]]):
        zly = {"file_id": "x", "nazwa": "a.png", "punkty": punkty}
        assert client.post("/api/wycinanie/maska", json=zly, headers=HEADERS).status_code == 422
    nieskonczony = '{"file_id": "x", "nazwa": "a.png", "punkty": [[1e400, 2]]}'
    odpowiedz = client.post(
        "/api/wycinanie/maska",
        content=nieskonczony,
        headers={**HEADERS, "content-type": "application/json"},
    )
    assert odpowiedz.status_code == 422

    zdjecie = {"file_id": "x", "nazwa": "../zdj.png", "punkty": [[10, 20]], "pominiete": [[1, 2]]}
    assert client.post("/api/wycinanie/maska", json=zdjecie, headers=HEADERS).status_code == 202
    nazwa, argumenty = zlecone[-1]
    assert nazwa == "run_program" and argumenty["polecenie"] == "bash"
    polecenie = argumenty["argumenty"][3:]
    assert polecenie[:5] == ["sam3", "--model", wycinanie_api.MODEL_SAM3, "--image", "_zdj.png"]
    assert ["--point", "10,20"] == polecenie[5:7] and ["--neg", "1,2"] == polecenie[7:9]
    assert argumenty["zwroc"] == ["podglad.png", "maska.png"]

    film = {"file_id": "x", "nazwa": "f.mp4", "film": True, "ramka": [0, 0, 50, 40], "klatki": 12}
    assert client.post("/api/wycinanie/maska", json=film, headers=HEADERS).status_code == 202
    _, argumenty = zlecone[-1]
    assert "--video" in argumenty["argumenty"] and "0,0,50,40" in argumenty["argumenty"]
    assert argumenty["argumenty"][-2:] == ["--frames", "12"]
    assert argumenty["zwroc"] == ["podglad.mp4", "maski.zip"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
