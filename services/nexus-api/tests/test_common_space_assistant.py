# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_common_space_assistant.py
# Responsibility:   Implements test_common_space_assistant.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Jeden asystent na użytkownika: Nexus, Nexus One i Nexus Mail dzielą pamięć konta Home.

Gdzie użytkownik jest, tam jest jego osobisty asystent: rozmowy, pliki i baza wiedzy należą do przestrzeni
konta (``sub`` Home → ``konta.przestrzen``), niezależnie od klienta, który woła API. Klient (``nexus-mail-*``,
``nexus-one-*``) zmienia tylko znacznik ``zrodlo`` rozmowy, nigdy właściciela. Izolacja między użytkownikami
opiera się na tym samym ``owner_id``.
"""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from home_mock import AtrapaHome
from session_help import zaloguj
from sqlalchemy import select

from nexus.agent.runner import katalog_sesji_konta
from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Conversation, Database
from nexus.home import accounts as konta

WYSTAWCA = "https://test.danaco-nexus.pl"
HEADERS = {"X-Nexus-Request": "1"}


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=WYSTAWCA,
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        agent_piaskownica=False,
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings), base_url=WYSTAWCA) as test_client:
        yield test_client


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _wlasciciele(settings: Settings) -> dict[str, uuid.UUID]:
    async def wykonaj() -> dict[str, uuid.UUID]:
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            async with database.session() as session:
                wiersze = (await session.scalars(select(Conversation))).all()
            return {str(w.id): w.owner_id for w in wiersze}
        finally:
            await database.close()

    return asyncio.run(wykonaj())


def test_rozmowy_ze_wszystkich_klientow_naleza_do_jednej_przestrzeni(
    client: TestClient, settings: Settings, home: AtrapaHome
) -> None:
    konto = home.konto(plan="professional", nexus_active=True, saldo=50).sub
    z_poczty = _bearer(home.token_dostepu(konto, klient="nexus-mail-web"))
    z_przegladarki = _bearer(home.token_dostepu(konto, klient="nexus-one-desktop"))
    poczta = client.post("/api/conversations", json={"title": "Z poczty"}, headers=z_poczty).json()
    przegladarka = client.post("/api/conversations", json={"title": "Z przeglądarki"}, headers=z_przegladarki)
    zaloguj(client, konto)
    aplikacja = client.post("/api/conversations", json={"title": "Z aplikacji"}, headers=HEADERS).json()

    # Jedno konto Home → jedna przestrzeń, bez względu na klienta; klient zmienia tylko znacznik źródła.
    wlasciciele = _wlasciciele(settings)
    oczekiwany = konta.przestrzen(settings, konto)
    assert {wlasciciele[r["id"]] for r in (poczta, przegladarka.json(), aplikacja)} == {oczekiwany}
    zrodla = {w["id"]: w["zrodlo"] for w in client.get("/api/conversations").json()}
    assert zrodla == {poczta["id"]: "nexus-mail", przegladarka.json()["id"]: "nexus-one", aplikacja["id"]: ""}
    # Zapis sesji CLI (kontekst rozmów) leży w katalogu tej samej przestrzeni dla każdego klienta.
    assert katalog_sesji_konta(settings.claude_profile_dir, oczekiwany) == katalog_sesji_konta(
        settings.claude_profile_dir, wlasciciele[poczta["id"]]
    )


def test_inny_uzytkownik_nie_widzi_rozmow_ani_ich_nie_otworzy(client: TestClient, home: AtrapaHome) -> None:
    anna = home.konto(plan="professional", nexus_active=True, saldo=50).sub
    jan = home.konto(plan="professional", nexus_active=True, saldo=50).sub
    rozmowa = client.post(
        "/api/conversations",
        json={"title": "Prywatna"},
        headers=_bearer(home.token_dostepu(anna, klient="nexus-mail-web")),
    ).json()["id"]
    for klient in ("nexus-mail-web", "nexus-one-desktop"):
        naglowek = _bearer(home.token_dostepu(jan, klient=klient))
        assert client.get("/api/conversations", headers=naglowek).json() == []
        assert client.get(f"/api/conversations/{rozmowa}", headers=naglowek).status_code == 404
    zaloguj(client, jan)
    assert client.get("/api/conversations").json() == []


def test_konto_wlasciciela_instalacji_ma_ta_sama_przestrzen_w_kazdym_kliencie(settings: Settings) -> None:
    settings.admin_sub = str(uuid.uuid4())
    sub = uuid.UUID(settings.admin_sub)
    assert konta.przestrzen(settings, sub) == ADMIN_OWNER
    assert konta.konto_home(settings, ADMIN_OWNER) == sub

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
