# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_pagination.py
# Responsibility:   Implements test_pagination.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Stronicowanie listy rozmów i historii rozmowy (otwarcie rozmowy nie pobiera całej historii)."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from session_help import zaloguj

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Conversation, Database, Message, Run, utcnow

HEADERS = {"X-Nexus-Request": "1"}


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        zaloguj(test_client)
        yield test_client


def _zapisz(settings: Settings, zapisz: Any) -> None:
    async def run() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            await zapisz(session)
        await database.close()

    asyncio.run(run())


def _rozmowa_z_historia(client: TestClient, settings: Settings, pary: int) -> str:
    rozmowa = client.post("/api/conversations", json={}, headers=HEADERS).json()["id"]

    async def dopisz(session: Any) -> None:
        for numer in range(pary):
            zadanie = uuid.uuid4()
            session.add(Run(id=zadanie, conversation_id=uuid.UUID(rozmowa), status="done"))
            session.add(
                Message(
                    conversation_id=uuid.UUID(rozmowa),
                    run_id=zadanie,
                    role="user",
                    kind="user",
                    content=[{"type": "text", "text": f"pytanie {numer}"}],
                    meta={"text": f"pytanie {numer}"},
                )
            )
            session.add(
                Message(
                    conversation_id=uuid.UUID(rozmowa),
                    run_id=zadanie,
                    role="assistant",
                    kind="assistant",
                    content=[{"type": "text", "text": f"odpowiedź {numer}"}],
                )
            )

    _zapisz(settings, dopisz)
    return rozmowa


def _teksty(odpowiedz: dict[str, Any]) -> list[str]:
    teksty: list[str] = []
    for tura in odpowiedz["turns"]:
        if tura["type"] == "user":
            teksty.append(tura["text"])
        else:
            teksty.extend(element["text"] for element in tura["items"] if element["kind"] == "text")
    return teksty


def test_otwarcie_rozmowy_zwraca_najnowsza_strone_i_kursor(client: TestClient, settings: Settings) -> None:
    rozmowa = _rozmowa_z_historia(client, settings, pary=25)

    strona = client.get(f"/api/conversations/{rozmowa}", params={"limit": 20}).json()

    assert _teksty(strona)[-2:] == ["pytanie 24", "odpowiedź 24"]
    assert len(_teksty(strona)) == 20 and strona["turns"][0]["text"] == "pytanie 15"
    assert strona["historia"]["ma_wiecej"] is True and strona["historia"]["najstarszy"] is not None


def test_kolejne_strony_skladaja_cala_historie_bez_powtorzen(client: TestClient, settings: Settings) -> None:
    rozmowa = _rozmowa_z_historia(client, settings, pary=25)
    strony = [client.get(f"/api/conversations/{rozmowa}", params={"limit": 20}).json()]
    while strony[-1]["historia"]["ma_wiecej"]:
        kursor = strony[-1]["historia"]["najstarszy"]
        strony.append(
            client.get(f"/api/conversations/{rozmowa}", params={"limit": 20, "przed": kursor}).json()
        )

    zlozone = [tekst for strona in reversed(strony) for tekst in _teksty(strona)]

    oczekiwane = [tekst for numer in range(25) for tekst in (f"pytanie {numer}", f"odpowiedź {numer}")]
    assert zlozone == oczekiwane
    assert len(strony) == 3 and strony[-1]["historia"]["ma_wiecej"] is False


def test_parametr_od_odswieza_wszystko_od_wczytanej_wiadomosci(
    client: TestClient, settings: Settings
) -> None:
    rozmowa = _rozmowa_z_historia(client, settings, pary=25)
    pierwsza = client.get(f"/api/conversations/{rozmowa}", params={"limit": 20}).json()
    druga = client.get(
        f"/api/conversations/{rozmowa}", params={"limit": 20, "przed": pierwsza["historia"]["najstarszy"]}
    ).json()

    odswiezona = client.get(
        f"/api/conversations/{rozmowa}", params={"od": druga["historia"]["najstarszy"]}
    ).json()

    assert _teksty(odswiezona) == _teksty(druga) + _teksty(pierwsza)
    assert odswiezona["historia"]["najstarszy"] == druga["historia"]["najstarszy"]


def test_parametr_od_nie_zwraca_wiecej_niz_limit_maksymalny(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    rozmowa = _rozmowa_z_historia(client, settings, pary=25)
    pelna = client.get(f"/api/conversations/{rozmowa}", params={"limit": 1000}).json()
    monkeypatch.setattr("nexus.api.conversations.HISTORIA_MAX", 10)

    odswiezona = client.get(
        f"/api/conversations/{rozmowa}", params={"od": pelna["historia"]["najstarszy"]}
    ).json()

    assert len(_teksty(pelna)) == 50 and len(_teksty(odswiezona)) == 10


def test_okno_nie_rozcina_zadania_agenta_na_dwie_strony(client: TestClient, settings: Settings) -> None:
    rozmowa = client.post("/api/conversations", json={}, headers=HEADERS).json()["id"]

    async def dopisz(session: Any) -> None:
        zadanie = uuid.uuid4()
        session.add(Run(id=zadanie, conversation_id=uuid.UUID(rozmowa), status="done"))
        session.add(
            Message(
                conversation_id=uuid.UUID(rozmowa),
                run_id=zadanie,
                role="user",
                kind="user",
                content=[{"type": "text", "text": "długie zadanie"}],
                meta={"text": "długie zadanie"},
            )
        )
        for numer in range(30):
            session.add(
                Message(
                    conversation_id=uuid.UUID(rozmowa),
                    run_id=zadanie,
                    role="assistant",
                    kind="assistant",
                    content=[{"type": "text", "text": f"krok {numer}"}],
                )
            )

    _zapisz(settings, dopisz)

    strona = client.get(f"/api/conversations/{rozmowa}", params={"limit": 20}).json()

    assert [tura["type"] for tura in strona["turns"]] == ["user", "assistant"]
    assert len(_teksty(strona)) == 31
    assert strona["historia"]["ma_wiecej"] is False


def test_przed_i_od_wykluczaja_sie_a_limit_ma_dolna_granice(client: TestClient, settings: Settings) -> None:
    rozmowa = _rozmowa_z_historia(client, settings, pary=1)

    assert client.get(f"/api/conversations/{rozmowa}", params={"przed": 5, "od": 2}).status_code == 422
    assert client.get(f"/api/conversations/{rozmowa}", params={"limit": 5}).status_code == 422


def test_lista_rozmow_idzie_strona_po_stronie_po_kursorze(client: TestClient, settings: Settings) -> None:
    async def dopisz(session: Any) -> None:
        wspolny_czas = utcnow()
        for numer in range(5):
            session.add(
                Conversation(
                    owner_id=uuid.UUID("00000000-0000-0000-0000-0000000000a1"),
                    title=f"rozmowa {numer}",
                    updated_at=wspolny_czas - timedelta(minutes=numer // 2),
                )
            )

    _zapisz(settings, dopisz)

    pierwsza = client.get("/api/conversations", params={"limit": 2}).json()
    zebrane = list(pierwsza)
    while len(zebrane) < 5:
        ostatnia = zebrane[-1]
        nastepna = client.get(
            "/api/conversations",
            params={"limit": 2, "przed_czas": ostatnia["updated_at"], "przed_id": ostatnia["id"]},
        ).json()
        assert nastepna, "kursor przestał zwracać pozycje przed końcem listy"
        zebrane.extend(nastepna)

    assert len(pierwsza) == 2
    assert len({pozycja["id"] for pozycja in zebrane}) == len(zebrane) == 5

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
