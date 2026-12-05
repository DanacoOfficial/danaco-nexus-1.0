# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_account_data.py
# Responsibility:   Implements test_account_data.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konta Nexus Home: zgody, plan w profilu, dane nabywcy, zmiana adresu, eksport, kontakt, aplikacje."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from nexus_accounts import accounts as konta
from nexus_home import documents as dokumenty
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.accounts import PortalSession, PortalUser
from nexus_home.models.consents import PortalZgoda
from nexus_home.models.mail import WiadomoscPoczty
from nexus_home.payments import credits as kredyty
from nexus_home.payments.model import STATUS_AKTYWNA, Subskrypcja

HASLO = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
ADRES = "klient@example.com"


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="https://test.danaco-nexus.pl",
        adresy_aplikacji={"nexus": "https://app.example.test"},
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        yield test_client


def zarejestruj(client: TestClient, email: str = ADRES) -> dict[str, Any]:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"email": email, "password": HASLO, "name": "Jan Kowalski", "zgoda": True},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def odczytaj(settings: Settings, model: Any) -> list[Any]:
    async def run() -> list[Any]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                return list((await session.scalars(select(model))).all())
        finally:
            await database.close()

    return asyncio.run(run())


def kolejka(settings: Settings) -> list[WiadomoscPoczty]:
    return sorted(odczytaj(settings, WiadomoscPoczty), key=lambda wiadomosc: wiadomosc.utworzona_at)


def token_z_wiadomosci(wiadomosc: WiadomoscPoczty) -> str:
    return str(wiadomosc.zmienne["link"]).split("#token=", 1)[1]


# --- zgody przy rejestracji -----------------------------------------------------------------------


def test_rejestracja_bez_zgody_nie_zaklada_konta(client: TestClient, settings: Settings) -> None:
    for tresc in ({}, {"zgoda": False}):
        odpowiedz = client.post(
            "/api/account/registration",
            json={"email": ADRES, "password": HASLO, **tresc},
            headers=HEADERS,
        )
        assert odpowiedz.status_code == 422 and "regulaminu" in odpowiedz.json()["detail"]
    assert odczytaj(settings, PortalUser) == []


def test_rejestracja_zapisuje_zgody_z_wersjami_dokumentow(client: TestClient, settings: Settings) -> None:
    konto = zarejestruj(client)
    zgody_konta = sorted(odczytaj(settings, PortalZgoda), key=lambda zgoda: zgoda.rodzaj)
    assert [zgoda.rodzaj for zgoda in zgody_konta] == ["powierzenie", "rejestracja"]
    for zgoda in zgody_konta:
        assert str(zgoda.user_id) == konto["id"]
        assert zgoda.regulamin_wersja == dokumenty.wersje()["terms"]
        assert zgoda.polityka_wersja == dokumenty.wersje()["privacy"]
    assert "umowy powierzenia" in zgody_konta[1].tresc


# --- plan w profilu ---------------------------------------------------------------------------------


def test_profil_pokazuje_plan_z_subskrypcji(client: TestClient, settings: Settings) -> None:
    konto = zarejestruj(client)
    assert (konto["plan"], konto["nazwa_planu"]) == ("free", "Nexus Free")
    assert client.get("/api/account/me").json()["nazwa_planu"] == "Nexus Free"

    async def nadaj() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                session.add(
                    Subskrypcja(uzytkownik=konto["id"], plan_kod="professional", status=STATUS_AKTYWNA)
                )
        finally:
            await database.close()

    asyncio.run(nadaj())
    profil = client.get("/api/account/me").json()
    assert (profil["plan"], profil["nazwa_planu"]) == ("professional", "Professional")
    assert client.get("/api/account/session").json()["konto"]["nazwa_planu"] == "Professional"


# --- dane nabywcy -----------------------------------------------------------------------------------


def test_nip_z_poprawna_suma_kontrolna() -> None:
    assert konta.sprawdz_nip("PL 548-273-48-02") == "5482734802"
    assert konta.sprawdz_nip("  ") == ""
    for zly in ("5482734803", "123", "54827348o2"):
        with pytest.raises(konta.BladKonta):
            konta.sprawdz_nip(zly)


def test_profil_zapisuje_nip_i_adres_oraz_zachowuje_pominiete_pola(client: TestClient) -> None:
    zarejestruj(client)
    odpowiedz = client.patch(
        "/api/account/profile",
        json={
            "name": "Jan",
            "company": "Studio Nowak",
            "nip": "548-273-48-02",
            "adres_linia": "Rynek 1",
            "adres_kod_pocztowy": "43-400",
            "adres_miasto": "Cieszyn",
        },
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json()["nip"] == "5482734802" and odpowiedz.json()["adres_miasto"] == "Cieszyn"

    tylko_nazwa = client.patch("/api/account/profile", json={"name": "Janusz"}, headers=HEADERS).json()
    assert tylko_nazwa["nip"] == "5482734802" and tylko_nazwa["adres_linia"] == "Rynek 1"

    usuniete = client.patch(
        "/api/account/profile", json={"name": "Janusz", "nip": ""}, headers=HEADERS
    ).json()
    assert usuniete["nip"] == "" and usuniete["adres_kod_pocztowy"] == "43-400"


@pytest.mark.parametrize(
    "zmiana",
    [
        {"nip": "5482734803"},
        {"adres_linia": "Rynek 1"},
        {"adres_linia": "Rynek 1", "adres_kod_pocztowy": "43400", "adres_miasto": "Cieszyn"},
    ],
    ids=["suma-kontrolna", "adres-niekompletny", "kod-pocztowy"],
)
def test_profil_odrzuca_bledny_nip_i_niekompletny_adres(client: TestClient, zmiana: dict[str, str]) -> None:
    zarejestruj(client)
    odpowiedz = client.patch("/api/account/profile", json={"name": "Jan", **zmiana}, headers=HEADERS)
    assert odpowiedz.status_code == 422
    assert client.get("/api/account/me").json()["nip"] == ""


# --- zmiana adresu e-mail ------------------------------------------------------------------------


def popros_o_zmiane(client: TestClient, nowy: str, haslo: str = HASLO) -> Any:
    return client.post(
        "/api/account/change-address", json={"nowy_email": nowy, "password": haslo}, headers=HEADERS
    )


def test_zmiana_adresu_wymaga_hasla_i_wolnego_adresu(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    zarejestruj(TestClient(client.app), "zajety@example.com")
    assert popros_o_zmiane(client, "nowy@example.com", "inne-haslo-2026").status_code == 401
    zajety = popros_o_zmiane(client, "zajety@example.com")
    assert zajety.status_code == 422 and "już istnieje" in zajety.json()["detail"]
    ten_sam = popros_o_zmiane(client, ADRES)
    assert ten_sam.status_code == 422 and ten_sam.json()["detail"].startswith("To już jest")
    assert [w.kod for w in kolejka(settings) if w.kod.startswith("zmiana-adresu")] == []


def test_zmiana_adresu_potwierdzenie_na_nowy_i_powiadomienie_na_stary(
    client: TestClient, settings: Settings
) -> None:
    konto = zarejestruj(client)
    assert popros_o_zmiane(client, "Nowy@Example.com").status_code == 202
    wiadomosci = {w.kod: w for w in kolejka(settings) if w.kod.startswith("zmiana-adresu")}
    assert wiadomosci["zmiana-adresu-potwierdz"].odbiorca == "nowy@example.com"
    assert wiadomosci["zmiana-adresu-prosba"].odbiorca == ADRES
    assert wiadomosci["zmiana-adresu-prosba"].zmienne["nowy_email"] == "nowy@example.com"
    assert client.get("/api/account/me").json()["email"] == ADRES

    token = token_z_wiadomosci(wiadomosci["zmiana-adresu-potwierdz"])
    anonim = TestClient(client.app)
    potwierdzenie = anonim.post(
        "/api/account/change-address/confirmation", json={"token": token}, headers=HEADERS
    )
    assert potwierdzenie.status_code == 200 and potwierdzenie.json()["email"] == "nowy@example.com"

    assert client.get("/api/account/me").status_code == 401
    stare = client.post("/api/account/login", json={"email": ADRES, "password": HASLO}, headers=HEADERS)
    assert stare.status_code == 401
    nowe = client.post(
        "/api/account/login", json={"email": "nowy@example.com", "password": HASLO}, headers=HEADERS
    )
    assert nowe.status_code == 200 and nowe.json()["id"] == konto["id"] and nowe.json()["email_confirmed"]
    wykonana = [w for w in kolejka(settings) if w.kod == "zmiana-adresu-wykonana"]
    assert [w.odbiorca for w in wykonana] == [ADRES]
    ponownie = anonim.post("/api/account/change-address/confirmation", json={"token": token}, headers=HEADERS)
    assert ponownie.status_code == 422


def test_zmiana_adresu_konczy_sesje_przegladarki(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    popros_o_zmiane(client, "nowy@example.com")
    [potwierdz] = [w for w in kolejka(settings) if w.kod == "zmiana-adresu-potwierdz"]
    client.post(
        "/api/account/change-address/confirmation",
        json={"token": token_z_wiadomosci(potwierdz)},
        headers=HEADERS,
    )
    assert odczytaj(settings, PortalSession) == []


def test_nowa_prosba_uniewaznia_wczesniejsza(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    popros_o_zmiane(client, "pierwszy@example.com")
    popros_o_zmiane(client, "drugi@example.com")
    pierwszy, drugi = [w for w in kolejka(settings) if w.kod == "zmiana-adresu-potwierdz"]
    odpowiedz = client.post(
        "/api/account/change-address/confirmation",
        json={"token": token_z_wiadomosci(pierwszy)},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422
    assert drugi.odbiorca == "drugi@example.com"


def test_potwierdzenie_zmiany_adresu_nie_przyjmuje_cudzego_tokenu(client: TestClient) -> None:
    odpowiedz = client.post(
        "/api/account/change-address/confirmation", json={"token": "nie-ma-takiego-tokenu"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 422


# --- eksport danych -------------------------------------------------------------------------------


def test_eksport_wymaga_logowania_i_nie_zawiera_hasla(client: TestClient) -> None:
    assert client.get("/api/account/export").status_code == 401
    konto = zarejestruj(client)
    odpowiedz = client.get("/api/account/export")
    assert odpowiedz.status_code == 200
    assert odpowiedz.headers["content-disposition"].startswith('attachment; filename="dane-konta-')
    assert odpowiedz.headers["cache-control"] == "no-store"
    dane = odpowiedz.json()
    assert dane["konto"]["id"] == konto["id"] and dane["konto"]["email"] == ADRES
    assert sorted(zgoda["rodzaj"] for zgoda in dane["zgody"]) == ["powierzenie", "rejestracja"]
    assert len(dane["sesje_przegladarki"]) == 1 and dane["subskrypcja"] is None
    assert "password" not in odpowiedz.text and "$argon2" not in odpowiedz.text


def test_eksport_zawiera_cala_ksiege_kredytow(client: TestClient, settings: Settings) -> None:
    konto = zarejestruj(client)

    async def dopisz() -> None:
        database = Database(settings.database_url)
        try:
            for numer in range(230):
                await kredyty.przydziel(database, uuid.UUID(konto["id"]), 1, "korekta", f"wpis {numer}")
        finally:
            await database.close()

    asyncio.run(dopisz())
    dane = client.get("/api/account/export").json()
    assert len(dane["kredyty"]["ksiega"]) >= 230


# --- formularz kontaktowy -------------------------------------------------------------------------


def napisz(client: TestClient, **pola: str) -> Any:
    tresc = {"imie": "Ola", "email": "ola@example.com", "temat": "Pytanie o plan", "tresc": "Dzień dobry."}
    return client.post("/api/account/contact", json={**tresc, **pola}, headers=HEADERS)


def test_formularz_kontaktowy_kolejkuje_wiadomosc_do_pomocy(client: TestClient, settings: Settings) -> None:
    odpowiedz = napisz(client, temat="  Pytanie\no   plan  ")
    assert odpowiedz.status_code == 202
    [wiadomosc] = kolejka(settings)
    assert wiadomosc.kod == "wiadomosc-z-formularza" and wiadomosc.odbiorca == "support@danaco-nexus.pl"
    assert wiadomosc.zmienne["email_nadawcy"] == "ola@example.com"
    assert wiadomosc.zmienne["temat"] == "Pytanie o plan"


def test_formularz_kontaktowy_odrzuca_zly_adres_i_brak_naglowka(
    client: TestClient, settings: Settings
) -> None:
    assert napisz(client, email="bez-malpy").status_code == 422
    brak_naglowka = client.post(
        "/api/account/contact",
        json={"email": "ola@example.com", "temat": "x", "tresc": "y"},
    )
    assert brak_naglowka.status_code == 403
    assert kolejka(settings) == []


def test_formularz_kontaktowy_ogranicza_liczbe_wiadomosci_z_adresu(
    client: TestClient, settings: Settings
) -> None:
    kody = [napisz(client).status_code for _ in range(6)]
    assert kody == [202, 202, 202, 202, 202, 429]
    assert len(kolejka(settings)) == 5


# --- wykaz aplikacji ------------------------------------------------------------------------------


def test_wykaz_aplikacji_z_konfiguracji_etapu(client: TestClient, settings: Settings) -> None:
    wykaz = {pozycja["kod"]: pozycja for pozycja in client.get("/api/account/apps").json()}
    assert wykaz["nexus"] == {
        "kod": "nexus",
        "nazwa": "Nexus",
        "dostepna": True,
        "adres": "https://app.example.test",
    }
    assert wykaz["nexus-one"]["dostepna"] is False and wykaz["nexus-one"]["adres"] == ""
    assert wykaz["nexus-mail"]["dostepna"] is False

    wydane = settings.model_copy(update={"aplikacje_wejscia": {"nexus-mail": "https://poczta.example.test"}})
    with TestClient(create_app(wydane, dzienniki=False)) as po_wydaniu:
        wykaz = {pozycja["kod"]: pozycja for pozycja in po_wydaniu.get("/api/account/apps").json()}
    assert wykaz["nexus-mail"]["dostepna"] is True and wykaz["nexus-mail"]["adres"].startswith(
        "https://poczta."
    )


def test_wejscie_aplikacji_tylko_https() -> None:
    with pytest.raises(ValueError, match="adres https"):
        Settings(aplikacje_wejscia={"nexus-one": "http://pobierz.example.test"})
    with pytest.raises(ValueError, match="nieznana aplikacja"):
        Settings(aplikacje_wejscia={"inna": "https://inna.example.test"})


def test_nowy_uzytkownik_ma_uuid_i_pusty_nip(client: TestClient) -> None:
    konto = zarejestruj(client)
    assert uuid.UUID(konto["id"]) and konto["nip"] == "" and konto["adres_miasto"] == ""

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
