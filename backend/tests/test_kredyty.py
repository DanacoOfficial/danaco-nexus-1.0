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

from nexus_home.api.app import create_app
from nexus_home.api.auth import hasher
from nexus_home.config import Settings
from nexus_home.db import Base, Database
from nexus_home.models.konta import PortalUser
from nexus_home.platnosci import kredyty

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
        "/api/konto/logowanie", json={"email": "kredyty@example.com", "password": HASLO}, headers=HEADERS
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


def test_nowe_konto_dostaje_przydzial_startowy(baza: Database) -> None:
    """Świeże konto ma móc od razu pracować — inaczej po rejestracji nic się nie dzieje.

    Start to zakres okresu próbnego, a nie pełny przydział planu: pełny przychodzi dopiero
    z opłaconą fakturą, a cennik obiecuje na początek właśnie zakres próbny.
    """
    konto = uuid.uuid4()

    async def przebieg() -> None:
        from nexus_home.platnosci.plany import PLAN_DOMYSLNY, pozycja_katalogu

        await kredyty.sprawdz_przed_zleceniem(baza, konto)
        pozycja = pozycja_katalogu(PLAN_DOMYSLNY)
        assert pozycja is not None and 0 < pozycja.probny_kredyty < pozycja.kredyty_okresowo
        assert (await kredyty.stan(baza, konto)).saldo == pozycja.probny_kredyty
        assert (await kredyty.historia(baza, konto))[0]["powod"] == "start"
        # Przydział startowy jest jednorazowy.
        await kredyty.pierwszy_przydzial(baza, konto)
        assert (await kredyty.stan(baza, konto)).saldo == pozycja.probny_kredyty

    asyncio.run(przebieg())


def test_zakres_probny_tylko_dla_planu_z_okresem_probnym(baza: Database) -> None:
    """Plan bez okresu próbnego nie ma węższego zakresu — dostaje pełny przydział."""
    osobiste, pro = uuid.uuid4(), uuid.uuid4()

    async def przebieg() -> None:
        from nexus_home.platnosci.plany import pozycja_katalogu

        assert await kredyty.przydziel_z_planu(baza, osobiste, "osobisty", "okres-probny", probny=True) == (
            pozycja_katalogu("osobisty").probny_kredyty
        )
        assert await kredyty.przydziel_z_planu(baza, pro, "pro", "okres-probny", probny=True) == (
            pozycja_katalogu("pro").kredyty_okresowo
        )

    asyncio.run(przebieg())


def test_zakup_ani_wpis_zerowy_nie_odbieraja_zakresu_probnego(baza: Database) -> None:
    """Zakres próbny blokuje wyłącznie wcześniejszy przydział, a nie zakup czy wpis zerowy.

    Konto, które najpierw dokupiło dostęp kwotą, a potem zaczęło okres próbny, nie dostało
    nigdy przydziału startowego — faktura otwierająca okres próbny ma mu go dać.
    """
    po_zakupie, po_pustym_przebiegu = uuid.uuid4(), uuid.uuid4()

    async def przebieg() -> None:
        from nexus_home.platnosci.plany import pozycja_katalogu

        probny = pozycja_katalogu("osobisty").probny_kredyty
        await kredyty.przydziel(baza, po_zakupie, 630, "zakup", "Przedłużenie dostępu")
        saldo = await kredyty.pierwszy_przydzial(baza, po_zakupie, "osobisty", "okres-probny")
        assert saldo == 630 + probny
        powody = [wpis["powod"] for wpis in await kredyty.historia(baza, po_zakupie)]
        assert powody == ["okres-probny", "zakup"]

        # Obciążenie przy saldzie zero zapisuje wpis ze zmianą 0 — to nie był przydział.
        await kredyty.obciaz(baza, po_pustym_przebiegu, 5, "Praca agenta")
        saldo = await kredyty.pierwszy_przydzial(baza, po_pustym_przebiegu, "osobisty", "okres-probny")
        assert saldo == probny

    asyncio.run(przebieg())


def test_zuzyte_konto_nie_przyjmuje_zlecenia(baza: Database) -> None:
    """Przydział startowy jest jednorazowy: po wyczerpaniu konto dostaje odmowę."""
    konto = uuid.uuid4()

    async def przebieg() -> None:
        await kredyty.przydziel(baza, konto, 5, "start")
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
        from nexus_home.platnosci.plany import pozycja_katalogu

        saldo = await kredyty.przydziel_z_planu(baza, konto, "pro", "odnowienie")
        assert saldo == pozycja_katalogu("pro").kredyty_okresowo
        # Nieznany plan nie może zostawić konta bez kredytów — wpada plan domyślny.
        await kredyty.przydziel_z_planu(baza, konto, "nie-ma-takiego")
        assert (await kredyty.stan(baza, konto)).saldo > saldo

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


def test_okres_probny_jest_wezszym_zakresem_planu_nie_osobnym_planem() -> None:
    """7 dni próbnych to ten sam plan z mniejszą przestrzenią i bez funkcji zaufanych."""
    from nexus_home.platnosci.plany import pozycja_katalogu
    from nexus_home.platnosci.uprawnienia import limity_planu

    probne = limity_planu("osobisty", "probna")
    oplacone = limity_planu("osobisty", "aktywna")
    pozycja = pozycja_katalogu("osobisty")
    assert pozycja is not None and pozycja.okres_probny_dni == 7

    # Ten sam plan, nie inny.
    assert probne.plan == oplacone.plan == "osobisty"
    assert probne.probny is True and oplacone.probny is False
    # Węższy zakres: mniej miejsca, bez poczty, bez automatyzacji.
    assert probne.przestrzen_mb < oplacone.przestrzen_mb
    assert probne.skrzynki == 0 and oplacone.skrzynki >= 1
    assert probne.automatyzacje == 0
    # Synchronizacja i wersje plików zaczynają się dopiero w planie Pro — to one są
    # powodem przejścia wyżej, więc Osobisty ich nie ma ani w okresie próbnym, ani po
    # opłaceniu.
    assert probne.synchronizacja is False and oplacone.synchronizacja is False
    assert limity_planu("pro", "aktywna").synchronizacja is True


def test_przestrzen_rosnie_wraz_z_planem() -> None:
    """Przestrzeń jest wspólna dla plików i poczty; Grupa (od 28.09.2026) ma 2 GB jak Pro."""
    from nexus_home.platnosci.uprawnienia import limity_planu, opis_przestrzeni

    osobisty = limity_planu("osobisty", "aktywna")
    pro = limity_planu("pro", "aktywna")
    zespol = limity_planu("zespol", "aktywna")
    assert osobisty.przestrzen_mb < pro.przestrzen_mb == zespol.przestrzen_mb == 2_048
    assert (osobisty.skrzynki, pro.skrzynki) == (1, 10)
    assert osobisty.wersjonowanie is False and pro.wersjonowanie is True
    assert opis_przestrzeni(100) == "100 MB"
    assert opis_przestrzeni(1024) == "1 GB"
    assert opis_przestrzeni(10240) == "10 GB"


def test_poczta_dopiero_od_planu_platnego() -> None:
    """Skrzynka wymaga opłaconego planu — darmowa skrzynka samoobsługowa ściąga spamerów."""
    from nexus_home.platnosci.uprawnienia import limity_planu

    assert limity_planu("osobisty", "probna").skrzynki == 0
    assert limity_planu("osobisty", "brak").skrzynki == 0
    for kod in ("osobisty", "pro", "zespol"):
        assert limity_planu(kod, "aktywna").skrzynki >= 1


# --- Dostęp bez liczb i doładowanie kwotą ------------------------------------------


def test_doladowanie_tylko_kwotami_z_cennika_po_30_kredytow_za_zlotowke() -> None:
    """Cennik z 28.09.2026: 20, 50, 100, 150 albo 200 zł; 1 zł = 30 kredytów, bez progów."""
    from nexus_home.platnosci import kredyty as ksiega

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
    from nexus_home.platnosci import kredyty as ksiega

    for kwota in (0, 1_000, 1_999, 2_500, 20_001, 50_000):
        assert ksiega.kredyty_za_kwote(kwota) == 0, kwota


@pytest.mark.asyncio
async def test_kasa_odrzuca_kwote_spoza_cennika() -> None:
    """Kwota spoza cennika kończy się czytelnym błędem danych (400), zanim cokolwiek pójdzie do Stripe."""
    from nexus_home.platnosci.klient import BladStripe
    from nexus_home.platnosci.uslugi import rozpocznij_doladowanie

    with pytest.raises(BladStripe) as blad:
        await rozpocznij_doladowanie(None, None, None, None, "konto", 2_500)  # type: ignore[arg-type]
    assert blad.value.status == 400 and "20, 50, 100, 150, 200 zł" in str(blad.value)


def test_udzial_zuzycia_bez_przydzialu_to_zero() -> None:
    """Konto bez przydziału nie może pokazywać pełnego zużycia — nie ma czego dzielić."""
    from nexus_home.platnosci.kredyty import StanKredytow, udzial_zuzycia

    assert udzial_zuzycia(StanKredytow(saldo=0, przydzielone=0, zuzyte=0)) == 0.0
    assert udzial_zuzycia(StanKredytow(saldo=500, przydzielone=2_000, zuzyte=1_500)) == 0.75
    # Zużycie ponad przydział (korekty, doliczenia) nie wychodzi poza pełny pasek.
    assert udzial_zuzycia(StanKredytow(saldo=0, przydzielone=100, zuzyte=250)) == 1.0


def test_api_kredytow_nie_wystawia_zadnych_liczb(client: TestClient, settings: Settings) -> None:
    """Saldo, przydział i koszt pojedynczej pracy zostają po stronie serwera."""
    zaloguj(client, settings)

    dane = client.get("/api/konto/platnosci/kredyty").json()
    assert set(dane) == {
        "zuzycie",
        "stan",
        "wyczerpane",
        "start_dostepny",
        "historia",
        "grupa",
        "doladowanie",
    }
    assert 0.0 <= dane["zuzycie"] <= 1.0
    assert dane["stan"] in {"w_porzadku", "konczy_sie", "wyczerpany"}
    assert dane["doladowanie"]["minimum_gr"] == 2_000
    for wpis in dane["historia"]:
        assert set(wpis) == {"powod", "opis", "kiedy"}, "historia nie może nieść wartości"


def test_nowe_konto_bez_komunikatu_o_wyczerpaniu(client: TestClient, settings: Settings) -> None:
    """Konto bez przydziału nie jest „wyczerpane”: start przyjdzie z pierwszym zadaniem.

    Dopiero konto, które zużyło przydział, widzi komunikat o wyczerpaniu dostępu.
    """
    zaloguj(client, settings)

    dane = client.get("/api/konto/platnosci/kredyty").json()
    assert (dane["stan"], dane["wyczerpane"], dane["start_dostepny"]) == ("w_porzadku", False, True)
    assert dane["zuzycie"] == 0.0

    async def zuzyj_przydzial() -> None:
        database = Database(settings.database_url)
        try:
            await kredyty.przydziel(database, KONTO, 50, "start", "Przydział startowy")
            await kredyty.obciaz(database, KONTO, 40, "Praca agenta")
        finally:
            await database.close()

    asyncio.run(zuzyj_przydzial())
    dane = client.get("/api/konto/platnosci/kredyty").json()
    assert (dane["stan"], dane["zuzycie"], dane["start_dostepny"]) == ("w_porzadku", 0.8, False)
    asyncio.run(dociagnij(settings, 3))
    dane = client.get("/api/konto/platnosci/kredyty").json()
    assert (dane["stan"], dane["zuzycie"]) == ("konczy_sie", 0.86)
    asyncio.run(dociagnij(settings, 7))
    dane = client.get("/api/konto/platnosci/kredyty").json()
    assert (dane["stan"], dane["wyczerpane"], dane["start_dostepny"]) == ("wyczerpany", True, False)
    assert [wpis["powod"] for wpis in dane["historia"]] == ["przebieg", "przebieg", "przebieg", "start"]


async def dociagnij(settings: Settings, ile: int) -> None:
    database = Database(settings.database_url)
    try:
        await kredyty.obciaz(database, KONTO, ile, "Praca agenta")
    finally:
        await database.close()
