# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_account.py
# Responsibility:   Implements test_account.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ustawienia konta: profil z Nexus Home, preferencje, sesje i eksport danych.

Profil, hasło, plan i płatności zmienia się w panelu konta Nexus Home; Nexus pokazuje profil
i prowadzi preferencje, sesje przeglądarek i eksport. Preferencje przeżywają wylogowanie,
a obce klucze są odrzucane.
"""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from home_mock import ADRES, AtrapaHome
from session_help import zaloguj, zaloguj_administratora, zaloguj_przez_home
from sqlalchemy import update

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Database, UserSession, utcnow
from nexus.home import accounts as konta
from nexus.home import sessions as sesje
from nexus.models.accounts_home import KontoHome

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
        agent_piaskownica=False,
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    async def przygotuj() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        await database.close()

    asyncio.run(przygotuj())
    with TestClient(create_app(settings)) as test_client:
        zaloguj_administratora(test_client)
        yield test_client


def test_profil_administratora_nie_jest_kontem_klienta(client: TestClient) -> None:
    dane = client.get("/api/account").json()
    assert dane == {
        "nazwa": "Administrator",
        "email": "",
        "plan": "administrator",
        "asystent": True,
        "plany": f"{ADRES}/account/plans",
        "wlasne_konto": False,
        "panel_konta": "/api/auth/home/account",
    }
    # Profil i hasło zmienia się w panelu konta Nexus Home, nie tutaj.
    assert client.patch("/api/account", json={"name": "Inny"}, headers=HEADERS).status_code == 405
    assert client.post("/api/account/password", json={}, headers=HEADERS).status_code == 404


def test_profil_konta_klienta_z_pamieci_kont_home(client: TestClient, home: AtrapaHome) -> None:
    konto = home.konto(name="Anna Kowalska", email="anna@example.com")
    asyncio.run(
        _zapamietaj(
            client,
            konto.sub,
            {"name": "Anna Kowalska", "email": "anna@example.com", "plan": "pro", "nexus_uslugi": ["agent"]},
        )
    )
    zaloguj(client, konto.sub)
    assert client.get("/api/account").json() == {
        "nazwa": "Anna Kowalska",
        "email": "anna@example.com",
        "plan": "pro",
        "asystent": True,
        "plany": f"{ADRES}/account/plans",
        "wlasne_konto": True,
        "panel_konta": "/api/auth/home/account",
    }


async def _zapamietaj(client: TestClient, sub: uuid.UUID, dane: dict[str, object]) -> None:
    database = Database(client.app.state.settings.database_url)  # type: ignore[attr-defined]
    await konta.zapisz(database, sub, {**dane, "dostep": True})
    await database.close()


async def _konto_home(client: TestClient, sub: uuid.UUID) -> KontoHome | None:
    database = Database(client.app.state.settings.database_url)  # type: ignore[attr-defined]
    wpis = await konta.pobierz(database, sub)
    await database.close()
    return wpis


async def _postarz_sesje(client: TestClient) -> None:
    database = Database(client.app.state.settings.database_url)  # type: ignore[attr-defined]
    async with database.session() as session:
        await session.execute(
            update(UserSession).values(home_sprawdzono_at=utcnow() - sesje.CO_ILE_SPRAWDZAC * 2)
        )
    await database.close()


def test_logowanie_przez_home_bierze_plan_z_decyzji_dostepu(client: TestClient, home: AtrapaHome) -> None:
    """Token Home niesie tylko tożsamość; plan i usługi Nexus zapisuje z ``/api/access``."""
    konto = home.plan(None, "ultra", "aktywna", name="Ewa", email="ewa@example.com")
    powrot = zaloguj_przez_home(client, home, konto.sub)
    assert powrot.status_code == 302 and "blad=" not in powrot.headers["location"]
    assert ("GET", f"/api/access/accounts/{konto.sub}") in home.wywolania
    wpis = asyncio.run(_konto_home(client, konto.sub))
    assert wpis is not None
    assert (wpis.plan, wpis.uslugi, wpis.krotnosc_agenta) == ("ultra", ["agent"], 20)
    assert (wpis.email, wpis.nazwa, wpis.aktywne) == ("ewa@example.com", "Ewa", True)


def test_logowanie_przez_home_bez_dostepu_jest_odrzucone(client: TestClient, home: AtrapaHome) -> None:
    konto = home.konto(aktywne=False)
    powrot = zaloguj_przez_home(client, home, konto.sub)
    assert powrot.status_code == 302 and "blad=brak-dostepu" in powrot.headers["location"]


def test_odswiezenie_sesji_konczy_ja_przy_odmowie_dostepu(client: TestClient, home: AtrapaHome) -> None:
    """Refresh token przechodzi, ale decyzja ``/api/access`` odmawia: sesja Nexusa się kończy."""
    konto = home.konto()
    zaloguj_przez_home(client, home, konto.sub)
    assert client.get("/api/auth/me").status_code == 200
    home.konto(konto.sub, istnieje=False)
    asyncio.run(_postarz_sesje(client))
    assert client.get("/api/auth/me").status_code == 401


def test_preferencje_maja_wartosci_domyslne_i_zapisuja_sie(client: TestClient) -> None:
    domyslne = client.get("/api/account/preferences").json()
    assert domyslne["motyw"] == "dark"
    assert domyslne["wysylka"] == "enter"
    assert domyslne["ograniczony_ruch"] is False

    zapisane = client.put(
        "/api/account/preferences",
        json={"wysylka": "ctrl-enter", "ograniczony_ruch": True},
        headers=HEADERS,
    )
    assert zapisane.status_code == 200, zapisane.text
    assert zapisane.json()["wysylka"] == "ctrl-enter"

    # Zapis jest scaleniem, nie podmianą całości: motyw zostaje na swojej wartości.
    po_drugim = client.put("/api/account/preferences", json={"motyw": "light"}, headers=HEADERS).json()
    assert po_drugim == {**domyslne, "wysylka": "ctrl-enter", "ograniczony_ruch": True, "motyw": "light"}
    assert client.get("/api/account/preferences").json()["motyw"] == "light"


def test_preferencje_odrzucaja_obce_klucze_i_zle_typy(client: TestClient) -> None:
    obcy = client.put("/api/account/preferences", json={"cokolwiek": "1"}, headers=HEADERS)
    assert obcy.status_code == 422
    assert "Nieznane ustawienie" in obcy.text

    zly_typ = client.put("/api/account/preferences", json={"ograniczony_ruch": "tak"}, headers=HEADERS)
    assert zly_typ.status_code == 422

    poza_wykazem = client.put("/api/account/preferences", json={"motyw": "neonowy"}, headers=HEADERS)
    assert poza_wykazem.status_code == 422


def test_sesje_pokazuja_biezaca_przegladarke(client: TestClient) -> None:
    sesje = client.get("/api/account/sessions").json()
    assert len(sesje) == 1
    assert sesje[0]["biezaca"] is True

    wynik = client.post("/api/account/sessions/end-others", headers=HEADERS).json()
    assert wynik["zakonczone"] == 0
    # Bieżąca sesja ma przeżyć wylogowanie pozostałych.
    assert client.get("/api/account").status_code == 200


def test_eksport_zawiera_profil_preferencje_i_spis_rozmow(client: TestClient) -> None:
    dane = client.get("/api/account/export").json()
    assert set(dane) == {"wygenerowano", "profil", "preferencje", "rozmowy"}
    assert dane["profil"]["nazwa"] == "Administrator"
    assert dane["preferencje"]["motyw"] == "dark"
    assert isinstance(dane["rozmowy"], list)


def test_ustawienia_wymagaja_zalogowania(settings: Settings) -> None:
    with TestClient(create_app(settings)) as anonim:
        assert anonim.get("/api/account").status_code == 401
        assert anonim.get("/api/account/preferences").status_code == 401


def test_katalog_kitu_podaje_presety_z_polskimi_nazwami(client: TestClient) -> None:
    """Moduł Strony pokazuje gotowe układy — nazwy mają być czytelne, nie techniczne."""
    dane = client.get("/api/pages/kit").json()
    assert set(dane) == {"dostepny", "presety", "motywy", "szablony"}
    if not dane["dostepny"]:
        pytest.skip("Danaco Web Kit nie jest zainstalowany na tym serwerze.")
    assert dane["presety"], "zestaw jest zainstalowany, a lista presetów pusta"
    for pozycja in dane["presety"]:
        assert pozycja["nazwa"], pozycja
        # Nazwa techniczna zostaje w osobnym polu, żeby dało się ją podać agentowi.
        assert pozycja["preset"]
    # Kolekcja szablonów otwartych: tylko pozycje z gotową witryną — inne nie dają się
    # wstawić do szkicu bez budowania.
    for pozycja in dane["szablony"]:
        assert pozycja["id"] and pozycja["nazwa"]


def test_katalog_kitu_podaje_sciezki_w_ukladzie_serwera(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Ścieżki presetów i szablonów dla agenta idą z serwera (nowy układ: assets/web/…)."""
    from nexus.tools import kit_www

    web = tmp_path / "programy" / "zasoby" / "web"
    (web / "kit" / "presets" / "law-firm").mkdir(parents=True)
    szablon = web / "kolekcja" / "szablony" / "astro-kancelaria"
    (szablon / "witryna").mkdir(parents=True)
    (szablon / "meta.json").write_text('{"id": "astro-kancelaria", "nazwa": "Kancelaria"}', encoding="utf-8")
    monkeypatch.setattr(kit_www, "KIT", web / "kit")
    monkeypatch.setattr(kit_www, "KOLEKCJA", web / "kolekcja")

    dane = client.get("/api/pages/kit").json()

    assert [p["sciezka"] for p in dane["presety"]] == [str(web / "kit" / "presets" / "law-firm")]
    assert [s["sciezka"] for s in dane["szablony"]] == [str(szablon)]


def test_katalog_kitu_wymaga_zalogowania(settings: Settings) -> None:
    with TestClient(create_app(settings)) as anonim:
        assert anonim.get("/api/pages/kit").status_code == 401

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
