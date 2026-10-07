"""Przeglądarka na żywo w koncie próbnym (gość): Chromium na serwerze jest zablokowany."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
from test_api import HEADERS, client, login, przygotuj_baze, settings  # noqa: F401

from nexus.api.modules import przegladarka_na_zywo as kanal
from nexus.config import Settings

ORIGIN = {"origin": "http://testserver"}
SCIEZKA = "/api/przegladarka-na-zywo/ws"


@pytest.fixture
def bez_chromium(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Rejestruje próby uruchomienia albo podłączenia przeglądarki; żadna nie sięga Chromium."""
    proby: list[str] = []

    async def otworz(wlasciciel: Any) -> None:
        proby.append("otworz")

    async def uruchom(wlasciciel: Any, adres: str) -> None:
        proby.append("uruchom")

    monkeypatch.setattr(kanal, "otworz_zrodlo", otworz)
    monkeypatch.setattr(kanal, "uruchom_wlasna", uruchom)
    return proby


def test_gosc_dostaje_odmowe_z_komunikatem_i_kodem_zamkniecia(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    bez_chromium: list[str],
) -> None:
    przygotuj_baze(settings)
    assert client.post("/api/auth/gosc", headers=HEADERS).status_code == 200
    with client.websocket_connect(SCIEZKA, headers=ORIGIN) as ws:
        odmowa = ws.receive_json()
        assert odmowa["typ"] == "blad" and odmowa["kod"] == "gosc"
        assert odmowa["komunikat"] == kanal.KOMUNIKAT_GOSC
        assert odmowa["komunikat"] == (
            "Przeglądarka agenta jest dostępna w planach z subskrypcją – wybierz plan w „Twój plan”."
        )
        assert odmowa["plany"] == "/m/plan"
        with pytest.raises(WebSocketDisconnect) as blad:
            ws.receive_json()
        assert blad.value.code == kanal.KOD_GOSC
    assert bez_chromium == [], "konto próbne uruchomiło albo podłączyło Chromium"
    assert kanal._widzowie == {}


def test_gosc_nie_startuje_przegladarki_z_paska_adresu(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    bez_chromium: list[str],
) -> None:
    przygotuj_baze(settings)
    client.post("/api/auth/gosc", headers=HEADERS)
    with client.websocket_connect(SCIEZKA, headers=ORIGIN) as ws:
        ws.receive_json()
        try:
            ws.send_json({"typ": "nawiguj", "adres": "https://example.com"})
        except Exception:  # noqa: BLE001 - gniazdo mogło już zostać zamknięte po odmowie
            pass
    assert bez_chromium == []


def test_zwykle_konto_przechodzi_kontrole_goscia(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    bez_chromium: list[str],
) -> None:
    przygotuj_baze(settings)
    login(client)
    with client.websocket_connect(SCIEZKA, headers=ORIGIN) as ws:
        stan = ws.receive_json()
        assert stan["typ"] == "stan" and stan["aktywna"] is False
    assert "otworz" in bez_chromium
