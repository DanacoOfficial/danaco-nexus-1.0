"""Rejestracja wydaje sesję portalu i aplikacji, zastępuje sesję konta próbnego i zwraca bezpieczny powrót."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.portal import konta

HASLO = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}


@pytest.fixture(autouse=True)
def _srodowisko(monkeypatch: pytest.MonkeyPatch) -> None:
    for nazwa in ("NEXUS_PORTAL_ZGODA_REGULAMINU", "NEXUS_PORTAL_REJESTRACJA"):
        monkeypatch.delenv(nazwa, raising=False)
    monkeypatch.setenv("NEXUS_PORTAL_PUBLIC_URL", "https://danaco-nexus.pl")


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    settings = Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'rejestracja.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        qdrant_url="http://127.0.0.1:1",
    )
    with TestClient(create_app(settings)) as test_client:
        yield test_client


def zarejestruj(client: TestClient, email: str, **pola: object):
    return client.post(
        "/api/portal/konto/rejestracja",
        json={"email": email, "password": HASLO, "name": "Anna Kowalska", **pola},
        headers=HEADERS,
    )


def test_rejestracja_wydaje_sesje_portalu_i_aplikacji(client: TestClient) -> None:
    odpowiedz = zarejestruj(client, "nowa@example.com")
    assert odpowiedz.status_code == 201, odpowiedz.text
    ustawione = odpowiedz.headers.get_list("set-cookie")
    assert any(naglowek.startswith("nexus_portal=") for naglowek in ustawione)
    assert any(naglowek.startswith("nexus_session=") for naglowek in ustawione)
    # Okno aplikacji wpuszcza nowe konto bez drugiego logowania.
    ja = client.get("/api/auth/me")
    assert ja.status_code == 200, ja.text
    assert ja.json()["username"] == "Anna Kowalska"
    assert ja.json()["gosc"] == ""


def test_rejestracja_z_przegladarki_goscia_zastepuje_konto_probne(client: TestClient) -> None:
    gosc = client.post("/api/auth/gosc", headers=HEADERS)
    assert gosc.status_code == 200, gosc.text
    assert client.get("/api/auth/me").json()["gosc"] == "1"
    assert zarejestruj(client, "z-proby@example.com").status_code == 201
    ja = client.get("/api/auth/me").json()
    assert ja["gosc"] == ""
    assert ja["username"] == "Anna Kowalska"


def test_rejestracja_zwraca_tylko_bezpieczny_adres_powrotu(client: TestClient) -> None:
    dobra = zarejestruj(client, "powrot@example.com", next="/m/platnosci?plan=pro")
    assert dobra.json()["dalej"] == "/m/platnosci?plan=pro"
    for zly in ("https://obca.example/", "//obca.example/", "/\\obca.example", "platnosci"):
        assert konta.bezpieczny_adres(zly) == "", zly
    bez = zarejestruj(client, "bez-powrotu@example.com")
    assert bez.json()["dalej"] == ""
