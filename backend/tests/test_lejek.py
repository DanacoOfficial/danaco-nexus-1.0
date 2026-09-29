"""Pomiar lejka, etap 1 (plan lejka S17): konta testowe, źródło wejścia i zdarzenia.

Każde z 16 zdarzeń taksonomii ma tu swój zapis: zdarzenia wyliczane z danych — przez rekordy,
które aplikacja i tak zapisuje (konto, księga kredytów, faktura, subskrypcja, zaproszenie),
a zdarzenia zapisywane — przez ``zapisz_zdarzenie``. Widoki sprawdzamy tymi samymi poleceniami,
którymi operator zakłada je na produkcji (``nexus-cli lejek widoki``): na SQLite, a przy ustawionym
``NEXUS_TEST_POSTGRES_URL`` (pusta baza testowa, jak w test_postgres.py) — także na PostgreSQL.
"""

from __future__ import annotations

import asyncio
import importlib.util
import json
import os
import re
import sys
import uuid
from collections.abc import AsyncIterator
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from types import ModuleType
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import make_url, select, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import create_async_engine
from test_api import HEADERS, client, set_password, settings  # noqa: F401
from test_izolacja_kont import KLIENT_HASLO, zaloguj, zaloz_konto
from test_portal import zarejestruj

from nexus import cli
from nexus.api.auth import GOSC_DOMENA
from nexus.config import Settings, get_settings
from nexus.db import Base, Database, StoredFile, utcnow
from nexus.file_service import FileService
from nexus.lejek import konta_testowe, marza, widoki, zdarzenia, zrodlo
from nexus.lejek.ustawienia import UstawieniaLejka
from nexus.models.grupy import Grupa, ZaproszenieGrupy
from nexus.models.lejek import KontoTestowe, ZdarzenieLejka, ZrodloWejscia
from nexus.models.portal import PortalUser
from nexus.platnosci.kredyty import RuchKredytow
from nexus.platnosci.model import Faktura, Subskrypcja
from nexus.portal import poczta_portalu
from nexus.storage import FileStorage
from nexus.tools.base import OutputFile


def _pulpit() -> ModuleType:
    """Skrypt pulpitu Metabase (tools/lejek/metabase_pulpit.py) jako moduł."""
    skrypt = Path(__file__).resolve().parents[2] / "tools" / "lejek" / "metabase_pulpit.py"
    spec = importlib.util.spec_from_file_location("lejek_metabase_pulpit", skrypt)
    assert spec is not None and spec.loader is not None
    modul = sys.modules.get(spec.name) or importlib.util.module_from_spec(spec)
    if spec.name not in sys.modules:
        sys.modules[spec.name] = modul
        spec.loader.exec_module(modul)
    return modul


def _klucz(konto: uuid.UUID) -> str:
    return konto.hex


POSTGRES_URL = os.environ.get("NEXUS_TEST_POSTGRES_URL", "")


@pytest.fixture
async def baza(tmp_path: Path) -> AsyncIterator[Database]:
    """Baza z tabelami aplikacji; na PostgreSQL czyszczona przed testem i bez widoków po nim
    (widok zależny od tabel zablokowałby ``drop_all`` kolejnych testów)."""
    database = Database(POSTGRES_URL or f"sqlite+aiosqlite:///{(tmp_path / 'lejek.db').as_posix()}")
    if POSTGRES_URL:
        await widoki.usun_widoki(database)
        async with database.engine.begin() as polaczenie:
            await polaczenie.run_sync(Base.metadata.drop_all)
    await database.create_schema()
    yield database
    await widoki.usun_widoki(database)
    await database.close()


def _run(zadanie: Any) -> Any:
    return asyncio.run(zadanie)


# --- taksonomia -------------------------------------------------------------------------------


def test_taksonomia_16_zdarzen_kazde_zapisywane_albo_wyliczane() -> None:
    assert len(zdarzenia.ZDARZENIA) == 16 == len(set(zdarzenia.ZDARZENIA))
    assert zdarzenia.ZDARZENIA_ZAPISYWANE <= set(zdarzenia.ZDARZENIA)
    assert set(zdarzenia.ZDARZENIA_Z_DANYCH) | zdarzenia.ZDARZENIA_ZAPISYWANE == set(zdarzenia.ZDARZENIA)
    # Każde zdarzenie z danych ma zapytanie w widoku — i żadne zapisywane go nie ma (bez podwójnego liczenia).
    assert set(widoki.ZDARZENIA_Z_DANYCH_SQL) == set(zdarzenia.ZDARZENIA_Z_DANYCH)


def test_widoki_bez_adresow_email_i_tresci() -> None:
    """Widok nie wybiera adresu ani treści — rola analityczna (S27) czyta wyłącznie widoki."""
    for nazwa, zapytanie in widoki.WIDOKI:
        kolumny = zapytanie.split(" FROM ", 1)[0].lower()
        assert not re.search(r"\.email\s*(,|as\b|$)", kolumny), nazwa
        for zakazane in ("ladunek", "password_hash", "name", "company", "meta", "szczegoly", "tytul"):
            assert not re.search(rf"\.{zakazane}\b", kolumny), (nazwa, zakazane)


# --- zdarzenia zapisywane ---------------------------------------------------------------------


async def test_zapis_zdarzenia_jednorazowe_szczegoly_i_odmowa_dla_wyliczanych(baza: Database) -> None:
    konto = uuid.uuid4()
    assert await zdarzenia.zapisz_zdarzenie(baza, konto, "plany_obejrzane")
    assert not await zdarzenia.zapisz_zdarzenie(baza, konto, "plany_obejrzane"), "jednorazowe"
    assert await zdarzenia.zapisz_zdarzenie(baza, konto, "kasa_otwarta", {"plan": "pro", "okres": "miesiac"})
    assert await zdarzenia.zapisz_zdarzenie(
        baza, konto, "kasa_otwarta", {"email": "a@b.pl", "kwota_gr": 4900}
    )

    async with baza.session() as session:
        wiersze = await session.execute(
            select(ZdarzenieLejka.zdarzenie, ZdarzenieLejka.szczegoly).order_by(ZdarzenieLejka.id)
        )
        zapisane = [(nazwa, szczegoly) for nazwa, szczegoly in wiersze.all()]
    assert zapisane == [
        ("plany_obejrzane", {}),
        ("kasa_otwarta", {"plan": "pro", "okres": "miesiac"}),
        ("kasa_otwarta", {"kwota_gr": 4900}),
    ]
    # Zdarzenie wyliczane z danych nie może trafić do tabeli — widok policzyłby je dwa razy.
    with pytest.raises(ValueError, match="nie jest zapisywane"):
        await zdarzenia.zapisz_zdarzenie(baza, konto, "rejestracja")


def test_zapis_zdarzenia_nie_przerywa_pracy_przy_bledzie_bazy(tmp_path: Path) -> None:
    zepsuta = Database(f"sqlite+aiosqlite:///{(tmp_path / 'brak' / 'baza.db').as_posix()}")
    assert _run(zdarzenia.zapisz_zdarzenie(zepsuta, uuid.uuid4(), "kasa_otwarta")) is False


# --- każde z 16 zdarzeń w widoku klientów -----------------------------------------------------


async def _scenariusz(database: Database) -> dict[str, uuid.UUID]:
    """Konto próbne, klient przechodzący cały lejek i konto testowe z pracą."""
    teraz = utcnow()
    gosc, klient, tester = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    async with database.session() as session:
        session.add(PortalUser(id=gosc, email=f"probny-1@{GOSC_DOMENA}", password_hash="x", created_at=teraz))
        session.add(
            PortalUser(
                id=klient,
                email="klient@firma.pl",
                password_hash="x",
                created_at=teraz - timedelta(days=3),
                email_confirmed_at=teraz - timedelta(days=3, hours=-1),
            )
        )
        session.add(PortalUser(id=tester, email="tester@firma.pl", password_hash="x", created_at=teraz))
        # Księga: gość pracuje na zakresie próbnym; klient przechodzi od próby do wyczerpania i doładowania.
        ruchy = [
            (gosc, 300, 300, "start"),
            (gosc, -40, 260, "przebieg"),
            (klient, 300, 300, "okres-probny"),
            (klient, 20_000, 20_300, "odnowienie"),
            (klient, -17_500, 2_800, "przebieg"),  # zostaje ≤ 15% przydziału → zakres_85_procent
            (klient, -2_800, 0, "przebieg"),  # saldo poniżej progu zlecenia → zakres_wyczerpany
            (klient, 5_000, 5_000, "zakup"),  # doładowanie
            (tester, 1_000_000, 1_000_000, "konto-testowe"),
            (tester, -500, 999_500, "przebieg"),
        ]
        for numer, (konto, zmiana, saldo, powod) in enumerate(ruchy):
            session.add(
                RuchKredytow(
                    owner_id=konto,
                    zmiana=zmiana,
                    saldo_po=saldo,
                    powod=powod,
                    created_at=teraz - timedelta(days=2) + timedelta(minutes=numer),
                )
            )
        session.add(
            Faktura(
                stripe_invoice_id="in_test_1",
                uzytkownik=str(klient),
                kwota_gr=4900,
                status="paid",
                oplacona_at=teraz - timedelta(days=1),
            )
        )
        session.add(
            Subskrypcja(uzytkownik=str(klient), plan_kod="pro", status="aktywna", anuluj_na_koniec=True)
        )
        grupa = Grupa(zalozyciel_id=klient, nazwa="Kancelaria")
        session.add(grupa)
        await session.flush()
        for numer, przyjete in enumerate((teraz, None)):
            session.add(
                ZaproszenieGrupy(
                    token_hash=f"{numer:064d}",
                    grupa_id=grupa.id,
                    email=f"osoba{numer}@firma.pl",
                    zaprosil_id=klient,
                    wygasa_at=teraz + timedelta(days=7),
                    przyjete_at=przyjete,
                )
            )
    for nazwa in sorted(zdarzenia.ZDARZENIA_ZAPISYWANE):
        assert await zdarzenia.zapisz_zdarzenie(database, klient, nazwa)
    await zdarzenia.zapisz_zdarzenie(database, tester, "kasa_otwarta")
    await konta_testowe.oznacz(database, tester, konta_testowe.POWOD_RECZNIE)
    return {"gosc": gosc, "klient": klient, "tester": tester}


async def _zdarzenia_klienta(database: Database, konto: uuid.UUID) -> list[str]:
    async with database.engine.connect() as polaczenie:
        wiersze = await polaczenie.execute(
            text("SELECT zdarzenie FROM lejek_zdarzenia_klientow WHERE konto = :konto"),
            {"konto": _klucz(konto)},
        )
        return sorted(wiersz[0] for wiersz in wiersze)


async def test_kazde_zdarzenie_trafia_do_widoku_klientow(baza: Database) -> None:
    konta = await _scenariusz(baza)
    await widoki.utworz_widoki(baza)
    klient = await _zdarzenia_klienta(baza, konta["klient"])
    assert set(klient) == set(zdarzenia.ZDARZENIA) - {"wejscie_konto_probne"}
    # Pierwsze zadanie liczy się raz, choć w księdze są dwa przebiegi.
    assert klient.count("pierwsze_zadanie") == 1
    assert await _zdarzenia_klienta(baza, konta["gosc"]) == ["pierwsze_zadanie", "wejscie_konto_probne"]
    # Konto testowe znika z zestawień, mimo że ma pracę i zdarzenia.
    assert await _zdarzenia_klienta(baza, konta["tester"]) == []
    async with baza.engine.connect() as polaczenie:
        konta_klientow = {
            wiersz[0]: wiersz[1]
            for wiersz in await polaczenie.execute(text("SELECT konto, rodzaj FROM konta_bez_testowych"))
        }
        wszystkie = await polaczenie.execute(text("SELECT count(*) FROM lejek_zdarzenia_wszystkie"))
        assert wszystkie.scalar_one() > len(klient)
    assert konta_klientow == {_klucz(konta["gosc"]): "probne", _klucz(konta["klient"]): "zarejestrowane"}
    # Odświeżenie widoków jest bezpieczne (polecenie operatora można powtarzać).
    await widoki.utworz_widoki(baza)


def test_polecenia_postgresql_zastepuja_widoki_bez_usuwania() -> None:
    polecenia = widoki.polecenia_sql(postgres=True)
    assert all(polecenie.startswith("CREATE OR REPLACE VIEW ") for polecenie in polecenia)
    nazwy = [polecenie.split()[4] for polecenie in polecenia]
    assert nazwy == [*widoki.NAZWY_WIDOKOW, *(nazwa for nazwa, _ in widoki.WIDOKI_POSTGRES)]


# --- pulpit: widoki zestawień i rola tylko do odczytu (plan lejka S27) --------------------------


def test_plik_widokow_zgodny_z_kodem() -> None:
    """deploy/lejek/widoki.sql powstaje z kodu — ręczna zmiana pliku albo kodu bez drugiego jest błędem."""
    plik = Path(__file__).resolve().parents[2] / "deploy" / "lejek" / "widoki.sql"
    assert plik.read_text(encoding="utf-8") == widoki.plik_sql(), (
        "odśwież plik: cd backend && python -m nexus.lejek.widoki > ../deploy/lejek/widoki.sql"
    )
    # Rola dostaje wyłącznie widoki klientów — nigdy tabel ani widoków z kontami testowymi.
    nadanie = next(polecenie for polecenie in widoki.polecenia_roli() if polecenie.startswith("GRANT SELECT"))
    assert "lejek_konta," not in nadanie and "lejek_zdarzenia_wszystkie" not in nadanie
    with pytest.raises(ValueError):
        widoki.polecenia_roli("rola; DROP TABLE portal_users")


@pytest.mark.skipif(not POSTGRES_URL, reason="Brak NEXUS_TEST_POSTGRES_URL")
async def test_rola_pulpitu_czyta_tylko_widoki_klientow(baza: Database) -> None:
    konta = await _scenariusz(baza)
    await widoki.utworz_widoki(baza)
    rola, haslo = f"lejek_proba_{uuid.uuid4().hex[:8]}", uuid.uuid4().hex
    async with baza.engine.begin() as polaczenie:
        for polecenie in widoki.polecenia_roli(rola):
            await polaczenie.execute(text(polecenie))
        await polaczenie.execute(text(f"ALTER ROLE {rola} PASSWORD '{haslo}'"))
        reczny = (
            await polaczenie.execute(
                text("SELECT zdarzenie, count(DISTINCT konto) FROM lejek_zdarzenia_klientow GROUP BY 1")
            )
        ).all()
    analityka = create_async_engine(make_url(POSTGRES_URL).set(username=rola, password=haslo))
    try:
        async with analityka.connect() as polaczenie:
            for nazwa in widoki.WIDOKI_ANALITYKI:
                await polaczenie.execute(text(f"SELECT count(*) FROM {nazwa}"))
            # Te same liczby, co ręczny SELECT właściciela — pulpit nie widzi mniej ani więcej.
            przez_role = (
                await polaczenie.execute(
                    text("SELECT zdarzenie, count(DISTINCT konto) FROM lejek_zdarzenia_klientow GROUP BY 1")
                )
            ).all()
            assert sorted(przez_role) == sorted(reczny)
            kohorta = (
                await polaczenie.execute(
                    text(
                        "SELECT konta, pierwsze_zadanie, platnosc_udana FROM lejek_kohorty_tygodniowe "
                        "WHERE rodzaj = 'zarejestrowane'"
                    )
                )
            ).all()
            assert [tuple(wiersz) for wiersz in kohorta] == [(1, 1, 1)]
            przychod = (
                await polaczenie.execute(text("SELECT sum(kwota_gr) FROM lejek_przychod_dzienny"))
            ).scalar_one()
            assert przychod == 4900
            aktywacja = (
                await polaczenie.execute(
                    text("SELECT pierwsze_zadanie_at IS NOT NULL FROM lejek_aktywacja WHERE konto = :konto"),
                    {"konto": _klucz(konta["gosc"])},
                )
            ).scalar_one()
            assert aktywacja is True
        for zakazane in (
            "portal_users",
            "lejek_konta",
            "lejek_zdarzenia_wszystkie",
            "platnosci_kredyty_ruchy",
        ):
            async with analityka.connect() as polaczenie:
                with pytest.raises(DBAPIError, match="permission denied"):
                    await polaczenie.execute(text(f"SELECT 1 FROM {zakazane} LIMIT 1"))
        async with analityka.connect() as polaczenie:
            with pytest.raises(DBAPIError, match="read-only"):
                await polaczenie.execute(text("CREATE TEMPORARY TABLE proba (a int)"))
        # Każde pytanie pulpitu Metabase działa na uprawnieniach roli pulpitu.
        async with analityka.connect() as polaczenie:
            for pytanie in _pulpit().PYTANIA:
                await polaczenie.exec_driver_sql(pytanie.sql)
    finally:
        await analityka.dispose()
        async with baza.engine.begin() as polaczenie:
            await polaczenie.execute(text(f"DROP OWNED BY {rola}"))
            await polaczenie.execute(text(f"DROP ROLE {rola}"))


# --- konta testowe ----------------------------------------------------------------------------


async def test_konta_testowe_oznaczanie_i_wstecz(baza: Database) -> None:
    z_ksiegi, wewnetrzne, klient = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    async with baza.session() as session:
        session.add(PortalUser(id=wewnetrzne, email="Jan@Danaco-Group.pl", password_hash="x"))
        session.add(PortalUser(id=klient, email="klient@firma.pl", password_hash="x"))
        session.add(RuchKredytow(owner_id=z_ksiegi, zmiana=100, saldo_po=100, powod="konto-testowe"))
    assert await konta_testowe.czy_testowe(baza, z_ksiegi), "przydział z polecenia wystarcza"
    assert not await konta_testowe.czy_testowe(baza, klient)
    wynik = await konta_testowe.oznacz_wstecz(baza, UstawieniaLejka(adresy_wewnetrzne="@danaco-group.pl"))
    assert wynik == {"z_ksiegi": 1, "adresy_wewnetrzne": 1}
    assert await konta_testowe.oznacz_wstecz(baza) == {"z_ksiegi": 0, "adresy_wewnetrzne": 0}
    assert await konta_testowe.czy_testowe(baza, wewnetrzne)
    assert await konta_testowe.oznacz(baza, klient)
    assert not await konta_testowe.oznacz(baza, klient)
    assert await konta_testowe.odznacz(baza, klient)
    assert not await konta_testowe.czy_testowe(baza, klient)


def test_adresy_wewnetrzne() -> None:
    assert konta_testowe.czy_adres_wewnetrzny("kto@example.com")
    assert not konta_testowe.czy_adres_wewnetrzny("kto@example.com.pl")
    assert konta_testowe.czy_adres_wewnetrzny(
        "szef@firma.pl", UstawieniaLejka(adresy_wewnetrzne="szef@firma.pl")
    )


# --- źródło pierwszego wejścia ----------------------------------------------------------------


def test_normalizacja_zrodla_wejscia() -> None:
    dane = zrodlo.normalizuj(
        {
            "utm_source": "  Newsletter ",
            "utm_medium": "e-mail<script>",
            "utm_campaign": "Jesień 2026",
            "utm_content": 123,
            "strona": "/wyprobuj?utm_source=x#kotwica",
            "odsylajacy": "https://www.Google.pl/search?q=nexus",
            "z": "Cennik-Pro!",
            "inne": "pomijane",
        }
    )
    assert dane == {
        "utm_source": "newsletter",
        "utm_medium": "e-mailscript",
        "utm_campaign": "jesie 2026",
        "strona_wejscia": "/wyprobuj",
        "domena_odsylajaca": "www.google.pl",
        "wezwanie": "cennik-pro",
    }
    for odsylajacy in (
        "https://danaco-nexus.pl/cennik",
        "https://app.danaco-nexus.pl/",
        "http://192.168.1.5/x",
        "::",
    ):
        assert "domena_odsylajaca" not in zrodlo.normalizuj({"odsylajacy": odsylajacy}), odsylajacy
    assert zrodlo.normalizuj({"strona": "https://obca.pl/x"}) == {}
    assert zrodlo.normalizuj({"strona": "/a b"}) == {}


async def test_zapis_zrodla_tylko_po_wlaczeniu_i_tylko_pierwszy(
    baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("NEXUS_LEJEK_ZRODLO_WEJSCIA", raising=False)
    konto = uuid.uuid4()
    dane = {"utm_source": "test", "utm_campaign": "proba", "strona": "/"}
    assert UstawieniaLejka().zrodlo_wejscia is False, "zapis źródła ma być domyślnie wyłączony"
    assert not await zrodlo.zapisz_zrodlo(baza, konto, dane)
    wlaczone = UstawieniaLejka(zrodlo_wejscia=True)
    assert await zrodlo.zapisz_zrodlo(baza, konto, dane, wlaczone)
    assert not await zrodlo.zapisz_zrodlo(baza, konto, {"utm_source": "inne"}, wlaczone), (
        "pierwsze wejście zostaje"
    )
    assert not await zrodlo.zapisz_zrodlo(baza, uuid.uuid4(), {"inne": "x"}, wlaczone)
    async with baza.session() as session:
        zapis = await session.get(ZrodloWejscia, konto)
    assert zapis is not None and (zapis.utm_source, zapis.utm_campaign, zapis.strona_wejscia) == (
        "test",
        "proba",
        "/",
    )


async def test_rownolegly_zapis_zrodla_nie_konczy_sie_bledem(
    baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Dwa sygnały źródła tego samego konta naraz (ponowienie z przeglądarki): drugi przegrywa
    wyścig o klucz główny i dostaje ``False``, a nie błąd 500 (przegląd P2)."""
    from sqlalchemy.ext.asyncio import AsyncSession

    konto = uuid.uuid4()
    wlaczone = UstawieniaLejka(zrodlo_wejscia=True)
    assert await zrodlo.zapisz_zrodlo(baza, konto, {"utm_source": "pierwszy"}, wlaczone)
    # Okno wyścigu: sprawdzenie nie widzi jeszcze zapisu równoległego wywołania.
    prawdziwe_get = AsyncSession.get
    slepe = {"raz": True}

    async def get_w_oknie_wyscigu(self: AsyncSession, model: Any, klucz: Any, **kwargs: Any) -> Any:
        if model is ZrodloWejscia and slepe.pop("raz", False):
            return None
        return await prawdziwe_get(self, model, klucz, **kwargs)

    monkeypatch.setattr(AsyncSession, "get", get_w_oknie_wyscigu)
    assert not await zrodlo.zapisz_zrodlo(baza, konto, {"utm_source": "drugi"}, wlaczone)
    async with baza.session() as session:
        zapis = await session.get(ZrodloWejscia, konto)
    assert zapis is not None and zapis.utm_source == "pierwszy"


def _zrodla(ustawienia: Settings) -> dict[uuid.UUID, str]:
    async def run() -> dict[uuid.UUID, str]:
        database = Database(ustawienia.database_url)
        async with database.session() as session:
            wiersze = (
                await session.execute(select(ZrodloWejscia.konto_id, ZrodloWejscia.utm_campaign))
            ).all()
        await database.close()
        return dict(wiersze)

    return _run(run())


def test_api_zrodlo_konta_probnego_i_rejestracji(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    set_password(settings)
    wejscie = {
        "utm_source": "test",
        "utm_campaign": "proba",
        "strona": "/",
        "odsylajacy": "https://www.bing.com/",
    }
    assert client.post("/api/lejek/zrodlo", json=wejscie, headers=HEADERS).status_code == 401

    # Domyślnie wyłączone: odpowiedź bez zapisu.
    assert client.post("/api/auth/gosc", headers=HEADERS).status_code == 200
    assert client.post("/api/lejek/zrodlo", json=wejscie, headers=HEADERS).json() == {"zapisane": False}
    assert _zrodla(settings) == {}

    monkeypatch.setenv("NEXUS_LEJEK_ZRODLO_WEJSCIA", "1")
    odpowiedz = client.post("/api/lejek/zrodlo", json=wejscie, headers=HEADERS)
    assert odpowiedz.json() == {"zapisane": True}, odpowiedz.text
    assert client.post("/api/lejek/zrodlo", json=wejscie).status_code == 403, "bez nagłówka aplikacji"

    # Rejestracja z tej samej wizyty: sesja portalu, to samo źródło przy nowym koncie.
    client.post("/api/auth/logout", headers=HEADERS)
    zarejestruj(client, "nowy@firma.pl")
    assert client.post("/api/lejek/zrodlo", json=wejscie, headers=HEADERS).json() == {"zapisane": True}
    zapisane = _zrodla(settings)
    assert len(zapisane) == 2 and set(zapisane.values()) == {"proba"}


# --- pobranie wyniku --------------------------------------------------------------------------


def test_pobranie_wyniku_zapisuje_zdarzenie_raz(client: TestClient, settings: Settings) -> None:  # noqa: F811
    set_password(settings)
    zaloz_konto(settings, "klient@firma.pl")
    zaloguj(client, "klient@firma.pl", KLIENT_HASLO)

    async def pliki() -> tuple[uuid.UUID, str]:
        database = Database(settings.database_url)
        async with database.session() as session:
            konto = await session.scalar(select(PortalUser.id).where(PortalUser.email == "klient@firma.pl"))
        wynik = settings.data_dir / "wynik.txt"
        wynik.parent.mkdir(parents=True, exist_ok=True)
        wynik.write_text("wynik zlecenia", encoding="utf-8")
        zapisane = await FileService(database, FileStorage(settings.files_dir), konto).store_outputs(
            uuid.uuid4(), None, [OutputFile(wynik, "wynik.txt", "Wynik")]
        )
        await database.close()
        return konto, zapisane[0]["id"]

    konto, plik = _run(pliki())
    wyslany = client.post("/api/files", files={"file": ("wlasny.txt", b"moj plik")}, headers=HEADERS).json()[
        "id"
    ]
    assert client.get(f"/api/files/{wyslany}/download").status_code == 200
    assert client.get(f"/api/files/{plik}/download?inline=1").status_code == 200
    for _ in range(2):
        assert client.get(f"/api/files/{plik}/download").status_code == 200

    async def zapisy() -> list[str]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wiersze = await session.scalars(
                select(ZdarzenieLejka.zdarzenie).where(ZdarzenieLejka.konto_id == konto)
            )
            wynik = list(wiersze.all())
        await database.close()
        return wynik

    assert _run(zapisy()) == ["plik_wynikowy_pobrany"]
    assert _run(_record_origin(settings, plik)) == "result"


async def _record_origin(ustawienia: Settings, plik: str) -> str:
    database = Database(ustawienia.database_url)
    async with database.session() as session:
        rekord = await session.get(StoredFile, uuid.UUID(plik))
    await database.close()
    assert rekord is not None
    return rekord.origin


# --- pulpit Metabase --------------------------------------------------------------------------


class AtrapaMetabase:
    """Metabase w pamięci: sesja, połączenia z bazami, kolekcje, pytania i pulpity."""

    def __init__(self) -> None:
        self.bazy: list[dict[str, Any]] = [{"id": 1, "name": "Sample Database"}]
        self.kolekcje: list[dict[str, Any]] = [{"id": "root", "name": "Our analytics"}]
        self.karty: dict[int, dict[str, Any]] = {}
        self.pulpity: dict[int, dict[str, Any]] = {}
        self.nowe_bazy: list[dict[str, Any]] = []
        self._numer = 100

    def _id(self) -> int:
        self._numer += 1
        return self._numer

    def __call__(self, zadanie: httpx.Request) -> httpx.Response:
        sciezka, metoda = zadanie.url.path, zadanie.method
        tresc = json.loads(zadanie.content) if zadanie.content else {}
        if sciezka == "/api/session":
            assert tresc == {"username": "admin@firma.pl", "password": "haslo-metabase"}
            return httpx.Response(200, json={"id": "sesja-1"})
        assert zadanie.headers.get("X-Metabase-Session") == "sesja-1"
        if sciezka == "/api/database":
            if metoda == "POST":
                self.nowe_bazy.append(tresc)
                self.bazy.append({"id": self._id(), "name": tresc["name"]})
                return httpx.Response(200, json=self.bazy[-1])
            return httpx.Response(200, json={"data": self.bazy, "total": len(self.bazy)})
        if sciezka == "/api/collection":
            if metoda == "POST":
                self.kolekcje.append({"id": self._id(), "name": tresc["name"]})
                return httpx.Response(200, json=self.kolekcje[-1])
            return httpx.Response(200, json=self.kolekcje)
        if sciezka.startswith("/api/collection/") and sciezka.endswith("/items"):
            kolekcja = int(sciezka.split("/")[3])
            rodzaj = zadanie.url.params["models"]
            zbior = self.karty if rodzaj == "card" else self.pulpity
            pozycje = [
                {"id": numer, "name": dane["name"], "model": rodzaj}
                for numer, dane in zbior.items()
                if dane["collection_id"] == kolekcja
            ]
            return httpx.Response(200, json={"data": pozycje, "total": len(pozycje)})
        if sciezka == "/api/card" and metoda == "POST":
            numer = self._id()
            self.karty[numer] = tresc
            return httpx.Response(200, json={"id": numer, **tresc})
        if sciezka.startswith("/api/card/") and metoda == "PUT":
            self.karty[int(sciezka.rsplit("/", 1)[1])] = tresc
            return httpx.Response(200, json=tresc)
        if sciezka == "/api/dashboard" and metoda == "POST":
            numer = self._id()
            self.pulpity[numer] = {**tresc, "dashcards": []}
            return httpx.Response(200, json={"id": numer})
        if sciezka.startswith("/api/dashboard/") and metoda == "PUT":
            self.pulpity[int(sciezka.rsplit("/", 1)[1])]["dashcards"] = tresc["dashcards"]
            return httpx.Response(200, json={})
        return httpx.Response(404, json={"message": "brak"})


def test_pulpit_metabase_zakladany_i_aktualizowany_bez_duplikatow() -> None:
    pulpit = _pulpit()
    atrapa = AtrapaMetabase()
    szczegoly = {
        "host": "127.0.0.1",
        "port": 5433,
        "dbname": "nexus",
        "user": "lejek_analityka",
        "password": "x",
    }
    with httpx.Client(transport=httpx.MockTransport(atrapa), base_url="http://metabase") as klient:
        pierwszy = pulpit.zbuduj(klient, "admin@firma.pl", "haslo-metabase", szczegoly, pulpit.BAZA)
    with httpx.Client(transport=httpx.MockTransport(atrapa), base_url="http://metabase") as klient:
        drugi = pulpit.zbuduj(klient, "admin@firma.pl", "haslo-metabase", None, pulpit.BAZA)
    assert pierwszy == drugi and len(atrapa.pulpity) == 1
    assert len(atrapa.nowe_bazy) == 1 and atrapa.nowe_bazy[0]["details"]["user"] == "lejek_analityka"
    assert len(atrapa.karty) == len(pulpit.PYTANIA), "powtórzenie aktualizuje pytania, nie mnoży ich"
    baza = next(pozycja["id"] for pozycja in atrapa.bazy if pozycja["name"] == pulpit.BAZA)
    for karta in atrapa.karty.values():
        assert karta["dataset_query"]["database"] == baza
        assert karta["dataset_query"]["type"] == "native"
        sql = karta["dataset_query"]["native"]["query"]
        # Pytania czytają wyłącznie widoki dostępne roli pulpitu — nigdy tabel.
        zrodla = set(re.findall(r"^FROM\s+([a-z_]+)", sql, re.MULTILINE))
        assert zrodla and zrodla <= set(widoki.WIDOKI_ANALITYKI), (karta["name"], zrodla)
    dashcards = atrapa.pulpity[pierwszy]["dashcards"]
    assert sorted(karta["card_id"] for karta in dashcards) == sorted(atrapa.karty)
    # Bez połączenia i bez danych do niego — jasny błąd zamiast pustego pulpitu.
    with httpx.Client(transport=httpx.MockTransport(AtrapaMetabase()), base_url="http://metabase") as klient:
        with pytest.raises(pulpit.BladPulpitu, match="Nie ma połączenia"):
            pulpit.zbuduj(klient, "admin@firma.pl", "haslo-metabase", None, pulpit.BAZA)
    assert "lejek_zdarzenia_klientow" in pulpit.sql_do_sprawdzenia()


# --- polecenia operatora ----------------------------------------------------------------------


def test_polecenia_lejka_w_nexus_cli(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    adres = f"sqlite+aiosqlite:///{(tmp_path / 'cli.db').as_posix()}"
    baza = Database(adres)
    _run(baza.create_schema())
    monkeypatch.setenv("NEXUS_DATABASE_URL", adres)
    get_settings.cache_clear()
    try:

        async def konto() -> None:
            async with baza.session() as session:
                session.add(PortalUser(email="kasia@danaco-group.pl", password_hash="x"))
                session.add(PortalUser(email="klient@firma.pl", password_hash="x"))

        _run(konto())
        assert cli.main(["lejek", "widoki"]) == 0
        assert "konta_bez_testowych" in capsys.readouterr().out
        assert cli.main(["lejek", "testowe-wstecz"]) == 0
        assert "z adresów wewnętrznych 1" in capsys.readouterr().out
        assert cli.main(["lejek", "oznacz-testowe", "--email", "Klient@Firma.pl"]) == 0
        assert cli.main(["lejek", "odznacz-testowe", "--email", "klient@firma.pl"]) == 0
        assert cli.main(["lejek", "oznacz-testowe", "--email", "brak@firma.pl"]) == 1
        assert "Nie ma konta" in capsys.readouterr().err

        async def oznaczone() -> int:
            async with baza.session() as session:
                return len((await session.scalars(select(KontoTestowe.konto_id))).all())

        assert _run(oznaczone()) == 1
    finally:
        get_settings.cache_clear()
        _run(baza.close())


# --- marża planów (plan lejka S36) ------------------------------------------------------------


def test_parametry_marzy_walidacja() -> None:
    assert marza.wartosc_parametru("kurs_usd_pln", " 3,65 ") == Decimal("3.65")
    for nazwa, surowa, komunikat in (
        ("kurs", "3.6", "Nie ma parametru kurs"),
        ("kurs_usd_pln", "dużo", "nie jest liczbą"),
        ("kurs_usd_pln", "-1", "nieujemna"),
        ("stawka_vat_proc", "123", "od 0 do 100"),
        ("koszt_api_udzial_proc", "NaN", "od 0 do 100"),
    ):
        with pytest.raises(ValueError, match=komunikat):
            marza.wartosc_parametru(nazwa, surowa)
    # Widok nie ma własnych liczb: każdy parametr to zapytanie do tabeli, a domyślne tylko tam,
    # gdzie wartość jest faktem (VAT: spółka poza rejestrem) albo zerem z definicji.
    sql = marza.widok_sql()
    for nazwa in marza.PARAMETRY:
        assert f"p.nazwa = '{nazwa}'" in sql
    assert [n for n, p in marza.PARAMETRY.items() if p.domyslna is not None] == [
        "stawka_vat_proc",
        "koszt_api_udzial_proc",
    ]


def test_raport_marzy_tekst_braki_i_puste_kwoty() -> None:
    wartosci = {nazwa: parametr.domyslna for nazwa, parametr in marza.PARAMETRY.items()}
    wiersz = {
        "tydzien": date(2026, 9, 28),
        "plan": "pro",
        "faktury": 1,
        "przychod_netto_gr": None,
        "koszt_silnika_gr": None,
        "marza_gr": None,
        "marza_proc": None,
        "wykorzystanie_4_tyg_proc": Decimal("12.5"),
    }
    wiadomosc = marza.raport([wiersz], wartosci, 8)
    assert wiadomosc.temat == "Marża planów — ostatnie 8 tygodni" and wiadomosc.kod == "raport-marzy"
    assert "Brak parametrów: kurs_usd_pln, prowizja_stripe_proc, prowizja_stripe_gr" in wiadomosc.tekst
    assert "2026-09-28  pro" in wiadomosc.tekst and "12,5%" in wiadomosc.tekst
    assert "<table>" in wiadomosc.html and "<td>pro</td>" in wiadomosc.html
    pelne = {**wartosci, "kurs_usd_pln": Decimal("4"), "prowizja_stripe_proc": Decimal(0)}
    pelne |= {"prowizja_stripe_gr": Decimal(0), "koszt_kont_silnika_zl_miesiecznie": Decimal(0)}
    wiersz |= {"przychod_netto_gr": 472_600, "koszt_silnika_gr": 4_666_700, "marza_gr": -4_194_100}
    tekst = marza.raport([wiersz], pelne, 8).tekst
    assert "Brak parametrów" not in tekst
    assert "4 726,00 zł" in tekst and "−41 941,00 zł" in tekst
    assert "W tym okresie nie ma faktur" in marza.raport([], pelne, 8).tekst


def test_polecenie_marzy_parametry_raport_i_wysylka(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    adres = f"sqlite+aiosqlite:///{(tmp_path / 'marza.db').as_posix()}"
    monkeypatch.setenv("NEXUS_DATABASE_URL", adres)
    monkeypatch.delenv("NEXUS_LEJEK_RAPORT_MARZY_DO", raising=False)
    monkeypatch.delenv("NEXUS_PORTAL_MAIL_NADAWCA", raising=False)
    get_settings.cache_clear()
    try:
        assert (
            cli.main(["lejek", "marza", "--ustaw", "kurs_usd_pln=3,98", "--ustaw", "stawka_vat_proc=23"]) == 0
        )
        wynik = capsys.readouterr().out
        assert "kurs_usd_pln = 3.98" in wynik and "stawka_vat_proc = 23" in wynik
        assert "prowizja_stripe_gr = brak" in wynik
        assert cli.main(["lejek", "marza", "--usun", "stawka_vat_proc"]) == 0
        assert "stawka_vat_proc = 0 " in capsys.readouterr().out
        assert cli.main(["lejek", "marza", "--ustaw", "kurs_usd_pln"]) == 1
        assert "NAZWA=WARTOŚĆ" in capsys.readouterr().err
        # Widok marży jest zestawieniem pulpitu — w SQLite go nie ma, polecenie mówi to wprost.
        assert cli.main(["lejek", "marza"]) == 1
        assert "tylko w PostgreSQL" in capsys.readouterr().err

        # Wysyłka: bez adresu właściciela i bez poczty aplikacji — odmowa z kodem 1 (timer powiadamia).
        wiersze = [{"tydzien": date(2026, 9, 28), "plan": "pro", "faktury": 2}]

        async def zestawienie(_baza: Database, _tygodnie: int) -> list[dict[str, Any]]:
            return wiersze

        monkeypatch.setattr(marza, "zestawienie", zestawienie)
        assert cli.main(["lejek", "marza", "--wyslij"]) == 1
        assert "NEXUS_LEJEK_RAPORT_MARZY_DO" in capsys.readouterr().err
        monkeypatch.setenv("NEXUS_LEJEK_RAPORT_MARZY_DO", "wlasciciel@danaco-group.pl")
        assert cli.main(["lejek", "marza", "--wyslij"]) == 1
        assert "poczta aplikacji nie jest skonfigurowana" in capsys.readouterr().err

        wyslane: list[tuple[str, Any]] = []

        class Nadawca:
            def wyslij(self, odbiorca: str, wiadomosc: Any, odpowiedz_do: str = "") -> None:
                wyslane.append((odbiorca, wiadomosc))

        monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: Nadawca())
        assert cli.main(["lejek", "marza", "--wyslij", "--tygodnie", "4"]) == 0
        assert "Raport marży wysłany" in capsys.readouterr().out
        ((odbiorca, wiadomosc),) = wyslane
        assert odbiorca == "wlasciciel@danaco-group.pl"
        assert wiadomosc.temat == "Marża planów — ostatnie 4 tygodni" and "2026-09-28  pro" in wiadomosc.tekst
    finally:
        get_settings.cache_clear()


@pytest.mark.skipif(not POSTGRES_URL, reason="Brak NEXUS_TEST_POSTGRES_URL")
async def test_widok_marzy_tydzien_i_plan_z_faktur_i_ksiegi(baza: Database) -> None:
    """S36: wiersz na plan i tydzień; brak parametru — pusta kwota, nie zero; konto testowe pominięte."""
    teraz = utcnow()
    pro, osobisty, tester = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    async with baza.session() as session:
        for konto, email, plan in (
            (pro, "pro@firma.pl", ""),
            (osobisty, "osobisty@firma.pl", "osobisty"),
            (tester, "tester@firma.pl", "pro"),
        ):
            session.add(PortalUser(id=konto, email=email, password_hash="x", plan=plan, created_at=teraz))
        session.add(Subskrypcja(uzytkownik=str(pro), plan_kod="pro", status="aktywna"))
        for numer, (konto, kwota) in enumerate(((pro, 4900), (osobisty, 1900), (tester, 9900))):
            session.add(
                Faktura(
                    stripe_invoice_id=f"in_marza_{numer}",
                    uzytkownik=str(konto),
                    kwota_gr=kwota,
                    status="paid",
                    oplacona_at=teraz,
                )
            )
        for konto, zmiana, powod, koszt in (
            (pro, 20_000, "odnowienie", None),
            (pro, -1_000, "przebieg", 1.5),
            (pro, -500, "przebieg", 0.5),
            (osobisty, -300, "przebieg", 1.0),
            (tester, -9_000, "przebieg", 50.0),
        ):
            szczegoly = {"uzycie": {"total_cost_usd": koszt}} if koszt is not None else {}
            session.add(
                RuchKredytow(
                    owner_id=konto,
                    zmiana=zmiana,
                    saldo_po=0,
                    powod=powod,
                    szczegoly=szczegoly,
                    created_at=teraz,
                )
            )
    await konta_testowe.oznacz(baza, tester, konta_testowe.POWOD_RECZNIE)
    await widoki.utworz_widoki(baza)

    async def wiersze() -> dict[str, dict[str, Any]]:
        return {wiersz["plan"]: wiersz for wiersz in await marza.zestawienie(baza, 1)}

    # Bez parametrów: przychód brutto i praca są, a kwoty zależne od kursu, prowizji i kont — puste.
    bez = await wiersze()
    assert set(bez) == {"pro", "osobisty"}
    assert bez["pro"]["przychod_brutto_gr"] == 4900 and bez["pro"]["faktury"] == 1
    assert bez["pro"]["kredyty_przydzielone"] == 20_000 and bez["pro"]["kredyty_zuzyte"] == 1_500
    assert bez["pro"]["konta_z_praca"] == 1 and bez["pro"]["koszt_cennikowy_usd"] == Decimal("2.0000")
    assert bez["pro"]["wykorzystanie_4_tyg_proc"] == Decimal("7.5") and bez["pro"]["vat_gr"] == 0
    for kolumna in (
        "prowizja_stripe_gr",
        "przychod_netto_gr",
        "koszt_cennikowy_gr",
        "koszt_silnika_gr",
        "marza_gr",
    ):
        assert bez["pro"][kolumna] is None, kolumna

    # Z parametrami: prowizja 1,5% + 1 zł od faktury, kurs 4, konta silnika 3043,75 zł miesięcznie
    # (700 zł tygodniowo) rozdzielone według kosztu cennikowego 2 : 1.
    await marza.ustaw_parametry(
        baza,
        {
            "kurs_usd_pln": Decimal(4),
            "prowizja_stripe_proc": Decimal("1.5"),
            "prowizja_stripe_gr": Decimal(100),
            "koszt_kont_silnika_zl_miesiecznie": Decimal("3043.75"),
        },
    )
    z = await wiersze()
    assert z["pro"]["prowizja_stripe_gr"] == 174 and z["pro"]["przychod_netto_gr"] == 4726
    assert z["pro"]["koszt_cennikowy_gr"] == 800 and z["pro"]["koszt_kont_gr"] == 46_667
    assert z["pro"]["koszt_silnika_gr"] == 46_667 and z["pro"]["marza_gr"] == 4726 - 46_667
    assert z["osobisty"]["przychod_netto_gr"] == 1900 - 129 and z["osobisty"]["koszt_kont_gr"] == 23_333
    # Klucz API: płacony koszt cennikowy (100%) zamiast kont; VAT 23% zawarty w kwocie faktury.
    await marza.ustaw_parametry(
        baza,
        {
            "koszt_api_udzial_proc": Decimal(100),
            "koszt_kont_silnika_zl_miesiecznie": Decimal(0),
            "stawka_vat_proc": Decimal(23),
        },
    )
    api = (await wiersze())["pro"]
    assert api["vat_gr"] == 916 and api["przychod_netto_gr"] == 4900 - 916 - 174
    assert api["koszt_silnika_gr"] == 800 and api["marza_gr"] == 4900 - 916 - 174 - 800
    assert api["marza_proc"] == Decimal("79.0")  # 3010 / 3810
    wiadomosc = marza.raport(list((await wiersze()).values()), await marza.parametry(baza), 1)
    assert "Brak parametrów" not in wiadomosc.tekst and "pro" in wiadomosc.tekst
