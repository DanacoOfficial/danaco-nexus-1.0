# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_credits.py
# Responsibility:   Implements test_credits.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kredyty konta: cennik pracy w Nexusie i rozliczenie w księdze Nexus Home.

Nexus liczy koszt pracy i zgłasza obciążenie do Home (``/api/access/accounts/{id}/credits/…``);
saldo, przydziały i historię prowadzi Home. Testy idą na atrapie Home (``home_atrapa``): przebieg
zawsze coś kosztuje, puste konto nie przyjmuje zlecenia, obciążenie jest idempotentne i nie ginie,
gdy Home chwilowo nie odpowiada.
"""

from __future__ import annotations

import asyncio
import uuid
from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from home_mock import AtrapaHome
from session_help import zaloguj
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401

from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Base, Database
from nexus.home import settlement as rozliczenie
from nexus.models.accounts_home import ObciazenieHome
from nexus.payments import credits as kredyty


@pytest.fixture
def baza(tmp_path: Path) -> Database:
    database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'kredyty.db').as_posix()}")

    async def utworz() -> None:
        async with database.engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    asyncio.run(utworz())
    return database


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    return Settings(data_dir=tmp_path / "dane")


def test_koszt_przebiegu_zawsze_niezerowy() -> None:
    assert kredyty.koszt_przebiegu(None) == kredyty.DOMYSLNIE_MINIMUM
    assert kredyty.koszt_przebiegu({}) == kredyty.DOMYSLNIE_MINIMUM
    assert kredyty.koszt_przebiegu({"input_tokens": 1, "output_tokens": 0}) == kredyty.DOMYSLNIE_MINIMUM


def test_koszt_rosnie_z_zuzyciem_i_wyzej_wycenia_wyjscie() -> None:
    tanie = kredyty.koszt_przebiegu({"input_tokens": 10_000, "output_tokens": 0})
    drogie = kredyty.koszt_przebiegu({"input_tokens": 0, "output_tokens": 10_000})
    assert tanie == 10
    assert drogie == 50
    assert drogie > tanie
    # Żetony odczytane z pamięci podręcznej też są pracą — liczą się jak wejściowe.
    assert kredyty.koszt_przebiegu({"cache_read_input_tokens": 10_000}) == 10


def test_saldo_mniejsze_od_kosztu_nie_jest_wyczerpaniem() -> None:
    """Konto z kilkoma kredytami i droższym zadaniem słyszy „nie wystarczą”, nie „wyczerpały się”."""
    za_malo = str(kredyty.BrakKredytow(3, 6))
    assert za_malo == kredyty.KOMUNIKAT_ZA_MALO
    assert "wyczerpa" not in za_malo
    assert "dokup dostęp" in za_malo.lower() and "wyższy plan" in za_malo
    # Saldo poniżej progu zlecenia to wyczerpanie, nawet gdy znany jest koszt zadania.
    assert str(kredyty.BrakKredytow(0, 6)) == kredyty.KOMUNIKAT_WYCZERPANY
    assert str(kredyty.BrakKredytow(0)) == kredyty.KOMUNIKAT_WYCZERPANY
    # Konto bez przydziału nie ma czego dokupić: odmowa prowadzi do wyboru planu.
    bez_planu = str(kredyty.BrakKredytow(0, bez_planu=True))
    assert bez_planu == kredyty.KOMUNIKAT_BEZ_PLANU and "dokup" not in bez_planu.lower()


def test_zlecenie_konta_bez_przydzialu_prowadzi_do_wyboru_planu(
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    konto = home.konto(saldo=0, przydzielone=0)
    with pytest.raises(kredyty.BrakKredytow, match="nie ma jeszcze planu"):
        asyncio.run(kredyty.sprawdz_przed_zleceniem(settings, konto.sub))
    home.konto(konto.sub, przydzielone=50, zuzyte=50)
    with pytest.raises(kredyty.BrakKredytow, match="wyczerpały"):
        asyncio.run(kredyty.sprawdz_przed_zleceniem(settings, konto.sub))


def test_komunikaty_bledow_nie_zdradzaja_kont_silnika() -> None:
    """Użytkownik nie może się z aplikacji dowiedzieć nic o kontach, na których działa silnik."""
    from nexus.agent.runner import friendly_error

    zakazane = ("claude", "oauth", "setup-token", "limit 5", "konta claude", "cli")
    for surowy in (
        "Error: session limit reached for this account",
        'stream error: {"api_error_status":429}',
        "Invalid API key · Please run /login",
        "weekly limit exceeded, resets at 18:00",
        "nieznany błąd procesu",
    ):
        komunikat = friendly_error(surowy).lower()
        for slowo in zakazane:
            assert slowo not in komunikat, f"komunikat zdradza silnik: {komunikat}"
        assert komunikat, "użytkownik musi dostać jakąkolwiek informację"


def test_modul_agentow_nie_wystawia_limitow_kont_silnika() -> None:
    """Punkt końcowy zadań nie może zwracać stanu limitów kont operatora."""
    from pathlib import Path

    # Ścieżka liczona od pliku modułu, nie od katalogu uruchomienia: pytest bywa
    # odpalany i z korzenia repozytorium, i z katalogu `backend`.
    import nexus.api.modules.agents as modul

    zrodlo = Path(modul.__file__).read_text(encoding="utf-8")
    assert '"limits"' not in zrodlo


def test_ciezkie_narzedzia_maja_wlasna_stawke() -> None:
    """Powiększanie zdjęcia zajmuje minuty procesora, a w rozmowie zostawia dwa zdania."""
    bez = kredyty.koszt_przebiegu({"output_tokens": 200})
    z_powiekszeniem = kredyty.koszt_przebiegu({"output_tokens": 200}, ["upscale_image"])
    assert z_powiekszeniem == bez + kredyty.KOSZT_NARZEDZI["upscale_image"]
    # Narzędzie spoza tabeli nic nie dopłaca — liczą się wtedy same żetony.
    assert kredyty.koszt_przebiegu({"output_tokens": 200}, ["mail_list"]) == bez
    # Każde użycie liczy się osobno.
    assert kredyty.koszt_narzedzi(["web_search", "web_search"]) == 2 * kredyty.KOSZT_NARZEDZI["web_search"]


def test_cennik_kredytow_da_sie_zmienic_srodowiskiem(monkeypatch: pytest.MonkeyPatch) -> None:
    """Stawki są cennikiem, nie stałą w kodzie — zmiana nie wymaga nowej wersji."""
    assert kredyty.koszt_przebiegu({"output_tokens": 1000}) == kredyty.DOMYSLNIE_1K_WYJSCIE
    monkeypatch.setenv("DANACO_NEXUS_1_CREDIT_1K_OUTPUT", "9")
    assert kredyty.koszt_przebiegu({"output_tokens": 1000}) == 9
    # Błędna wartość nie może wyłączyć naliczania — wraca stawka domyślna.
    monkeypatch.setenv("DANACO_NEXUS_1_CREDIT_1K_OUTPUT", "bez sensu")
    assert kredyty.koszt_przebiegu({"output_tokens": 1000}) == kredyty.DOMYSLNIE_1K_WYJSCIE


def test_udzial_zuzycia_bez_przydzialu_to_zero() -> None:
    """Konto bez przydziału nie może pokazywać pełnego zużycia — nie ma czego dzielić."""
    from nexus.payments.credits import StanKredytow, udzial_zuzycia

    assert udzial_zuzycia(StanKredytow(saldo=0, przydzielone=0, zuzyte=0)) == 0.0
    assert udzial_zuzycia(StanKredytow(saldo=500, przydzielone=2_000, zuzyte=1_500)) == 0.75
    # Zużycie ponad przydział (korekty, doliczenia) nie wychodzi poza pełny pasek.
    assert udzial_zuzycia(StanKredytow(saldo=0, przydzielone=100, zuzyte=250)) == 1.0


# --- rozliczenie w Nexus Home --------------------------------------------------------------


def test_obciazenie_zmniejsza_saldo_w_home_i_jest_idempotentne(
    baza: Database, ustawienia: Settings, home: AtrapaHome
) -> None:
    konto = home.konto(saldo=100, przydzielone=100)
    przebieg = uuid.uuid4()

    async def przebieg_pracy() -> None:
        assert (await kredyty.stan(ustawienia, konto.sub)) == kredyty.StanKredytow(100, 100, 0)
        assert await kredyty.obciaz(ustawienia, baza, konto.sub, 30, przebieg, {"output_tokens": 6000}) == 70
        # Ten sam przebieg zgłoszony drugi raz (na przykład po wznowieniu procesu) nie idzie do Home ponownie.
        assert await kredyty.obciaz(ustawienia, baza, konto.sub, 30, przebieg) is None
        assert (await kredyty.stan(ustawienia, konto.sub)).saldo == 70

    asyncio.run(przebieg_pracy())
    [obciazenie] = home.obciazenia
    assert (obciazenie["klucz"], obciazenie["kredyty"], obciazenie["przebieg"]) == (
        f"przebieg:{przebieg}:0:0",
        30,
        str(przebieg),
    )
    assert obciazenie["szczegoly"] == {"uzycie": {"output_tokens": 6000}}
    assert obciazenie["opis"] == "Praca agenta"


def test_saldo_nie_schodzi_ponizej_zera(baza: Database, ustawienia: Settings, home: AtrapaHome) -> None:
    """Przebieg droższy niż saldo zabiera resztę (decyduje Home), ale nie tworzy długu."""
    konto = home.konto(saldo=10, przydzielone=10)
    assert asyncio.run(kredyty.obciaz(ustawienia, baza, konto.sub, 500, uuid.uuid4())) == 0
    assert home.obciazenia[0]["zaksiegowane"] == 10


def test_wznowiony_przebieg_ma_wlasny_klucz_i_pamieta_rozliczone_narzedzia(
    baza: Database, ustawienia: Settings, home: AtrapaHome
) -> None:
    konto = home.konto()
    przebieg = uuid.uuid4()

    async def przebieg_pracy() -> int:
        assert await kredyty.rozliczone_narzedzia(baza, przebieg) == 0
        await kredyty.obciaz(ustawienia, baza, konto.sub, 5, przebieg, narzedzia_do=3)
        await kredyty.obciaz(ustawienia, baza, konto.sub, 7, przebieg, narzedzia_do=9, wznowienie=1)
        # Część po kolejnym wznowieniu bez nowych narzędzi: to samo narzedzia_do, inny klucz.
        await kredyty.obciaz(ustawienia, baza, konto.sub, 4, przebieg, narzedzia_do=9, wznowienie=2)
        return await kredyty.rozliczone_narzedzia(baza, przebieg)

    assert asyncio.run(przebieg_pracy()) == 9
    assert [o["klucz"] for o in home.obciazenia] == [
        f"przebieg:{przebieg}:0:3",
        f"przebieg:{przebieg}:1:9",
        f"przebieg:{przebieg}:2:9",
    ]
    assert home.obciazenia[1]["szczegoly"][kredyty.KLUCZ_NARZEDZIA_DO] == 9


def test_obciazenie_czeka_gdy_home_nie_odpowiada_i_wraca_przy_ponowieniu(
    baza: Database, ustawienia: Settings, home: AtrapaHome
) -> None:
    """Wykonana praca nie znika z rozliczenia: wpis czeka w ``obciazenia_home`` i idzie przy ponowieniu."""
    konto = home.konto(saldo=100, przydzielone=100)
    home.awaria = True

    async def odczyt() -> ObciazenieHome:
        async with baza.session() as session:
            wpisy = list((await session.scalars(ObciazenieHome.__table__.select())).all())
            [klucz] = [wpis for wpis in wpisy]
            wpis = await session.get(ObciazenieHome, klucz)
            assert wpis is not None
            return wpis

    async def przebieg_pracy() -> None:
        assert await kredyty.obciaz(ustawienia, baza, konto.sub, 30, uuid.uuid4()) is None
        wpis = await odczyt()
        assert (wpis.proby, wpis.zaksiegowane_at) == (1, None)
        assert "503" in wpis.ostatni_blad
        # Termin ponowienia jeszcze nie minął — nic nie idzie do Home.
        home.awaria = False
        assert await rozliczenie.ponow_obciazenia(ustawienia, baza) == 0
        async with baza.session() as session:
            biezacy = await session.get(ObciazenieHome, wpis.klucz)
            assert biezacy is not None
            biezacy.nastepna_at = biezacy.utworzone_at
        assert await rozliczenie.ponow_obciazenia(ustawienia, baza) == 1
        assert (await odczyt()).zaksiegowane_at is not None
        assert await rozliczenie.ponow_obciazenia(ustawienia, baza) == 0

    asyncio.run(przebieg_pracy())
    assert konto.saldo == 70 and len(home.obciazenia) == 1


def test_konto_usuniete_w_home_nie_blokuje_kolejki(
    baza: Database, ustawienia: Settings, home: AtrapaHome
) -> None:
    konto = home.konto(istnieje=False)

    async def przebieg_pracy() -> ObciazenieHome | None:
        assert await kredyty.obciaz(ustawienia, baza, konto.sub, 30, uuid.uuid4()) is None
        async with baza.session() as session:
            return (await session.scalars(ObciazenieHome.__table__.select())).first()

    asyncio.run(przebieg_pracy())
    assert home.obciazenia == []


def test_zuzyte_konto_nie_przyjmuje_zlecenia(ustawienia: Settings, home: AtrapaHome) -> None:
    """Po wyczerpaniu przydziału konto dostaje odmowę 402 z komunikatem bez kredytów."""
    konto = home.konto(saldo=0, przydzielone=5, zuzyte=5)
    with pytest.raises(kredyty.BrakKredytow) as blad:
        asyncio.run(kredyty.sprawdz_przed_zleceniem(ustawienia, konto.sub))
    assert blad.value.status == 402 and blad.value.saldo == 0
    # Komunikat mówi o dostępie, nie o kredytach: jednostka rozliczeniowa jest nasza,
    # a użytkownik nigdy nie widzi jej liczby, więc nie ma jej po czym rozpoznać.
    tresc = str(blad.value).lower()
    assert "kredyt" not in tresc
    assert "wyczerpały" in tresc
    assert "dokup dostęp" in tresc and "wyższy plan" in tresc
    home.konto(konto.sub, saldo=1)
    rozliczenie.wyczysc_pamiec()
    asyncio.run(kredyty.sprawdz_przed_zleceniem(ustawienia, konto.sub))


def test_wlasciciel_instalacji_bez_konta_home_pracuje_bez_limitu(
    baza: Database, ustawienia: Settings, home: AtrapaHome
) -> None:
    """Bez ``DANACO_NEXUS_1_ADMIN_SUB`` przestrzeń administratora nie ma kogo rozliczać — pracuje bez
    limitu."""

    async def przebieg_pracy() -> None:
        assert (await kredyty.stan(ustawienia, ADMIN_OWNER)).saldo == rozliczenie.BEZ_LIMITU
        await kredyty.sprawdz_przed_zleceniem(ustawienia, ADMIN_OWNER)
        assert await kredyty.obciaz(ustawienia, baza, ADMIN_OWNER, 30, uuid.uuid4()) is None

    asyncio.run(przebieg_pracy())
    assert home.obciazenia == [] and home.wywolania == []


def test_wlasciciel_instalacji_z_kontem_home_rozlicza_je(
    baza: Database, ustawienia: Settings, home: AtrapaHome
) -> None:
    """``DANACO_NEXUS_1_ADMIN_SUB``: przestrzeń administratora to konto Home właściciela i z niego schodzi
    praca."""
    wlasciciel = home.konto(saldo=50, przydzielone=50)
    ustawienia = ustawienia.model_copy(update={"admin_sub": str(wlasciciel.sub)})
    assert asyncio.run(kredyty.obciaz(ustawienia, baza, ADMIN_OWNER, 20, uuid.uuid4())) == 30
    assert home.obciazenia[0]["konto"] == str(wlasciciel.sub)


def test_czlonek_grupy_pracuje_na_puli_zalozyciela(
    baza: Database, ustawienia: Settings, home: AtrapaHome
) -> None:
    zalozyciel = home.konto(saldo=1000, przydzielone=1000)
    grupa = {"id": str(uuid.uuid4()), "rola": "czlonek"}
    czlonek = home.konto(saldo=0, przydzielone=0, grupa=grupa, konto_rozliczeniowe=zalozyciel.sub)

    async def przebieg_pracy() -> None:
        assert (await kredyty.stan(ustawienia, czlonek.sub)).saldo == 1000
        assert await rozliczenie.konto_rozliczeniowe(ustawienia, czlonek.sub) == zalozyciel.sub
        assert await kredyty.obciaz(ustawienia, baza, czlonek.sub, 100, uuid.uuid4()) == 900

    asyncio.run(przebieg_pracy())
    assert zalozyciel.saldo == 900 and czlonek.saldo == 0


def test_konta_nie_dziela_salda(baza: Database, ustawienia: Settings, home: AtrapaHome) -> None:
    pierwsze, drugie = home.konto(saldo=100), home.konto(saldo=0, przydzielone=0)

    async def przebieg_pracy() -> None:
        await kredyty.obciaz(ustawienia, baza, pierwsze.sub, 40, uuid.uuid4())
        assert (await kredyty.stan(ustawienia, drugie.sub)).saldo == 0
        assert (await kredyty.stan(ustawienia, pierwsze.sub)).saldo == 60

    asyncio.run(przebieg_pracy())


# --- API ---------------------------------------------------------------------------------


def test_api_kredytow_pokazuje_pasek_i_odsyla_do_panelu_home(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    """Pasek wykorzystania bez historii i zakupu: przedłużenie i historia są w panelu konta Home."""
    przygotuj_baze(settings)
    konto = home.konto(saldo=150, przydzielone=1000, zuzyte=850)
    zaloguj(client, konto.sub)
    dane = client.get("/api/payments/credits").json()
    assert dane == {
        "zuzycie": 0.85,
        "stan": "konczy_sie",
        "wyczerpane": False,
        "bez_planu": False,
        "historia": [],
        "saldo": 150,
        "przydzielone": 1000,
        "zuzyte": 850,
        "panel_konta": "/api/auth/home/account",
    }
    plan = client.get("/api/payments/subscription").json()
    assert (plan["plan"], plan["nazwa_planu"], plan["panel_konta"]) == (
        "professional",
        "Professional",
        "/api/auth/home/account",
    )
    assert plan["limity"]["przestrzen_mb"] == 2048


def test_konto_bez_przydzialu_widzi_brak_planu(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    """Home nie daje startu: konto bez przydziału jest wyczerpane i dostaje znacznik braku planu.

    Konto, które zużyło przydział, widzi zwykłe wyczerpanie dostępu, bez znacznika.
    """
    przygotuj_baze(settings)
    konto = home.konto(saldo=0, przydzielone=0)
    zaloguj(client, konto.sub)
    dane = client.get("/api/payments/credits").json()
    assert (dane["stan"], dane["wyczerpane"], dane["bez_planu"]) == ("wyczerpany", True, True)
    home.konto(konto.sub, przydzielone=50, zuzyte=50)
    dane = client.get("/api/payments/credits").json()
    assert (dane["stan"], dane["wyczerpane"], dane["bez_planu"]) == ("wyczerpany", True, False)


def test_cennik_z_home_pamietany_i_niedostepny_bez_home(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    from nexus.api.modules import payments as platnosci

    platnosci._cennik.clear()
    home.awaria = True
    assert client.get("/api/payments/pricing").status_code == 503
    home.awaria = False
    assert client.get("/api/payments/pricing").json() == {
        "plany": [{"kod": "professional", "nazwa": "Professional"}]
    }
    home.awaria = True
    # Ostatnia odpowiedź Home zostaje, gdy Home chwilowo nie odpowiada.
    assert client.get("/api/payments/pricing").json() == {
        "plany": [{"kod": "professional", "nazwa": "Professional"}]
    }
    platnosci._cennik.clear()


def test_cennik_podaje_limit_pliku_aplikacji(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Katalog planów Home nie zna rozmiaru pliku; strona produktu dostaje limit, który egzekwuje Nexus."""
    from nexus.api.modules import payments as platnosci
    from nexus.home import client as klient

    async def cennik_home(_settings: Settings) -> dict[str, object]:
        return {
            "plany": [
                {"kod": "osobisty", "limity": {"zadania_rownolegle": 4, "konta": 1}},
                {"kod": "pro", "limity": {"zadania_rownolegle": 8, "plik_mb": 1}},
                {"kod": "bez_limitow"},
            ]
        }

    monkeypatch.setattr(klient, "cennik", cennik_home)
    platnosci._cennik.clear()
    plany = client.get("/api/payments/pricing").json()["plany"]
    platnosci._cennik.clear()
    assert settings.upload_limit_mb == 2048
    assert plany[0]["limity"] == {"zadania_rownolegle": 4, "konta": 1, "plik_mb": 2048}
    assert plany[1]["limity"] == {"zadania_rownolegle": 8, "plik_mb": 2048}
    assert plany[2] == {"kod": "bez_limitow"}


@pytest.mark.parametrize(("milisekundy", "minuty"), [(60_500, 2), (120_900, 3), (200, 1), (60_000, 1)])
def test_koszt_maszyn_liczy_rozpoczete_minuty_bez_obcinania_ulamkow(milisekundy: int, minuty: int) -> None:
    """Okno 60,5 s to 2 minuty, 120,9 s to 3, a ułamek sekundy to minimum 1 minuta (BUG-07)."""
    poczatek = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)
    wywolanie = kredyty.WywolanieNarzedzia(
        "srodowisko", milisekundy, poczatek, {"strefa": "linux", "operacja": "uruchom"}
    )
    stawka_minuty = kredyty.stawka("MASZYNA_LINUX", kredyty.DOMYSLNIE_MASZYNA_ZA_MINUTE["linux"])
    assert kredyty.koszt_maszyn([wywolanie]) == minuty * stawka_minuty

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
