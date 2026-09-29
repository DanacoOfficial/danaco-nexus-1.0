"""Akceptacja regulaminu przy rejestracji: przełącznik, odmowa bez zgody i zapis w rejestrze zgód."""

from __future__ import annotations

import asyncio
import re
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Database
from nexus.models.portal import PortalUser
from nexus.models.zgody import PortalZgoda
from nexus.portal import konta, zgody
from nexus.portal.korespondencja import REGULAMIN_DATA, REGULAMIN_WERSJA
from nexus.portal.ustawienia import portal_settings

HASLO = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
PRZELACZNIK = "NEXUS_PORTAL_ZGODA_REGULAMINU"
TRESC_PRAWNA = Path(__file__).resolve().parents[2] / "frontend" / "src" / "portal" / "tresc-prawna.ts"


@pytest.fixture(autouse=True)
def _srodowisko(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv(PRZELACZNIK, raising=False)
    monkeypatch.delenv("NEXUS_PORTAL_REJESTRACJA", raising=False)
    monkeypatch.setenv("NEXUS_PORTAL_PUBLIC_URL", "https://danaco-nexus.pl")


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'zgody.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        qdrant_url="http://127.0.0.1:1",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client


def rejestracja(client: TestClient, email: str, **pola: object):
    return client.post(
        "/api/portal/konto/rejestracja",
        json={"email": email, "password": HASLO, "name": "Anna Kowalska", **pola},
        headers=HEADERS,
    )


def zgody_w_bazie(settings: Settings) -> list[PortalZgoda]:
    async def odczyt() -> list[PortalZgoda]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = list((await session.scalars(select(PortalZgoda))).all())
        await database.close()
        return wynik

    return asyncio.run(odczyt())


def konta_w_bazie(settings: Settings) -> list[str]:
    async def odczyt() -> list[str]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = list((await session.scalars(select(PortalUser.email))).all())
        await database.close()
        return wynik

    return asyncio.run(odczyt())


def test_bez_przelacznika_rejestracja_dziala_jak_dotad(client: TestClient, settings: Settings) -> None:
    odpowiedz = rejestracja(client, "bez-zgody@example.com")
    assert odpowiedz.status_code == 201, odpowiedz.text
    assert zgody_w_bazie(settings) == []
    stan = client.get("/api/portal/stan").json()["zgoda_regulaminu"]
    assert stan["wymagana"] is False
    assert stan["wersja"] == REGULAMIN_WERSJA


def test_wlaczony_wymog_odrzuca_rejestracje_bez_akceptacji(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv(PRZELACZNIK, "1")
    odpowiedz = rejestracja(client, "odmowa@example.com")
    assert odpowiedz.status_code == 422
    assert "akceptację regulaminu" in odpowiedz.json()["detail"]
    odpowiedz = rejestracja(client, "odmowa@example.com", akceptacja_regulaminu=False)
    assert odpowiedz.status_code == 422
    # Odmowa nie zakłada konta i nie wydaje sesji.
    assert "odmowa@example.com" not in konta_w_bazie(settings)
    assert "nexus_portal" not in odpowiedz.cookies


def test_akceptacja_zostaje_w_rejestrze_z_wersja_i_brzmieniem(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv(PRZELACZNIK, "1")
    stan = client.get("/api/portal/stan").json()["zgoda_regulaminu"]
    assert stan["wymagana"] is True
    assert stan["tresc"] == zgody.tresc_akceptacji()
    assert REGULAMIN_WERSJA in stan["tresc"]

    odpowiedz = rejestracja(client, "zgoda@example.com", akceptacja_regulaminu=True)
    assert odpowiedz.status_code == 201, odpowiedz.text
    [wpis] = zgody_w_bazie(settings)
    assert str(wpis.user_id) == odpowiedz.json()["id"]
    assert wpis.rodzaj == "rejestracja"
    assert (wpis.regulamin_wersja, wpis.polityka_wersja) == (REGULAMIN_WERSJA, REGULAMIN_WERSJA)
    assert wpis.tresc == stan["tresc"]
    assert wpis.created_at is not None


def test_usuniecie_konta_kasuje_jego_zgody(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv(PRZELACZNIK, "1")
    assert rejestracja(client, "usun@example.com", akceptacja_regulaminu=True).status_code == 201
    assert len(zgody_w_bazie(settings)) == 1
    odpowiedz = client.post(
        "/api/portal/konto/usuniecie",
        json={"password": HASLO, "confirmation": konta.POTWIERDZENIE_USUNIECIA},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert zgody_w_bazie(settings) == []


def test_zapis_odrzuca_nieznany_rodzaj_zgody(settings: Settings) -> None:
    async def zapis() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        async with database.session() as session:
            await zgody.zapisz(session, uuid.uuid4(), "marketing")
        await database.close()

    with pytest.raises(ValueError, match="Nieznany rodzaj zgody"):
        asyncio.run(zapis())


def test_przelacznik_czyta_zwykle_wartosci(monkeypatch: pytest.MonkeyPatch, settings: Settings) -> None:
    for wartosc, oczekiwana in (("1", True), ("tak", True), ("0", False), ("", False), ("coś", False)):
        monkeypatch.setenv(PRZELACZNIK, wartosc)
        assert portal_settings(settings).zgoda_regulaminu is oczekiwana, wartosc


def test_wersja_i_data_zgody_sa_takie_jak_w_dokumentach() -> None:
    zrodlo = TRESC_PRAWNA.read_text(encoding="utf-8")
    regulamin = re.search(r'regulamin: \{ wersja: "([^"]+)", obowiazujeOd: "([^"]+)" \}', zrodlo)
    polityka = re.search(r'prywatnosc: \{ wersja: "([^"]+)", obowiazujeOd: "([^"]+)" \}', zrodlo)
    assert regulamin and polityka, "tresc-prawna.ts nie ma wersji dokumentów w WERSJE"
    assert regulamin.groups() == (REGULAMIN_WERSJA, REGULAMIN_DATA)
    assert zgody.POLITYKA_WERSJA == polityka.group(1)
