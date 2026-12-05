# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_administration_accounts.py
# Responsibility:   Implements test_administration_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Administracja kontami: ``nexus-home-cli konto pokaz|blokuj|odblokuj|plan`` oraz ``kontrola``."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from nexus_accounts import admin as administracja_kont
from nexus_home import cli
from nexus_home import plans_manual as plany_reczne
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.accounts import PortalSession, PortalUser
from nexus_home.models.administration import CzynnoscAdministratora
from nexus_home.payments import credits as kredyty
from nexus_home.payments.model import STATUS_AKTYWNA, Subskrypcja
from nexus_home.payments.permissions import limity_uzytkownika

HASLO = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
ADRES = "klient@example.com"
INNE_HASLO = "inne-haslo-2026"


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="https://test.danaco-nexus.pl",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        yield test_client


@pytest.fixture
def konto(client: TestClient) -> dict[str, Any]:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"email": ADRES, "password": HASLO, "zgoda": True},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def uruchom(settings: Settings, praca: Any) -> Any:
    """Wykonuje ``praca(database)`` na bazie testu."""

    async def run() -> Any:
        database = Database(settings.database_url)
        try:
            return await praca(database)
        finally:
            await database.close()

    return asyncio.run(run())


def czynnosci(settings: Settings) -> list[CzynnoscAdministratora]:
    async def praca(database: Database) -> list[CzynnoscAdministratora]:
        async with database.session() as session:
            wpisy = await session.scalars(
                select(CzynnoscAdministratora).order_by(CzynnoscAdministratora.created_at)
            )
            return list(wpisy.all())

    return uruchom(settings, praca)


def test_blokada_konczy_sesje_i_zamyka_dostep(
    client: TestClient, settings: Settings, konto: dict[str, Any]
) -> None:
    assert client.get("/api/account/me").status_code == 200
    opis = uruchom(settings, lambda db: administracja_kont.blokuj(db, "KLIENT@example.com", "naduzycie"))
    assert "Konto zablokowane" in opis

    assert client.get("/api/account/me").status_code in (401, 403)
    # Zablokowane konto dostaje ten sam komunikat co błędne hasło (powód zostaje w dzienniku konta).
    logowanie = client.post("/api/account/login", json={"email": ADRES, "password": HASLO}, headers=HEADERS)
    assert logowanie.status_code == 401
    zle = client.post(
        "/api/account/login", json={"email": ADRES, "password": INNE_HASLO}, headers=HEADERS
    )
    assert zle.status_code == 401

    async def sesje(database: Database) -> list[PortalSession]:
        async with database.session() as session:
            return list((await session.scalars(select(PortalSession))).all())

    assert uruchom(settings, sesje) == []
    [wpis] = czynnosci(settings)
    assert (wpis.czynnosc, str(wpis.konto_id), wpis.szczegoly["powod"]) == (
        "blokada",
        konto["id"],
        "naduzycie",
    )
    assert wpis.wykonawca


def test_blokada_i_odblokowanie_nie_dzialaja_dwa_razy(settings: Settings, konto: dict[str, Any]) -> None:
    with pytest.raises(administracja_kont.BladAdministracji, match="nie jest zablokowane"):
        uruchom(settings, lambda db: administracja_kont.odblokuj(db, ADRES, ""))
    uruchom(settings, lambda db: administracja_kont.blokuj(db, ADRES, ""))
    with pytest.raises(administracja_kont.BladAdministracji, match="już zablokowane"):
        uruchom(settings, lambda db: administracja_kont.blokuj(db, ADRES, ""))
    uruchom(settings, lambda db: administracja_kont.odblokuj(db, ADRES, "pomyłka"))
    assert [wpis.czynnosc for wpis in czynnosci(settings)] == ["blokada", "odblokowanie"]


def test_odblokowane_konto_loguje_sie_jak_wczesniej(
    client: TestClient, settings: Settings, konto: dict[str, Any]
) -> None:
    uruchom(settings, lambda db: administracja_kont.blokuj(db, ADRES, ""))
    uruchom(settings, lambda db: administracja_kont.odblokuj(db, ADRES, ""))
    logowanie = client.post("/api/account/login", json={"email": ADRES, "password": HASLO}, headers=HEADERS)
    assert logowanie.status_code == 200


def test_nieznane_konto_to_blad_administratora(settings: Settings, konto: dict[str, Any]) -> None:
    with pytest.raises(administracja_kont.BladAdministracji, match="Nie ma konta"):
        uruchom(settings, lambda db: administracja_kont.pokaz(db, "nikt@example.com"))


def test_plan_bez_limitu_nadany_raz_i_cofniety(settings: Settings, konto: dict[str, Any]) -> None:
    for _ in range(2):
        opis = uruchom(settings, lambda db: plany_reczne.nadaj_plan(db, ADRES, cofnij=False))
        assert "bez_limitu" in opis

    async def stan(database: Database) -> tuple[str, int]:
        limity = await limity_uzytkownika(database, konto["id"])
        return limity.plan, (await kredyty.stan(database, uuid.UUID(konto["id"]))).saldo

    plan, saldo = uruchom(settings, stan)
    assert plan == "bez_limitu" and saldo == 1_000_000, "drugie nadanie nie dopisuje kredytów"

    uruchom(settings, lambda db: plany_reczne.nadaj_plan(db, ADRES, cofnij=True))
    assert uruchom(settings, stan)[0] == "free"
    with pytest.raises(administracja_kont.BladAdministracji, match="nie ma planu"):
        uruchom(settings, lambda db: plany_reczne.nadaj_plan(db, ADRES, cofnij=True))


def test_plan_nie_nadpisuje_subskrypcji_stripe(settings: Settings, konto: dict[str, Any]) -> None:
    async def dodaj(database: Database) -> None:
        async with database.session() as session:
            session.add(
                Subskrypcja(
                    uzytkownik=konto["id"],
                    plan_kod="premium",
                    status=STATUS_AKTYWNA,
                    stripe_subscription_id="sub_test_1",
                )
            )

    uruchom(settings, dodaj)
    with pytest.raises(administracja_kont.BladAdministracji, match="subskrypcję Stripe"):
        uruchom(settings, lambda db: plany_reczne.nadaj_plan(db, ADRES, cofnij=False))


def test_pokaz_podaje_stan_konta_bez_hasla(settings: Settings, konto: dict[str, Any]) -> None:
    uruchom(settings, lambda db: administracja_kont.blokuj(db, ADRES, "test"))
    opis = uruchom(settings, lambda db: administracja_kont.pokaz(db, ADRES))
    assert konto["id"] in opis and "Aktywne: nie" in opis and "Plan: Nexus Free (free)" in opis
    assert "Czynność:" in opis and "blokada" in opis
    assert "argon2" not in opis and HASLO not in opis


def test_polecenie_konto_w_wierszu_polecen(
    settings: Settings,
    konto: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(cli, "get_settings", lambda: settings)
    assert cli.main(["konto", "blokuj", ADRES, "--powod", "test"]) == 0
    assert "Konto zablokowane" in capsys.readouterr().out
    assert cli.main(["konto", "blokuj", ADRES]) == 1
    assert "już zablokowane" in capsys.readouterr().err
    assert cli.main(["konto", "odblokuj", ADRES]) == 0
    assert cli.main(["konto", "plan", ADRES]) == 0
    assert cli.main(["konto", "plan", ADRES, "--cofnij"]) == 0
    assert cli.main(["konto", "pokaz", ADRES]) == 0
    assert ADRES in capsys.readouterr().out

    async def konto_w_bazie(database: Database) -> PortalUser | None:
        async with database.session() as session:
            return await session.scalar(select(PortalUser).where(PortalUser.email == ADRES))

    assert uruchom(settings, konto_w_bazie).active is True


def test_polecenie_kontrola_zbiera_wszystkie_kontrole(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    wywolane: list[str] = []

    def kontrola(nazwa: str, kod: int) -> Any:
        async def wykonaj(dzialanie: str) -> tuple[str, int]:
            wywolane.append(f"{nazwa}:{dzialanie}")
            return f"opis {nazwa}", kod

        return wykonaj

    monkeypatch.setattr(cli, "_platnosci", kontrola("platnosci", 0))
    monkeypatch.setattr(cli, "_usuwanie_sync", kontrola("sync", 1))
    monkeypatch.setattr(cli, "_poczta", kontrola("poczta", 0))
    monkeypatch.setattr(cli, "_wylogowania_zaplecza", kontrola("wylogowania", 0))
    monkeypatch.setattr(cli, "_zdarzenia_aplikacji", kontrola("zdarzenia", 0))
    monkeypatch.setattr(cli, "_zachowanie_danych", kontrola("zachowanie", 0))
    assert cli.main(["kontrola"]) == 1
    wyjscie = capsys.readouterr().out
    assert wywolane == [
        "platnosci:kontrola",
        "sync:kontrola",
        "poczta:kontrola",
        "wylogowania:kontrola",
        "zdarzenia:kontrola",
        "zachowanie:kontrola",
    ]
    assert "[usuwanie-sync] wymaga uwagi" in wyjscie and "[poczta] w porządku" in wyjscie

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
