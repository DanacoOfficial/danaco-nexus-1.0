# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_credits.py
# Responsibility:   Implements test_credits.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kredyty konta: księga, przydział z planu, obciążenie za pracę i zatrzymanie pustego konta.

Koszt pracy liczy aplikacja według swojego cennika; Nexus Home prowadzi saldo i księgę. Liczy się
to, że saldo nie schodzi poniżej zera, i to, że puste konto nie przyjmuje kolejnego zlecenia.
"""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from nexus_accounts.api.auth import hasher
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Base, Database
from nexus_home.models.accounts import PortalUser
from nexus_home.payments import credits as kredyty

HEADERS = {"X-Nexus-Request": "1"}
HASLO = "Haslo-Konta-Kredytow-2026!"
KONTO = uuid.UUID("7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f")


@pytest.fixture
def baza(tmp_path: Path) -> Database:
    database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'kredyty.db').as_posix()}")

    async def utworz() -> None:
        async with database.engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    asyncio.run(utworz())
    return database


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus-home.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        yield test_client


def zaloguj(client: TestClient, settings: Settings) -> None:
    """Zakłada konto ``KONTO`` i loguje je sesją Nexus Home."""

    async def zaloz() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                session.add(
                    PortalUser(id=KONTO, email="kredyty@example.com", password_hash=hasher.hash(HASLO))
                )
        finally:
            await database.close()

    asyncio.run(zaloz())
    odpowiedz = client.post(
        "/api/account/login", json={"email": "kredyty@example.com", "password": HASLO}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200, odpowiedz.text


def test_przydzial_zuzycie_i_ksiega(baza: Database) -> None:
    konto = uuid.uuid4()

    async def przebieg() -> None:
        assert (await kredyty.stan(baza, konto)).saldo == 0
        await kredyty.przydziel(baza, konto, 100, "zakup", "Pakiet testowy")
        assert (await kredyty.stan(baza, konto)).saldo == 100

        zadanie = uuid.uuid4()
        saldo = await kredyty.obciaz(
            baza, konto, 30, "Praca agenta", zadanie, {"uzycie": {"output_tokens": 6000}}
        )
        assert saldo == 70
        biezacy = await kredyty.stan(baza, konto)
        assert (biezacy.saldo, biezacy.przydzielone, biezacy.zuzyte) == (70, 100, 30)

        wpisy = await kredyty.historia(baza, konto)
        assert [wpis["powod"] for wpis in wpisy] == ["przebieg", "zakup"]
        assert wpisy[0]["zmiana"] == -30 and wpisy[0]["saldo_po"] == 70
        assert (wpisy[0]["opis"], wpisy[0]["run_id"]) == ("Praca agenta", str(zadanie))
        assert wpisy[1]["zmiana"] == 100
        # Obciążenie zerowe niczego nie zapisuje.
        assert await kredyty.obciaz(baza, konto, 0, "Nic") == 70
        assert len(await kredyty.historia(baza, konto)) == 2

    asyncio.run(przebieg())


def test_saldo_nie_schodzi_ponizej_zera(baza: Database) -> None:
    """Przebieg droższy niż saldo zabiera resztę, ale nie tworzy długu na koncie."""
    konto = uuid.uuid4()

    async def przebieg() -> None:
        await kredyty.przydziel(baza, konto, 10, "zakup")
        await kredyty.obciaz(baza, konto, 500, "Praca agenta")
        assert (await kredyty.stan(baza, konto)).saldo == 0
        assert (await kredyty.historia(baza, konto))[0]["zmiana"] == -10

    asyncio.run(przebieg())


def test_nowe_konto_bez_przydzialu_nie_przyjmuje_zlecenia(baza: Database) -> None:
    """Kredyty przychodzą wyłącznie z planu z asystentem albo z przedłużenia — nie ma startu."""
    konto = uuid.uuid4()

    async def przebieg() -> None:
        with pytest.raises(kredyty.BrakKredytow):
            await kredyty.sprawdz_przed_zleceniem(baza, konto)
        assert (await kredyty.stan(baza, konto)).saldo == 0
        assert await kredyty.historia(baza, konto) == []

    asyncio.run(przebieg())


@pytest.mark.parametrize(
    ("plan", "oczekiwane"),
    [("free", 0), ("standard", 0), ("premium", 4_000), ("professional", 20_000), ("ultra", 80_000)],
)
def test_kredyty_planu_wedlug_krotnosci_agenta(baza: Database, plan: str, oczekiwane: int) -> None:
    """Podstawą jest zakres dawnego planu Osobisty (4000); premium ×1, professional ×5, ultra ×20."""
    konto = uuid.uuid4()

    async def przebieg() -> None:
        assert await kredyty.przydziel_z_planu(baza, konto, plan, "odnowienie") == oczekiwane

    asyncio.run(przebieg())


def test_zuzyte_konto_nie_przyjmuje_zlecenia(baza: Database) -> None:
    """Po wyczerpaniu przydziału konto dostaje odmowę."""
    konto = uuid.uuid4()

    async def przebieg() -> None:
        await kredyty.przydziel(baza, konto, 5, "odnowienie")
        await kredyty.obciaz(baza, konto, 5, "Praca agenta")
        assert (await kredyty.stan(baza, konto)).saldo == 0

        with pytest.raises(kredyty.BrakKredytow) as blad:
            await kredyty.sprawdz_przed_zleceniem(baza, konto)
        assert blad.value.status == 402
        # Komunikat mówi o dostępie, nie o kredytach: jednostka rozliczeniowa jest nasza,
        # a użytkownik nigdy nie widzi jej liczby, więc nie ma jej po czym rozpoznać.
        tresc = str(blad.value).lower()
        assert "kredyt" not in tresc
        assert "wyczerpały" in tresc
        assert "dokup dostęp" in tresc and "wyższy plan" in tresc

    asyncio.run(przebieg())


def test_saldo_mniejsze_od_kosztu_nie_jest_wyczerpaniem() -> None:
    """Konto z kilkoma kredytami i droższym zadaniem słyszy „nie wystarczą”, nie „wyczerpały się”."""
    za_malo = str(kredyty.BrakKredytow(3, 6))
    assert za_malo == kredyty.KOMUNIKAT_ZA_MALO
    assert "wyczerpa" not in za_malo
    assert "dokup dostęp" in za_malo.lower() and "wyższy plan" in za_malo
    # Saldo poniżej progu zlecenia to wyczerpanie, nawet gdy znany jest koszt zadania.
    assert str(kredyty.BrakKredytow(0, 6)) == kredyty.KOMUNIKAT_WYCZERPANY
    assert str(kredyty.BrakKredytow(0)) == kredyty.KOMUNIKAT_WYCZERPANY


def test_przydzial_z_planu_uzywa_katalogu(baza: Database) -> None:
    konto = uuid.uuid4()

    async def przebieg() -> None:
        from nexus_home.payments.plans import pozycja_katalogu

        saldo = await kredyty.przydziel_z_planu(baza, konto, "professional", "odnowienie")
        assert saldo == pozycja_katalogu("professional").kredyty_okresowo
        # Nieznany plan niczego nie dopisuje — nie ma z czego wziąć zakresu.
        assert await kredyty.przydziel_z_planu(baza, konto, "nie-ma-takiego") == saldo
        assert len(await kredyty.historia(baza, konto)) == 1

    asyncio.run(przebieg())


def test_konta_nie_dzielą_salda(baza: Database) -> None:
    pierwsze, drugie = uuid.uuid4(), uuid.uuid4()

    async def przebieg() -> None:
        await kredyty.przydziel(baza, pierwsze, 100, "zakup")
        assert (await kredyty.stan(baza, drugie)).saldo == 0
        await kredyty.obciaz(baza, pierwsze, 40, "Praca agenta")
        assert (await kredyty.stan(baza, drugie)).saldo == 0
        assert (await kredyty.stan(baza, pierwsze)).saldo == 60

    asyncio.run(przebieg())


# --- zakres planów ---------------------------------------------------------------------


def test_przestrzen_i_funkcje_rosna_wraz_z_planem() -> None:
    """Przestrzeń według umowy planów; wersje i synchronizacja od planu Professional."""
    from nexus_home.payments.permissions import limity_planu, opis_przestrzeni

    kody = ("free", "standard", "premium", "professional", "ultra")
    przestrzen = [limity_planu(kod, "aktywna").przestrzen_mb for kod in kody]
    assert przestrzen == [0, 100, 1_024, 2_048, 2_048]
    assert limity_planu("premium", "aktywna").wersjonowanie is False
    assert limity_planu("professional", "aktywna").wersjonowanie is True
    assert opis_przestrzeni(100) == "100 MB"
    assert opis_przestrzeni(1024) == "1 GB"
    assert opis_przestrzeni(10240) == "10 GB"


def test_poczta_w_kazdym_planie_takze_bez_oplaty() -> None:
    """Nexus Mail w każdym planie, także free i dla konta bez opłaconego planu (umowa planów)."""
    from nexus_home.payments.permissions import limity_planu

    assert limity_planu("premium", "brak").skrzynki == 1
    for kod in ("free", "standard", "premium", "professional", "ultra"):
        assert limity_planu(kod, "aktywna").skrzynki == 1


def test_bez_oplaty_konto_pracuje_na_planie_free() -> None:
    from nexus_home.payments.permissions import limity_planu

    for status in ("brak", "anulowana", "niepelna"):
        limity = limity_planu("ultra", status)
        assert (limity.plan, limity.uslugi, limity.krotnosc_agenta) == ("free", (), 0)
    assert limity_planu("ultra", "zalegla").plan == "ultra"


# --- Dostęp bez liczb i doładowanie kwotą ------------------------------------------


def test_doladowanie_tylko_kwotami_z_cennika_po_30_kredytow_za_zlotowke() -> None:
    """Cennik z 28.09.2026: 20, 50, 100, 150 albo 200 zł; 1 zł = 30 kredytów, bez progów."""
    from nexus_home.payments import credits as ksiega

    assert ksiega.KWOTY_DOLADOWANIA_GR == (2_000, 5_000, 10_000, 15_000, 20_000)
    assert [ksiega.kredyty_za_kwote(gr) for gr in ksiega.KWOTY_DOLADOWANIA_GR] == [
        600,
        1_500,
        3_000,
        4_500,
        6_000,
    ]
    assert ksiega.KWOTY_SZYBKIE_GR == ksiega.KWOTY_DOLADOWANIA_GR


def test_kwota_spoza_cennika_nie_daje_dostepu() -> None:
    from nexus_home.payments import credits as ksiega

    for kwota in (0, 1_000, 1_999, 2_500, 20_001, 50_000):
        assert ksiega.kredyty_za_kwote(kwota) == 0, kwota


@pytest.mark.asyncio
async def test_kasa_odrzuca_kwote_spoza_cennika() -> None:
    """Kwota spoza cennika kończy się czytelnym błędem danych (400), zanim cokolwiek pójdzie do Stripe."""
    from nexus_home.payments.client import BladStripe
    from nexus_home.payments.services import rozpocznij_doladowanie

    with pytest.raises(BladStripe) as blad:
        await rozpocznij_doladowanie(None, None, None, None, "konto", 2_500)  # type: ignore[arg-type]
    assert blad.value.status == 400 and "20, 50, 100, 150, 200 zł" in str(blad.value)


def test_udzial_zuzycia_bez_przydzialu_to_zero() -> None:
    """Konto bez przydziału nie może pokazywać pełnego zużycia — nie ma czego dzielić."""
    from nexus_home.payments.credits import StanKredytow, udzial_zuzycia

    assert udzial_zuzycia(StanKredytow(saldo=0, przydzielone=0, zuzyte=0)) == 0.0
    assert udzial_zuzycia(StanKredytow(saldo=500, przydzielone=2_000, zuzyte=1_500)) == 0.75
    # Zużycie ponad przydział (korekty, doliczenia) nie wychodzi poza pełny pasek.
    assert udzial_zuzycia(StanKredytow(saldo=0, przydzielone=100, zuzyte=250)) == 1.0


def test_api_kredytow_nie_wystawia_zadnych_liczb(client: TestClient, settings: Settings) -> None:
    """Saldo, przydział i koszt pojedynczej pracy zostają po stronie serwera."""
    zaloguj(client, settings)

    dane = client.get("/api/account/payments/credits").json()
    assert set(dane) == {"zuzycie", "stan", "wyczerpane", "historia", "doladowanie"}
    assert 0.0 <= dane["zuzycie"] <= 1.0
    assert dane["stan"] in {"w_porzadku", "konczy_sie", "wyczerpany"}
    assert dane["doladowanie"]["minimum_gr"] == 2_000
    # Konto bez planu z asystentem nie ma czego przedłużać.
    assert dane["doladowanie"]["dostepne"] is False
    for wpis in dane["historia"]:
        assert set(wpis) == {"powod", "opis", "kiedy"}, "historia nie może nieść wartości"


def test_nowe_konto_bez_komunikatu_o_wyczerpaniu(client: TestClient, settings: Settings) -> None:
    """Konto bez przydziału (plan bez asystenta) nie jest „wyczerpane” — nie miało czego zużyć.

    Dopiero konto, które zużyło przydział, widzi komunikat o wyczerpaniu dostępu.
    """
    zaloguj(client, settings)

    dane = client.get("/api/account/payments/credits").json()
    assert (dane["stan"], dane["wyczerpane"]) == ("w_porzadku", False)
    assert dane["zuzycie"] == 0.0

    async def zuzyj_przydzial() -> None:
        database = Database(settings.database_url)
        try:
            await kredyty.przydziel(database, KONTO, 50, "odnowienie", "Plan Personal Premium")
            await kredyty.obciaz(database, KONTO, 40, "Praca agenta")
        finally:
            await database.close()

    asyncio.run(zuzyj_przydzial())
    dane = client.get("/api/account/payments/credits").json()
    assert (dane["stan"], dane["zuzycie"]) == ("w_porzadku", 0.8)
    asyncio.run(dociagnij(settings, 3))
    dane = client.get("/api/account/payments/credits").json()
    assert (dane["stan"], dane["zuzycie"]) == ("konczy_sie", 0.86)
    asyncio.run(dociagnij(settings, 7))
    dane = client.get("/api/account/payments/credits").json()
    assert (dane["stan"], dane["wyczerpane"]) == ("wyczerpany", True)
    assert [wpis["powod"] for wpis in dane["historia"]] == ["przebieg", "przebieg", "przebieg", "odnowienie"]


async def dociagnij(settings: Settings, ile: int) -> None:
    database = Database(settings.database_url)
    try:
        await kredyty.obciaz(database, KONTO, ile, "Praca agenta")
    finally:
        await database.close()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
