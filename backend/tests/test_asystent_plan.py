"""Asystent według planu w Nexus Home: rozmowy i zlecenia wymagają usługi ``agent``."""

from __future__ import annotations

import asyncio
import uuid

from fastapi.testclient import TestClient
from home_atrapa import ADRES, AtrapaHome
from sesja_pomoc import zaloguj
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401

from nexus.config import Settings
from nexus.db import Database
from nexus.home import asystent, konta

PLANY = f"{ADRES}/konto/plany"


def _wyslij(klient: TestClient) -> object:
    rozmowa = klient.post("/api/conversations", json={}, headers=HEADERS)
    assert rozmowa.status_code == 201, rozmowa.text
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
    profil = client.get("/api/konto").json()
    assert profil["asystent"] is False and profil["plany"] == PLANY


def test_konto_z_usluga_agent_zleca_prace(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    przygotuj_baze(settings)
    konto = home.konto(plan="premium", uslugi=["agent"], krotnosc_agenta=1)
    zaloguj(client, konto.sub)
    assert _wyslij(client).status_code == 202  # type: ignore[attr-defined]
    assert client.get("/api/konto").json()["asystent"] is True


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


def test_home_sprzed_umowy_wpuszcza_oplacony_plan(settings: Settings, home: AtrapaHome) -> None:  # noqa: F811
    """Bez ``nexus_uslugi`` w odpowiedzi Home asystent należy do aktywnego planu płatnego."""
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
    assert z_planem == asystent.DostepAsystenta(asystent=True, krotnosc=None)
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
    assert asystent.adres_planow(Settings(home_url="")) == "https://danaco-nexus.pl/konto/plany"
    assert asystent.adres_planow(Settings(home_url="https://test.danaco-nexus.pl/")) == (
        "https://test.danaco-nexus.pl/konto/plany"
    )
