# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_assetlinks.py
# Responsibility:   Implements test_assetlinks.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""``/.well-known/assetlinks.json`` i ``/api/urzadzenia/nexus-one``: powiązania aplikacji Android z domeną."""

from __future__ import annotations

import asyncio
import json
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from session_help import zaloguj_administratora

from nexus.api.app import create_app
from nexus.api.modules import assetlinks
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database
from nexus.models.nexus_one import OidcHasloChmury

ODCISK_NEXUS = (
    "38:AD:31:04:9D:26:70:C0:F8:5E:93:37:8D:37:4A:67:47:36:C6:8E:14:E5:C7:B3:77:97:DF:9F:D9:90:CA:0A"
)
ODCISK_NEXUS_ONE = "AA" * 32


@pytest.fixture
def plik_odciskow(tmp_path: Path) -> Path:
    return tmp_path / "assetlinks.json"


@pytest.fixture
def settings(tmp_path: Path, plik_odciskow: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        assetlinks_plik=plik_odciskow,
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client


def test_odcisk_z_repozytorium_dla_aplikacji_nexus(client: TestClient, tmp_path: Path) -> None:
    odpowiedz = client.get("/.well-known/assetlinks.json")
    assert odpowiedz.status_code == 200
    assert odpowiedz.headers["content-type"].startswith("application/json")
    assert odpowiedz.json() == [
        {
            "relation": ["delegate_permission/common.handle_all_urls"],
            "target": {
                "namespace": "android_app",
                "package_name": "pl.danaco.nexus",
                "sha256_cert_fingerprints": [ODCISK_NEXUS],
            },
        }
    ]
    assert client.head("/.well-known/assetlinks.json").status_code == 200


def test_nexus_one_z_pliku_konfiguracji(client: TestClient, plik_odciskow: Path) -> None:
    plik_odciskow.write_text(
        json.dumps({"pl.danaco.nexusone": [ODCISK_NEXUS_ONE.lower(), ODCISK_NEXUS_ONE]}), encoding="utf-8"
    )
    cele = {
        w["target"]["package_name"]: w["target"]["sha256_cert_fingerprints"]
        for w in client.get("/.well-known/assetlinks.json").json()
    }
    assert set(cele) == {"pl.danaco.nexus", "pl.danaco.nexusone"}
    assert cele["pl.danaco.nexusone"] == [":".join(["AA"] * 32)] * 2


def test_plik_nadpisuje_odcisk_aplikacji_nexus(client: TestClient, plik_odciskow: Path) -> None:
    plik_odciskow.write_text(json.dumps({"pl.danaco.nexus": ODCISK_NEXUS_ONE}), encoding="utf-8")
    cele = client.get("/.well-known/assetlinks.json").json()
    assert [w["target"]["sha256_cert_fingerprints"] for w in cele] == [[":".join(["AA"] * 32)]]


@pytest.mark.parametrize(
    "tresc",
    [
        "to nie json",
        "[]",
        '{"zle pakiet": ["AA"]}',
        '{"pl.danaco.nexusone": ["krotki"]}',
        '{"pl.danaco.nexusone": []}',
    ],
)
def test_zla_konfiguracja_to_404_a_nie_czesciowa_lista(
    client: TestClient, plik_odciskow: Path, tresc: str
) -> None:
    plik_odciskow.write_text(tresc, encoding="utf-8")
    assert client.get("/.well-known/assetlinks.json").status_code == 404


def test_bez_odcisku_w_repozytorium_i_pliku_jest_404(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(assetlinks, "ODCISK_OPUBLIKOWANY", tmp_path / "brak.txt")
    monkeypatch.setattr(assetlinks, "odcisk_z_repozytorium", lambda: None)
    assert client.get("/.well-known/assetlinks.json").status_code == 404


def test_normalizacja_odcisku() -> None:
    assert assetlinks.odcisk_znormalizowany("aa:bb " + "cc" * 30) == ":".join(["AA", "BB", *["CC"] * 30])
    with pytest.raises(assetlinks.BladKonfiguracji):
        assetlinks.odcisk_znormalizowany("zz" * 32)


def test_konto_z_nexus_one(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client)
    assert client.get("/api/urzadzenia/nexus-one").json() == {"polaczony": False}

    async def dodaj_haslo() -> None:
        baza = Database(settings.database_url)
        async with baza.session() as session:
            session.add(
                OidcHasloChmury(
                    owner_id=ADMIN_OWNER,
                    urzadzenie_id=uuid.uuid4(),
                    rodzina_id=uuid.uuid4(),
                    uid="nexus-test",
                    nazwa="Nexus One – test",
                )
            )
        await baza.close()

    asyncio.run(dodaj_haslo())
    assert client.get("/api/urzadzenia/nexus-one").json() == {"polaczony": True}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
