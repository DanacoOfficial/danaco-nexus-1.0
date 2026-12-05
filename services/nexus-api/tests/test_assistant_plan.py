# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_assistant_plan.py
# Responsibility:   Implements test_assistant_plan.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Asystent według planu w Nexus Home: rozmowy i zlecenia wymagają usługi ``agent``."""

from __future__ import annotations

import asyncio
import uuid

from fastapi.testclient import TestClient
from home_mock import ADRES, AtrapaHome
from session_help import zaloguj, zaloguj_przez_home
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401

from nexus.config import Settings
from nexus.db import Database
from nexus.home import accounts as konta
from nexus.home import assistant as asystent

PLANY = f"{ADRES}/account/plans"


def _wyslij(klient: TestClient) -> object:
    rozmowa = klient.post("/api/conversations", json={}, headers=HEADERS)
    if rozmowa.status_code != 201:
        return rozmowa
    return klient.post(
        f"/api/conversations/{rozmowa.json()['id']}/messages", json={"text": "Streść umowę"}, headers=HEADERS
    )


def test_konto_bez_uslugi_agent_dostaje_402_z_odeslaniem_do_planow(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    przygotuj_baze(settings)
    konto = home.konto(plan="standard", uslugi=[], krotnosc_agenta=0)
    zaloguj(client, konto.sub)
    odmowa = _wyslij(client)
    assert odmowa.status_code == 402  # type: ignore[attr-defined]
    assert odmowa.json() == {  # type: ignore[attr-defined]
        "detail": asystent.KOMUNIKAT_WYMAGANY_PLAN,
        "kod": "wymagany_plan_z_asystentem",
        "plany": PLANY,
    }
    profil = client.get("/api/account").json()
    assert profil["asystent"] is False and profil["plany"] == PLANY


def test_konto_bez_asystenta_wchodzi_do_aplikacji_ale_rozmowy_i_zlecenia_sa_zamkniete(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    """Scenariusz E2E ``konto-bez-asystenta``: logowanie działa, część asystenta odpowiada 402."""
    przygotuj_baze(settings)
    powrot = zaloguj_przez_home(client, home, home.bez_planu().sub)
    assert powrot.status_code == 302, powrot.text
    assert client.get("/api/auth/me").status_code == 200
    for metoda, adres in (
        ("GET", "/api/conversations"),
        ("POST", "/api/conversations"),
        ("GET", f"/api/conversations/{uuid.UUID(int=0)}"),
        ("GET", f"/api/runs/{uuid.UUID(int=0)}"),
    ):
        odpowiedz = client.request(metoda, adres, json={} if metoda == "POST" else None, headers=HEADERS)
        assert odpowiedz.status_code == 402, (adres, odpowiedz.text)
        assert odpowiedz.json()["kod"] == "wymagany_plan_z_asystentem"
        assert odpowiedz.json()["plany"] == PLANY


def test_odczyt_listy_rozmow_nie_pyta_home_na_swiezo(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    """Lista, rozmowa i zlecenie czytają plan z pamięci kont; świeże pytanie Home zostaje dla zapisu."""
    przygotuj_baze(settings)
    konto = home.konto(plan="free", uslugi=[], krotnosc_agenta=0)
    zaloguj(client, konto.sub)
    assert client.post("/api/conversations", json={}, headers=HEADERS).status_code == 402
    przed = len(home.wywolania)
    for _ in range(5):
        assert client.get("/api/conversations").status_code == 402
        assert client.get(f"/api/runs/{uuid.UUID(int=0)}").status_code == 402
    assert home.wywolania[przed:] == []
    home.konto(konto.sub, plan="premium", uslugi=["agent"], krotnosc_agenta=1)
    assert client.post("/api/conversations", json={}, headers=HEADERS).status_code == 201
    assert len(home.wywolania) == przed + 1
    assert client.get("/api/conversations").status_code == 200
    assert len(home.wywolania) == przed + 1


def test_konto_z_usluga_agent_widzi_rozmowy_i_zlecenia(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    przygotuj_baze(settings)
    konto = home.konto(plan="ultra", uslugi=["agent"], krotnosc_agenta=20)
    zaloguj(client, konto.sub)
    assert client.get("/api/conversations").status_code == 200
    assert client.get(f"/api/runs/{uuid.UUID(int=0)}").status_code == 404


def test_konto_z_usluga_agent_zleca_prace(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    przygotuj_baze(settings)
    konto = home.konto(plan="premium", uslugi=["agent"], krotnosc_agenta=1)
    zaloguj(client, konto.sub)
    assert _wyslij(client).status_code == 202  # type: ignore[attr-defined]
    assert client.get("/api/account").json()["asystent"] is True


def test_plan_kupiony_przed_chwila_dziala_od_razu(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    """Pamięć kont mówi „bez asystenta”, ale Home ma już plan — odmowę potwierdza świeża odpowiedź."""
    przygotuj_baze(settings)
    konto = home.konto(plan="free", uslugi=[], krotnosc_agenta=0)
    zaloguj(client, konto.sub)
    assert _wyslij(client).status_code == 402  # type: ignore[attr-defined]
    home.konto(konto.sub, plan="professional", uslugi=["agent"], krotnosc_agenta=5)
    assert _wyslij(client).status_code == 202  # type: ignore[attr-defined]


def test_brak_uslug_w_odpowiedzi_home_zamyka_asystenta(settings: Settings, home: AtrapaHome) -> None:  # noqa: F811
    """Bez ``nexus_uslugi`` w odpowiedzi Home asystent jest zamknięty także dla opłaconego planu."""
    oplacony = home.konto(plan="pro", uslugi=None, krotnosc_agenta=None).sub
    bez_planu = home.bez_planu(uslugi=None, krotnosc_agenta=None).sub

    async def run() -> tuple[asystent.DostepAsystenta, asystent.DostepAsystenta]:
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            return (
                await asystent.dostep(settings, database, oplacony),
                await asystent.dostep(settings, database, bez_planu),
            )
        finally:
            await database.close()

    z_planem, bez = asyncio.run(run())
    assert z_planem == asystent.DostepAsystenta(asystent=False, krotnosc=None)
    assert bez.asystent is False


def test_pamiec_kont_zapisuje_uslugi_i_krotnosc(settings: Settings) -> None:  # noqa: F811
    sub = uuid.uuid4()

    async def run() -> tuple[list[str] | None, int | None, list[str] | None]:
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            wpis = await konta.zapisz(
                database, sub, {"nexus_uslugi": ["agent"], "nexus_krotnosc_agenta": 20, "dostep": True}
            )
            stary = await konta.zapisz(database, uuid.uuid4(), {"plan": "pro", "dostep": True})
            return wpis.uslugi, wpis.krotnosc_agenta, stary.uslugi
        finally:
            await database.close()

    assert asyncio.run(run()) == (["agent"], 20, None)


def test_adres_planow_bez_home_wskazuje_platforme() -> None:
    assert asystent.adres_planow(Settings(home_url="")) == "https://danaco-nexus.pl/account/plans"
    assert asystent.adres_planow(Settings(home_url="https://test.danaco-nexus.pl/")) == (
        "https://test.danaco-nexus.pl/account/plans"
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
