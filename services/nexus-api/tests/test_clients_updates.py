# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_clients_updates.py
# Responsibility:   Implements test_clients_updates.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wersje minimalne klientów (Desktop, Android, rozszerzenie) i kanał aktualizacji Nexus Desktop."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from nexus.api.app import create_app
from nexus.clients import czlony_wersji, ocena_wersji, starsza_wersja
from nexus.config import Settings


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        desktop_wersja_minimalna="1.2.0",
        android_wersja_minimalna="1.0.0",
        rozszerzenie_wersja_minimalna="1.1.0",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client


@pytest.mark.parametrize(
    ("a", "b", "starsza"),
    [
        ("1.0.0", "1.2.0", True),
        ("1.2", "1.2.0", False),
        ("1.10.0", "1.9.9", False),
        ("0.9.9", "1.0.0", True),
        ("2.0.0-beta", "1.9.0", False),
        ("1.2.0", "1.2.0.1", True),
    ],
)
def test_porownanie_wersji(a: str, b: str, starsza: bool) -> None:
    assert starsza_wersja(a, b) is starsza


def test_czlony_wersji_pomijaja_przyrostek() -> None:
    assert czlony_wersji("1.2.3-rc1+build5") == (1, 2, 3)


def test_wersja_ponizej_minimum_dostaje_komunikat_a_nie_blad(client: TestClient) -> None:
    odpowiedz = client.get("/api/klienci/wersja-minimalna", params={"klient": "desktop", "wersja": "1.0.0"})
    assert odpowiedz.status_code == 200
    dane = odpowiedz.json()
    assert dane["wymagana_aktualizacja"] is True
    assert dane["wersja_minimalna"] == "1.2.0"
    assert "1.2.0" in dane["komunikat"] and "Nexus Desktop" in dane["komunikat"]
    assert dane["adres_pobierania"] == "/pobierz/nexus-desktop-setup.exe"


def test_wersja_aktualna_nie_wymaga_aktualizacji(client: TestClient) -> None:
    dane = client.get("/api/klienci/wersja-minimalna", params={"klient": "android", "wersja": "1.0.0"}).json()
    assert dane["wymagana_aktualizacja"] is False and dane["komunikat"] == ""


def test_rozszerzenie_korzysta_z_tego_samego_minimum(client: TestClient, settings: Settings) -> None:
    ocena = ocena_wersji(settings, "rozszerzenie", "1.0.0")
    assert ocena["wymagana_aktualizacja"] is True and ocena["wersja_minimalna"] == "1.1.0"


def test_nieznany_klient_i_zla_wersja_sa_odrzucane(client: TestClient) -> None:
    nieznany = client.get("/api/klienci/wersja-minimalna", params={"klient": "ios", "wersja": "1.0.0"})
    assert nieznany.status_code == 404
    zla = client.get("/api/klienci/wersja-minimalna", params={"klient": "desktop", "wersja": "1.0; DROP"})
    assert zla.status_code == 422


def test_punkt_wersji_jest_publiczny(client: TestClient) -> None:
    odpowiedz = client.get("/api/klienci/wersja-minimalna", params={"klient": "desktop", "wersja": "9.9.9"})
    assert odpowiedz.status_code == 200


def test_kanal_aktualizacji_serwuje_tylko_pliki_electron_builder(
    client: TestClient, settings: Settings
) -> None:
    katalog = settings.aktualizacje_dir
    katalog.mkdir(parents=True)
    (katalog / "latest.yml").write_text("version: 1.3.0\n", encoding="utf-8")
    (katalog / "Nexus-Desktop-Setup-1.3.0.exe").write_bytes(b"MZ-instalator")
    (katalog / "Nexus-Desktop-Setup-1.3.0.exe.blockmap").write_bytes(b"mapa")
    (katalog / "inny.txt").write_text("poufne", encoding="utf-8")

    latest = client.get("/aktualizacje/desktop/latest.yml")
    assert latest.status_code == 200 and "version: 1.3.0" in latest.text
    assert latest.headers["cache-control"] == "no-cache"
    instalator = client.get("/aktualizacje/desktop/Nexus-Desktop-Setup-1.3.0.exe")
    assert instalator.status_code == 200 and instalator.content == b"MZ-instalator"
    zakres = client.get("/aktualizacje/desktop/Nexus-Desktop-Setup-1.3.0.exe", headers={"Range": "bytes=0-1"})
    assert zakres.status_code == 206 and zakres.content == b"MZ"
    assert client.get("/aktualizacje/desktop/Nexus-Desktop-Setup-1.3.0.exe.blockmap").status_code == 200
    assert client.get("/aktualizacje/desktop/inny.txt").status_code == 404
    assert client.get("/aktualizacje/desktop/..%2Flatest.yml").status_code == 404
    assert client.get("/aktualizacje/desktop/Nexus-Desktop-Setup-9.9.9.exe").status_code == 404

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
