# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_mailboxes_api.py
# Responsibility:   Implements test_mailboxes_api.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Trasy ``/api/poczta/skrzynki``: odesłanie do skrzynki konta, izolacja kont, moduł wyłączony bez
Stalwarta."""

# Wspólne fikstury z skrzynki_pomoc są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from dataclasses import dataclass

import pytest
from fastapi.testclient import TestClient
from mailboxes_help import (  # noqa: F401
    HEADERS,
    konto_portalu,
    sesja,
    settings,
    ustawienia_skrzynek,
    zaloz_skrzynke,
)
from stalwart_mock import AtrapaStalwarta

from nexus.api.app import create_app
from nexus.api.auth import COOKIE_NAME
from nexus.api.modules import mail as poczta_api
from nexus.config import Settings
from nexus.db import Database
from nexus.mailboxes.client import KlientStalwart
from nexus.mailboxes.configuration import UstawieniaSkrzynek


@dataclass
class Srodowisko:
    client: TestClient
    settings: Settings
    ustawienia: UstawieniaSkrzynek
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
    return Srodowisko(client, settings, ustawienia, atrapa, anna, bartek, tokeny)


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


def test_stan_odsyla_do_skrzynki_konta_home_a_zakladac_nie_wolno(srodowisko: Srodowisko) -> None:
    """Skrzynkę zakłada rejestracja w Nexus Home; Nexus tylko odsyła i obsługuje starsze
    skrzynki."""
    anna = srodowisko.jako(srodowisko.anna)
    stan = anna.get("/api/poczta/skrzynki").json()
    assert stan["domena"] == "nexus.mail.pl" and stan["skrzynki"] == []
    assert stan["skrzynka_konta"]["adres"].endswith("@example.com")
    assert not {"mozna_zalozyc", "propozycja", "limit", "plan"} & set(stan)

    # Trasy zakładania skrzynki i sprawdzania nazw nie istnieją.
    assert anna.post("/api/poczta/skrzynki", json={"nazwa": "anna.kowalska"}).status_code == 405
    assert anna.get("/api/poczta/skrzynki/sprawdz", params={"nazwa": "anna"}).status_code in (404, 405)

    _zaloz(srodowisko, srodowisko.anna, "anna.kowalska")
    stan = anna.get("/api/poczta/skrzynki").json()
    assert [skrzynka["adres"] for skrzynka in stan["skrzynki"]] == ["anna.kowalska@nexus.mail.pl"]
    bartek = srodowisko.jako(srodowisko.bartek)
    assert bartek.get("/api/poczta/skrzynki").json()["skrzynki"] == []
    assert bartek.get("/api/poczta/stan").json()["accounts"] == []


def test_bez_ustawien_stalwarta_trasy_mowia_ze_skrzynek_nie_ma(wylaczone: Srodowisko) -> None:
    anna = wylaczone.jako(wylaczone.anna)

    stan = anna.get("/api/poczta/skrzynki").json()

    assert not stan["wlaczone"] and not stan["dostepne"] and stan["skrzynki"] == []
    assert wylaczone.atrapa.zadania == []
    # Istniejące trasy modułu Poczta działają jak przed modułem skrzynek.
    assert anna.get("/api/poczta/stan").json() == {"configured": False, "address": "", "accounts": []}


def _zaloz(srodowisko: Srodowisko, owner: uuid.UUID, nazwa: str) -> dict[str, object]:
    """Skrzynka założona wcześniej przez Nexusa (stan sprzed rejestracji w Home), bez trasy zakładania."""

    async def zaloz() -> dict[str, object]:
        database = srodowisko.baza()
        try:
            klient = srodowisko.client.app.state.klient_serwera_poczty
            skrzynka = await zaloz_skrzynke(
                srodowisko.settings, srodowisko.ustawienia, database, klient, owner, nazwa
            )
            return {"id": str(skrzynka.id), "adres": skrzynka.adres}
        finally:
            await database.close()

    return asyncio.run(zaloz())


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

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
