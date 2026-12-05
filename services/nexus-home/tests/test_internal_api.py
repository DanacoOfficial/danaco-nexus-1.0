# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_internal_api.py
# Responsibility:   Implements test_internal_api.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wewnętrzne API Home ↔ program kont: podpis kluczem usługi, trasy obu programów, tryb osobnych programów."""

from __future__ import annotations

import asyncio
import json
import uuid
from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from nexus_accounts import home_link
from nexus_accounts.app import create_app as create_accounts_app
from nexus_home import access as dostep
from nexus_home import account_directory, account_events, service_auth
from nexus_home import apps as aplikacje
from nexus_home.api.app import create_app as create_home_app
from nexus_home.api.family_company import KOD_ZLE_HASLO
from nexus_home.config import Settings
from nexus_home.db import Database

HASLO = "Bardzo-Dlugie-Haslo-123!"
KLUCZ = b"k" * 48
EMAIL = "klient@example.com"
CZAS = {"czas": "15.11.2026, 13:00"}


def _settings(tmp_path: Path, nazwa: str, klucz: bool = True) -> Settings:
    plik = tmp_path / f"{nazwa}-klucz"
    if klucz:
        plik.write_bytes(KLUCZ + b"\n")
    return Settings(
        data_dir=tmp_path / nazwa,
        database_url=f"sqlite+aiosqlite:///{(tmp_path / f'{nazwa}.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        internal_key_file=plik,
    )


def _signed(
    client: TestClient, metoda: str, sciezka: str, dane: Any = None, klucz: bytes = KLUCZ
) -> httpx.Response:
    tresc = json.dumps(dane).encode() if dane is not None else b""
    naglowki = {service_auth.SIGNATURE_HEADER: service_auth.sign(klucz, metoda, sciezka, tresc)}
    if dane is not None:
        naglowki["Content-Type"] = "application/json"
    return client.request(metoda, sciezka, content=tresc, headers=naglowki)


@asynccontextmanager
async def _running(app: Any) -> AsyncIterator[httpx.ASGITransport]:
    """Aplikacja z cyklem życia w bieżącej pętli i transport ASGI do niej (bez wątku ``TestClient``)."""
    async with app.router.lifespan_context(app):
        yield httpx.ASGITransport(app=app)


@pytest.fixture
def accounts(tmp_path: Path) -> Iterator[TestClient]:
    with TestClient(create_accounts_app(_settings(tmp_path, "konta"), dzienniki=False)) as klient:
        odpowiedz = klient.post(
            "/api/account/registration",
            json={"email": EMAIL, "password": HASLO, "name": "Jan Kowalski", "zgoda": True},
            headers={"X-Nexus-Request": "1"},
        )
        assert odpowiedz.status_code == 201, odpowiedz.text
        yield klient


@pytest.fixture
def registries() -> Iterator[None]:
    """Przywraca rejestry ``account_events`` (płatności rejestrują obsługi przy imporcie w tym procesie)."""
    nazwy = [
        n
        for n in vars(account_events)
        if n.startswith("_")
        and not n.startswith("__")
        and isinstance(getattr(account_events, n), list | dict)
    ]
    kopie = {n: getattr(account_events, n).copy() for n in nazwy}
    yield
    for nazwa, kopia in kopie.items():
        rejestr = getattr(account_events, nazwa)
        rejestr.clear()
        rejestr.update(kopia) if isinstance(rejestr, dict) else rejestr.extend(kopia)


def test_podpis_obejmuje_czas_metode_sciezke_i_tresc() -> None:
    naglowek = service_auth.sign(KLUCZ, "post", "/internal/x?a=1", b"{}", timestamp=1_000)
    assert service_auth.signature_valid(KLUCZ, "POST", "/internal/x?a=1", b"{}", naglowek, now=1_100)
    assert not service_auth.signature_valid(KLUCZ, "POST", "/internal/x?a=2", b"{}", naglowek, now=1_100)
    assert not service_auth.signature_valid(KLUCZ, "POST", "/internal/x?a=1", b"[]", naglowek, now=1_100)
    assert not service_auth.signature_valid(KLUCZ, "GET", "/internal/x?a=1", b"{}", naglowek, now=1_100)
    assert not service_auth.signature_valid(
        b"z" * 48, "POST", "/internal/x?a=1", b"{}", naglowek, now=1_100
    )
    assert not service_auth.signature_valid(KLUCZ, "POST", "/internal/x?a=1", b"{}", naglowek, now=1_301)
    assert not service_auth.signature_valid(KLUCZ, "POST", "/internal/x?a=1", b"{}", "abc.def", now=1_100)


def test_klucz_krotszy_niz_32_bajty_wylacza_api(tmp_path: Path) -> None:
    plik = tmp_path / "klucz"
    plik.write_bytes(b"krotki")
    assert service_auth.load_key(plik) is None
    assert service_auth.load_key(tmp_path / "brak") is None
    assert service_auth.client_from_settings("http://konta.test", plik) is None
    plik.write_bytes(KLUCZ)
    assert service_auth.client_from_settings("", plik) is None


def test_trasy_programu_kont_wymagaja_podpisu(accounts: TestClient) -> None:
    sciezka = f"/internal/accounts-program/account?email={EMAIL}"
    assert accounts.get(sciezka).status_code == 401
    assert _signed(accounts, "GET", sciezka, klucz=b"z" * 48).status_code == 401
    konto = _signed(accounts, "GET", sciezka).json()
    assert konto["email"] == EMAIL and konto["name"] == "Jan Kowalski"
    assert (
        _signed(accounts, "GET", f"/internal/accounts-program/accounts/{konto['id']}").json()["id"] == konto[
            "id"
        ]
    )
    assert _signed(accounts, "GET", "/internal/accounts-program/count").json() == {"liczba": 1}
    domena = _signed(accounts, "GET", "/internal/accounts-program/domain?domena=example.com").json()
    assert domena == {"identyfikatory": [konto["id"]]}
    zdarzenie = {"typ": "dane_ponad_plan", "tresc": {"plan": "free"}, "okres": "2026-11"}
    assert (
        "liczba"
        in _signed(
            accounts, "POST", f"/internal/accounts-program/accounts/{konto['id']}/event", zdarzenie
        ).json()
    )
    usuniecie = _signed(accounts, "DELETE", f"/internal/accounts-program/accounts/{konto['id']}?bez_home=1")
    assert usuniecie.json() == {"usuniete": True}
    assert _signed(accounts, "GET", f"/internal/accounts-program/accounts/{konto['id']}").status_code == 404


def test_bez_pliku_klucza_trasy_wewnetrzne_nie_istnieja(tmp_path: Path) -> None:
    with TestClient(
        create_accounts_app(_settings(tmp_path, "konta", klucz=False), dzienniki=False)
    ) as klient:
        assert _signed(klient, "GET", "/internal/accounts-program/count").status_code == 404


def test_katalog_kont_przez_api_programu_kont(tmp_path: Path, registries: None) -> None:
    usuniete: list[uuid.UUID] = []

    async def scenariusz() -> None:
        async with _running(create_accounts_app(_settings(tmp_path, "konta"), dzienniki=False)) as transport:
            async with httpx.AsyncClient(transport=transport, base_url="http://konta.test") as strona:
                rejestracja = await strona.post(
                    "/api/account/registration",
                    json={"email": EMAIL, "password": HASLO, "name": "Jan Kowalski", "zgoda": True},
                    headers={"X-Nexus-Request": "1"},
                )
                assert rejestracja.status_code == 201, rejestracja.text
            klient = service_auth.InternalClient("http://konta.test", KLUCZ, transport=transport)
            account_directory.connect(klient)
            account_events.przy_usunieciu_konta(lambda _session, konto_id: _zapisz(usuniete, konto_id))
            home = Database(f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}")
            await home.create_schema()
            try:
                await _katalog(home, usuniete)
            finally:
                account_directory.disconnect()
                await klient.close()
                await home.close()

    asyncio.run(scenariusz())


async def _katalog(home: Database, usuniete: list[uuid.UUID]) -> None:
    brak: Any = None
    konto = await account_directory.konto_po_adresie(brak, EMAIL)
    assert konto is not None and konto.email == EMAIL
    assert await account_directory.konto(brak, konto.id) == konto
    assert await account_directory.konto(brak, uuid.uuid4()) is None
    assert await account_directory.liczba_kont(brak) == 1
    assert await account_directory.identyfikatory_w_domenie(brak, "example.com") == {str(konto.id)}
    assert await account_directory.konta_z_dawnym_planem(brak, "nieznany", "example.com") == []
    assert await account_directory.zmien_dawny_plan(brak, "nieznany", "free") == 0
    assert await account_directory.wyslij_raz(home, "s1-proba", "konto-zablokowane", konto.id, CZAS) is True
    assert await account_directory.wyslij_raz(home, "s1-proba", "konto-zablokowane", konto.id, CZAS) is False
    async with home.session() as session:
        assert await account_directory.usun_konto(session, konto.id) is True
    assert konto.id in usuniete
    assert await account_directory.konto(brak, konto.id) is None


async def _zapisz(lista: list[uuid.UUID], konto_id: uuid.UUID) -> None:
    lista.append(konto_id)


def test_obslugi_programu_kont_wolaja_home(tmp_path: Path, registries: None) -> None:
    konto_id = uuid.uuid4()
    brak: Any = None

    async def scenariusz() -> None:
        async with _running(create_home_app(_settings(tmp_path, "home"), dzienniki=False)) as transport:
            klient = service_auth.InternalClient("http://home.test", KLUCZ, transport=transport)
            # Bez rejestracji w ``account_events``: w jednym procesie trasy Home wołają te same rejestry.
            home_link._client = klient
            try:
                assert await home_link.plan_choice("premium", "rok") == {"plan": "premium", "okres": "rok"}
                assert await home_link.plan_choice("", "") is None
                with pytest.raises(account_events.BladPlanu):
                    await home_link.plan_choice("nieistniejacy", "")
                await home_link.before_delete(brak, konto_id)
                await home_link.on_delete(brak, konto_id)
                with home_link.without_home_callback():
                    await home_link.on_delete(brak, konto_id)
                assert any(wiersz.startswith("Plan:") for wiersz in await home_link.summary(brak, konto_id))
                assert "plan" in await home_link.profile_fields(brak, konto_id)
                assert {"subskrypcja", "faktury", "kredyty"} <= set(
                    await home_link.export_sections(brak, konto_id)
                )
                await home_link.after_data_change(brak, konto_id)
                async with httpx.AsyncClient(transport=transport, base_url="http://home.test") as bez_podpisu:
                    assert (await bez_podpisu.get("/internal/home/plan-do-purchase")).status_code == 401
            finally:
                home_link._client = None
                await klient.close()

    asyncio.run(scenariusz())


def test_polaczenie_z_home_rejestruje_i_zdejmuje_obslugi(registries: None) -> None:
    klient = service_auth.InternalClient("http://home.test", KLUCZ)
    home_link.connect(klient)
    assert home_link.before_delete in account_events._przed_usunieciem
    assert account_events._uslugi["wybor_planu"] is home_link.plan_choice
    assert home_link.export_sections in account_events._dostawcy_eksportu
    home_link.disconnect()
    assert home_link.before_delete not in account_events._przed_usunieciem
    assert account_events._uslugi.get("wybor_planu") is not home_link.plan_choice
    assert home_link.export_sections not in account_events._dostawcy_eksportu
    asyncio.run(klient.close())


def test_niedostepny_home_wstrzymuje_usuniecie_konta(registries: None) -> None:
    def odmowa(zadanie: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("odmowa", request=zadanie)

    klient = service_auth.InternalClient("http://home.test", KLUCZ, transport=httpx.MockTransport(odmowa))

    async def scenariusz() -> None:
        home_link.connect(klient)
        try:
            with pytest.raises(account_events.UsuniecieWstrzymane):
                await home_link.before_delete(None, uuid.uuid4())
            with pytest.raises(service_auth.ServiceError):
                await home_link.on_delete(None, uuid.uuid4())  # type: ignore[arg-type]
            assert await home_link.profile_fields(None, uuid.uuid4()) == {}  # type: ignore[arg-type]
            with pytest.raises(account_events.UslugaNiedostepna):
                await home_link.organization(None, uuid.uuid4(), EMAIL, "Jan")
            with pytest.raises(account_events.BladPlanu):
                await home_link.plan_choice("premium", "rok")
        finally:
            home_link.disconnect()
            await klient.close()

    asyncio.run(scenariusz())


def test_trasy_home_czytaja_konta_z_programu_kont(tmp_path: Path, registries: None) -> None:
    """Porcja 4e, część 2b: sesja z ciasteczka, token, powierzenie, zgody i hasło z programu kont.

    Baza Home ma tabele kont puste, więc każdy odczyt kont z bazy Home dałby 401 albo brak konta.
    """
    home_app = create_home_app(_settings(tmp_path, "home"), dzienniki=False)

    async def scenariusz() -> None:
        async with (
            _running(create_accounts_app(_settings(tmp_path, "konta"), dzienniki=False)) as konta_asgi,
            _running(home_app) as home_asgi,
        ):
            async with httpx.AsyncClient(transport=konta_asgi, base_url="http://konta.test") as strona:
                naglowki = {"X-Nexus-Request": "1"}
                dane = {"email": EMAIL, "password": HASLO, "name": "Jan Kowalski", "zgoda": True}
                assert (
                    await strona.post("/api/account/registration", json=dane, headers=naglowki)
                ).status_code == 201
                logowanie = await strona.post(
                    "/api/account/login", json={"email": EMAIL, "password": HASLO}, headers=naglowki
                )
                assert logowanie.status_code == 200, logowanie.text
                ciasteczko = f"nexus_home={strona.cookies['nexus_home']}"
            klient = service_auth.InternalClient("http://konta.test", KLUCZ, transport=konta_asgi)
            account_directory.connect(klient)
            try:
                await _trasy_home(home_asgi, ciasteczko)
                await _dane_konta_home(home_app.state.database)
            finally:
                account_directory.disconnect()
                await klient.close()

    asyncio.run(scenariusz())


async def _trasy_home(transport: httpx.ASGITransport, ciasteczko: str) -> None:
    async with httpx.AsyncClient(transport=transport, base_url="http://home.test") as home:
        kredyty = "/api/account/payments/credits"
        assert (await home.get(kredyty)).status_code == 401
        assert (await home.get(kredyty, headers={"Cookie": "nexus_home=obcy"})).status_code == 401
        assert (await home.get(kredyty, headers={"Cookie": ciasteczko})).status_code == 200
        bez_tokenu = await home.get("/api/access/me?aplikacja=nexus")
        assert bez_tokenu.status_code == 401
        assert bez_tokenu.headers["WWW-Authenticate"].startswith("Bearer")
        zle = {"password": "to-nie-jest-haslo-konta"}
        bez_naglowka = await home.request(
            "DELETE", "/api/account/sync", json=zle, headers={"Cookie": ciasteczko}
        )
        assert bez_naglowka.status_code == 403
        naglowki = {"Cookie": ciasteczko, "X-Nexus-Request": "1"}
        kody = [
            (await home.request("DELETE", "/api/account/sync", json=zle, headers=naglowki)) for _ in range(9)
        ]
        assert kody[0].status_code == 401 and kody[0].json()["kod"] == KOD_ZLE_HASLO
        assert kody[-1].status_code == 429


async def _dane_konta_home(database: Database) -> None:
    brak: Any = None
    konto = await account_directory.konto_po_adresie(brak, EMAIL)
    assert konto is not None and not konto.email_verified
    znalezione, _powierzenie = await account_directory.konto_z_powierzeniem(database, konto.id)
    assert znalezione == konto
    assert await account_directory.konto_z_powierzeniem(database, uuid.uuid4()) == (None, None)
    await account_directory.zapisz_zgody_zakupu(database, konto.id, 12_300)
    ocena = await dostep.ocen_dostep(database, konto.id, "nexus")
    assert ocena.dostep and ocena.email == EMAIL and ocena.name == "Jan Kowalski"
    assert (await aplikacje.rozliczenie(database, konto.id))["sub"] == str(konto.id)
    with pytest.raises(aplikacje.KontoNiedostepne):
        await aplikacje.rozliczenie(database, uuid.uuid4())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
