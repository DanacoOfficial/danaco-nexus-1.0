"""Trasy ``/api/poczta/skrzynki``: izolacja kont i moduł wyłączony bez ustawień Stalwarta."""

# Wspólne fikstury z skrzynki_pomoc są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from dataclasses import dataclass

import pytest
from fastapi.testclient import TestClient
from skrzynki_pomoc import (  # noqa: F401
    HEADERS,
    konto_portalu,
    powitania,
    sesja,
    settings,
    ustawienia_skrzynek,
)
from stalwart_atrapa import AtrapaStalwarta

from nexus.api.app import create_app
from nexus.api.auth import COOKIE_NAME
from nexus.api.modules import poczta as poczta_api
from nexus.config import Settings
from nexus.db import Database
from nexus.skrzynki.klient import KlientStalwart
from nexus.skrzynki.konfiguracja import UstawieniaSkrzynek


@dataclass
class Srodowisko:
    client: TestClient
    settings: Settings
    atrapa: AtrapaStalwarta
    anna: uuid.UUID
    bartek: uuid.UUID
    tokeny: dict[uuid.UUID, str]

    def jako(self, owner: uuid.UUID) -> TestClient:
        self.client.cookies.set(COOKIE_NAME, self.tokeny[owner])
        return self.client

    def baza(self) -> Database:
        return Database(self.settings.database_url)


def _przygotuj(client: TestClient, settings: Settings, ustawienia: UstawieniaSkrzynek) -> Srodowisko:
    atrapa = AtrapaStalwarta()
    client.app.state.ustawienia_skrzynek = ustawienia
    client.app.state.klient_serwera_poczty = KlientStalwart(ustawienia, transport=atrapa.transport())

    async def konta() -> tuple[uuid.UUID, uuid.UUID, dict[uuid.UUID, str]]:
        database = Database(settings.database_url)
        anna = await konto_portalu(database, nazwa="Anna Kowalska")
        bartek = await konto_portalu(database, nazwa="Bartek Wiśniewski")
        tokeny = {anna: await sesja(database, anna), bartek: await sesja(database, bartek)}
        await database.close()
        return anna, bartek, tokeny

    anna, bartek, tokeny = asyncio.run(konta())
    return Srodowisko(client, settings, atrapa, anna, bartek, tokeny)


@pytest.fixture
def srodowisko(settings: Settings) -> Iterator[Srodowisko]:
    with TestClient(create_app(settings), headers=HEADERS) as client:
        yield _przygotuj(client, settings, ustawienia_skrzynek())


@pytest.fixture
def wylaczone(settings: Settings) -> Iterator[Srodowisko]:
    with TestClient(create_app(settings), headers=HEADERS) as client:
        yield _przygotuj(client, settings, UstawieniaSkrzynek())


def test_trasy_wymagaja_logowania(srodowisko: Srodowisko) -> None:
    srodowisko.client.cookies.clear()
    assert srodowisko.client.get("/api/poczta/skrzynki").status_code == 401
    assert srodowisko.client.post("/api/poczta/skrzynki", json={"nazwa": "anna"}).status_code == 401


def test_zalozenie_widzi_tylko_wlasciciel(srodowisko: Srodowisko) -> None:
    anna = srodowisko.jako(srodowisko.anna)
    stan = anna.get("/api/poczta/skrzynki").json()
    assert stan["mozna_zalozyc"] and stan["propozycja"] == "anna.kowalska"
    assert stan["domena"] == "nexus.mail.pl"

    odpowiedz = anna.post("/api/poczta/skrzynki", json={"nazwa": "anna.kowalska"})
    assert odpowiedz.status_code == 201, odpowiedz.text
    assert odpowiedz.json()["skrzynka"]["adres"] == "anna.kowalska@nexus.mail.pl"

    bartek = srodowisko.jako(srodowisko.bartek)
    assert bartek.get("/api/poczta/skrzynki").json()["skrzynki"] == []
    assert bartek.get("/api/poczta/stan").json()["accounts"] == []
    # Zajęty adres innego konta: odmowa bez ujawniania, czyj jest.
    kolizja = bartek.post("/api/poczta/skrzynki", json={"nazwa": "anna.kowalska"})
    assert kolizja.status_code == 409


def test_sprawdzenie_nazwy_i_pomylka_z_obca_domena(srodowisko: Srodowisko) -> None:
    anna = srodowisko.jako(srodowisko.anna)
    wynik = anna.get("/api/poczta/skrzynki/sprawdz", params={"nazwa": "anna@nexus.pl"}).json()
    assert not wynik["wolny"] and "nexus.pl" in wynik["powod"] and "innej firmy" in wynik["powod"]
    wolny = anna.get("/api/poczta/skrzynki/sprawdz", params={"nazwa": "anna"}).json()
    assert wolny == {
        "nazwa": "anna",
        "adres": "anna@nexus.mail.pl",
        "wolny": True,
        "powod": "",
        "propozycje": [],
    }


def test_bez_ustawien_stalwarta_trasy_mowia_ze_skrzynek_nie_ma(wylaczone: Srodowisko) -> None:
    anna = wylaczone.jako(wylaczone.anna)

    stan = anna.get("/api/poczta/skrzynki").json()
    zalozenie = anna.post("/api/poczta/skrzynki", json={"nazwa": "anna"})
    sprawdzenie = anna.get("/api/poczta/skrzynki/sprawdz", params={"nazwa": "anna"})

    assert not stan["wlaczone"] and not stan["dostepne"] and stan["skrzynki"] == []
    assert zalozenie.status_code == 503
    assert sprawdzenie.status_code == 403
    assert wylaczone.atrapa.zadania == []
    # Istniejące trasy modułu Poczta działają jak przed modułem skrzynek.
    assert anna.get("/api/poczta/stan").json() == {"configured": False, "address": "", "accounts": []}


def _zaloz(srodowisko: Srodowisko, owner: uuid.UUID, nazwa: str) -> dict[str, object]:
    odpowiedz = srodowisko.jako(owner).post("/api/poczta/skrzynki", json={"nazwa": nazwa})
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()["skrzynka"]


def test_haslo_aplikacji_pokazane_raz_i_tylko_wlascicielowi(srodowisko: Srodowisko) -> None:
    skrzynka = _zaloz(srodowisko, srodowisko.anna, "anna")
    anna = srodowisko.jako(srodowisko.anna)

    nowe = anna.post(f"/api/poczta/skrzynki/{skrzynka['id']}/hasla", json={"etykieta": "Thunderbird"})
    assert nowe.status_code == 201, nowe.text
    dane = nowe.json()
    assert dane["login"] == "anna@nexus.mail.pl" and dane["tajne"]
    assert srodowisko.atrapa.sprawdz_logowanie("anna@nexus.mail.pl", dane["tajne"])
    assert dane["tajne"] not in anna.get("/api/poczta/skrzynki").text

    bartek = srodowisko.jako(srodowisko.bartek)
    obce = bartek.post(f"/api/poczta/skrzynki/{skrzynka['id']}/hasla", json={"etykieta": "x"})
    odwolanie = bartek.delete(f"/api/poczta/skrzynki/{skrzynka['id']}/hasla/{dane['haslo']['id']}")
    assert obce.status_code == odwolanie.status_code == 404
    assert srodowisko.atrapa.sprawdz_logowanie("anna@nexus.mail.pl", dane["tajne"])

    anna = srodowisko.jako(srodowisko.anna)
    assert anna.delete(f"/api/poczta/skrzynki/{skrzynka['id']}/hasla/{dane['haslo']['id']}").json() == {
        "ok": True
    }
    assert not srodowisko.atrapa.sprawdz_logowanie("anna@nexus.mail.pl", dane["tajne"])


def test_usuniecie_skrzynki_tylko_przez_wlasciciela(srodowisko: Srodowisko) -> None:
    skrzynka = _zaloz(srodowisko, srodowisko.anna, "anna")

    bartek = srodowisko.jako(srodowisko.bartek)
    obce = bartek.post(f"/api/poczta/skrzynki/{skrzynka['id']}/usun", json={"adres": "anna@nexus.mail.pl"})
    assert obce.status_code == 404
    assert srodowisko.atrapa.konto_adresu("anna@nexus.mail.pl") is not None

    anna = srodowisko.jako(srodowisko.anna)
    wynik = anna.post(f"/api/poczta/skrzynki/{skrzynka['id']}/usun", json={"adres": "anna@nexus.mail.pl"})
    assert wynik.json() == {"ok": True, "zakonczone": True}
    assert srodowisko.atrapa.konto_adresu("anna@nexus.mail.pl") is None
    assert anna.get("/api/poczta/skrzynki").json()["skrzynki"] == []
    assert anna.post("/api/poczta/skrzynki", json={"nazwa": "anna"}).status_code == 409


def test_zlecenie_eksportu_tylko_przez_wlasciciela(srodowisko: Srodowisko) -> None:
    skrzynka = _zaloz(srodowisko, srodowisko.anna, "anna")

    obce = srodowisko.jako(srodowisko.bartek).post(f"/api/poczta/skrzynki/{skrzynka['id']}/eksport")
    wlasne = srodowisko.jako(srodowisko.anna).post(f"/api/poczta/skrzynki/{skrzynka['id']}/eksport")

    assert obce.status_code == 404
    assert wlasne.status_code == 202 and wlasne.json()["skrzynka"]["eksport_zlecony_at"]


def test_skrzynki_nexusa_nie_da_sie_odlaczyc_ani_nadpisac(
    srodowisko: Srodowisko, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Serwer z formularza przechodzi kontrolę adresu publicznego (bez DNS w testach), więc
    # odpowiedź zależy wyłącznie od tego, że adres należy do skrzynki Nexusa.
    monkeypatch.setattr(poczta_api, "_public_host", lambda host, _port: host == "imap.example.com")
    _zaloz(srodowisko, srodowisko.anna, "anna")
    anna = srodowisko.jako(srodowisko.anna)

    (konto,) = anna.get("/api/poczta/stan").json()["accounts"]
    assert konto["address"] == "anna@nexus.mail.pl" and konto["zrodlo"] == "nexus"

    odlaczenie = anna.delete("/api/poczta/konta/anna@nexus.mail.pl")
    nadpisanie = anna.post(
        "/api/poczta/konta",
        json={"login": "anna@nexus.mail.pl", "haslo": "cudze", "imap_host": "imap.example.com"},
    )

    assert odlaczenie.status_code == nadpisanie.status_code == 409
    assert "Usuń skrzynkę" in odlaczenie.json()["detail"]
    assert [k["zrodlo"] for k in anna.get("/api/poczta/stan").json()["accounts"]] == ["nexus"]
