# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_apps.py
# Responsibility:   Implements test_apps.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usługi Home dla serwerów aplikacji: klient OIDC witryny Nexusa, rozliczenie i kredyty."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import select, text
from test_oidc import (  # type: ignore[import-not-found]
    WYSTAWCA,
    _konto,
    _pkce,
    _zaloguj,
    settings,  # noqa: F401  (fixture)
)

from nexus_home import access as dostep
from nexus_home import apps as aplikacje
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser
from nexus_home.payments import credits as kredyty
from nexus_home.payments.credits import RuchKredytow, SaldoKredytow

KLUCZ_NEXUS = "nxa_klucz-serwera-nexus"
KLUCZ_MAIL = "nxa_klucz-serwera-poczty"
ADRES_NEXUSA = "https://nexus.test.danaco-nexus.pl"
POWROT_NEXUSA = f"{ADRES_NEXUSA}/api/auth/home/return"
WITRYNA = "nexus-web"


@pytest.fixture
def ustawienia(settings: Settings) -> Settings:  # noqa: F811
    return settings.model_copy(
        update={
            "klucze_aplikacji": {
                "nexus": dostep.skrot_klucza(KLUCZ_NEXUS),
                "nexus-mail": dostep.skrot_klucza(KLUCZ_MAIL),
            },
            "adresy_aplikacji": {"nexus": ADRES_NEXUSA},
        }
    )


@pytest.fixture
def klient(ustawienia: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as test_client:
        yield test_client


def _klucz(klucz: str = KLUCZ_NEXUS) -> dict[str, str]:
    return {"Authorization": f"Bearer {klucz}"}


def _id(ustawienia: Settings, email: str) -> uuid.UUID:
    async def odczytaj() -> uuid.UUID:
        baza = Database(ustawienia.database_url)
        async with baza.session() as session:
            wynik = await session.scalar(select(PortalUser.id).where(PortalUser.email == email))
        await baza.close()
        assert wynik is not None
        return wynik

    return asyncio.run(odczytaj())


def _w_bazie(ustawienia: Settings, operacja):  # type: ignore[no-untyped-def]
    async def wykonaj():  # type: ignore[no-untyped-def]
        baza = Database(ustawienia.database_url)
        try:
            return await operacja(baza)
        finally:
            await baza.close()

    return asyncio.run(wykonaj())


def _authorize_witryny(klient: TestClient, powrot: str = POWROT_NEXUSA) -> tuple[int, str, str]:
    weryfikator, wyzwanie = _pkce()
    odpowiedz = klient.get(
        "/oauth/authorize",
        params={
            "response_type": "code",
            "client_id": WITRYNA,
            "redirect_uri": powrot,
            "scope": "openid email profile offline_access nexus.assistant",
            "state": "stan-w",
            "nonce": "n-w",
            "code_challenge": wyzwanie,
            "code_challenge_method": "S256",
        },
        follow_redirects=False,
    )
    return odpowiedz.status_code, odpowiedz.headers.get("location", ""), weryfikator


def test_klient_witryny_wraca_na_adres_aplikacji_i_wylogowuje_na_strone(
    klient: TestClient, ustawienia: Settings
) -> None:
    _zaloguj(klient, _konto(ustawienia))
    kod_http, adres, weryfikator = _authorize_witryny(klient)
    assert kod_http == 302 and adres.startswith(f"{POWROT_NEXUSA}?code=")
    kod = adres.split("code=")[1].split("&")[0]
    tokeny = klient.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "code": kod,
            "redirect_uri": POWROT_NEXUSA,
            "client_id": WITRYNA,
            "code_verifier": weryfikator,
            "resource": "nexus-api",
        },
    )
    assert tokeny.status_code == 200, tokeny.text
    wyloguj = klient.get(
        "/oauth/end-session",
        params={"id_token_hint": tokeny.json()["id_token"], "post_logout_redirect_uri": f"{ADRES_NEXUSA}/"},
        follow_redirects=False,
    )
    assert wyloguj.status_code == 302 and wyloguj.headers["location"] == f"{ADRES_NEXUSA}/"


def test_klient_witryny_obcy_adres_powrotu_i_wylogowania(klient: TestClient, ustawienia: Settings) -> None:
    _zaloguj(klient, _konto(ustawienia))
    assert _authorize_witryny(klient, f"{WYSTAWCA}/api/auth/home/return")[0] == 400
    kod_http, adres, weryfikator = _authorize_witryny(klient)
    kod = adres.split("code=")[1].split("&")[0]
    tokeny = klient.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "code": kod,
            "redirect_uri": POWROT_NEXUSA,
            "client_id": WITRYNA,
            "code_verifier": weryfikator,
        },
    ).json()
    obcy = klient.get(
        "/oauth/end-session",
        params={"id_token_hint": tokeny["id_token"], "post_logout_redirect_uri": f"{ADRES_NEXUSA}/inne"},
        follow_redirects=False,
    )
    assert obcy.status_code == 200 and "Nexus: wylogowano" in obcy.text


def test_klient_witryny_bez_adresu_aplikacji_nie_loguje(settings: Settings) -> None:  # noqa: F811
    with TestClient(create_app(settings, dzienniki=False), base_url=WYSTAWCA) as bez_adresu:
        _zaloguj(bez_adresu, _konto(settings))
        assert _authorize_witryny(bez_adresu)[0] == 400


@pytest.mark.parametrize(
    "adresy",
    [
        {"nexus": "http://nexus.example"},
        {"nexus": "https://nexus.example/sciezka"},
        {"poczta": "https://nexus.example"},
    ],
)
def test_adresy_aplikacji_walidowane(adresy: dict[str, str]) -> None:
    with pytest.raises(ValidationError):
        Settings(adresy_aplikacji=adresy)


def test_adres_lokalny_dozwolony_do_testow() -> None:
    assert (
        Settings(adresy_aplikacji={"nexus": "http://127.0.0.1:8930"})
        .adresy_aplikacji["nexus"]
        .endswith("8930")
    )


def test_wymiana_z_kluczem_aplikacji_bez_limitu_adresu(klient: TestClient) -> None:
    zle = {"grant_type": "refresh_token", "refresh_token": "nieznany", "client_id": WITRYNA}
    for _ in range(31):
        assert klient.post("/oauth/token", data=zle, headers=_klucz()).status_code == 400
    assert klient.post("/oauth/token", data=zle).status_code == 400
    for _ in range(30):
        klient.post("/oauth/token", data=zle)
    assert klient.post("/oauth/token", data=zle).status_code == 429
    assert klient.post("/oauth/token", data=zle, headers=_klucz()).status_code == 400


def test_rozliczenie_wymaga_klucza_i_konta(klient: TestClient, ustawienia: Settings) -> None:
    konto = _id(ustawienia, _konto(ustawienia))
    assert klient.get(f"/api/access/accounts/{konto}/settlement").status_code == 401
    assert (
        klient.get(f"/api/access/accounts/{konto}/settlement", headers=_klucz("nxa_zly")).status_code == 401
    )
    assert klient.get("/api/access/accounts/nie-uuid/settlement", headers=_klucz()).status_code == 422
    nieznane = klient.get(f"/api/access/accounts/{uuid.uuid4()}/settlement", headers=_klucz())
    assert nieznane.status_code == 404 and nieznane.json()["detail"] == "Nie ma takiego konta."
    zablokowane = _id(ustawienia, _konto(ustawienia, active=False))
    odpowiedz = klient.get(f"/api/access/accounts/{zablokowane}/settlement", headers=_klucz())
    assert odpowiedz.status_code == 409 and odpowiedz.json()["detail"] == "Konto jest zablokowane."


@pytest.mark.parametrize(
    ("plan", "status", "oczekiwany"),
    [
        ("professional", "aktywna", ("professional", ["agent"], 5, 8, 2_048)),
        ("premium", "zalegla", ("premium", ["agent"], 1, 4, 1_024)),
        ("standard", "aktywna", ("standard", [], 0, 0, 100)),
        ("professional", "anulowana", ("free", [], 0, 0, 0)),
        (None, "brak", ("free", [], 0, 0, 0)),
    ],
)
def test_rozliczenie_planu(klient: TestClient, ustawienia: Settings, plan, status, oczekiwany) -> None:
    konto = _id(ustawienia, _konto(ustawienia, plan=plan, status=status))
    odpowiedz = klient.get(f"/api/access/accounts/{konto}/settlement", headers=_klucz())
    assert odpowiedz.status_code == 200 and odpowiedz.headers["cache-control"] == "no-store"
    dane = odpowiedz.json()
    wynik = (
        dane["plan"],
        dane["uslugi"],
        dane["krotnosc_agenta"],
        dane["limity"]["zadania_rownolegle"],
        dane["limity"]["przestrzen_mb"],
    )
    assert wynik == oczekiwany
    assert dane["status"] == status
    assert dane["konto_rozliczeniowe"] == str(konto) and dane["grupa"] is None
    assert dane["kredyty"] == {"saldo": 0, "przydzielone": 0, "zuzyte": 0}
    assert "probny" not in dane and "konto_probne" not in dane


def test_przed_zleceniem_bez_przydzialu_startowego(klient: TestClient, ustawienia: Settings) -> None:
    """Kredyty przychodzą wyłącznie z planu albo przedłużenia — nowe konto nie dostaje startu."""
    konto = _id(ustawienia, _konto(ustawienia))
    adres = f"/api/access/accounts/{konto}/credits/before-order"
    pierwsze = klient.post(adres, headers=_klucz())
    assert pierwsze.status_code == 200
    assert pierwsze.json() == {"wystarczy": False, "kredyty": {"saldo": 0, "przydzielone": 0, "zuzyte": 0}}
    _w_bazie(ustawienia, lambda baza: kredyty.przydziel(baza, konto, 4_000, "odnowienie", "Plan Premium"))
    obciazenie = {"klucz": "przebieg:1", "kredyty": 3_999, "opis": "Praca agenta"}
    klient.post(f"/api/access/accounts/{konto}/credits/charges", json=obciazenie, headers=_klucz())
    assert klient.post(adres, headers=_klucz()).json() == {
        "wystarczy": True,
        "kredyty": {"saldo": 1, "przydzielone": 4_000, "zuzyte": 3_999},
    }
    klient.post(
        f"/api/access/accounts/{konto}/credits/charges", json={**obciazenie, "klucz": "p2"}, headers=_klucz()
    )
    assert klient.post(adres, headers=_klucz()).json()["wystarczy"] is False
    assert (
        klient.post(f"/api/access/accounts/{uuid.uuid4()}/credits/before-order", headers=_klucz()).status_code
        == 404
    )
    assert klient.post(adres).status_code == 401
    zablokowane = _id(ustawienia, _konto(ustawienia, active=False))
    adres_zablokowanego = f"/api/access/accounts/{zablokowane}/credits/before-order"
    assert klient.post(adres_zablokowanego, headers=_klucz()).status_code == 409


def test_obciazenie_jednorazowe_po_kluczu_i_nie_ponizej_zera(
    klient: TestClient, ustawienia: Settings
) -> None:
    konto = _id(ustawienia, _konto(ustawienia))
    _w_bazie(ustawienia, lambda baza: kredyty.przydziel(baza, konto, 100, "plan", "Plan"))
    adres = f"/api/access/accounts/{konto}/credits/charges"
    run = str(uuid.uuid4())
    tresc = {
        "klucz": f"przebieg:{run}:0",
        "kredyty": 30,
        "opis": "Praca agenta",
        "przebieg": run,
        "szczegoly": {"a": 1},
    }
    pierwsze = klient.post(adres, json=tresc, headers=_klucz()).json()
    assert (pierwsze["zaksiegowane"], pierwsze["powtorzone"], pierwsze["kredyty"]["saldo"]) == (30, False, 70)
    powtorka = klient.post(adres, json=tresc, headers=_klucz()).json()
    assert (powtorka["zaksiegowane"], powtorka["powtorzone"], powtorka["kredyty"]["saldo"]) == (30, True, 70)
    ta_sama_nazwa_innej_aplikacji = klient.post(adres, json=tresc, headers=_klucz(KLUCZ_MAIL)).json()
    assert ta_sama_nazwa_innej_aplikacji["powtorzone"] is False
    reszta = klient.post(
        adres, json={**tresc, "klucz": "przebieg:2", "kredyty": 500}, headers=_klucz()
    ).json()
    assert (reszta["zaksiegowane"], reszta["kredyty"]["saldo"]) == (40, 0)

    async def ruchy(baza: Database) -> list[RuchKredytow]:
        async with baza.session() as session:
            return list((await session.scalars(select(RuchKredytow).where(RuchKredytow.zmiana < 0))).all())

    zapisane = _w_bazie(ustawienia, ruchy)
    assert sorted(ruch.klucz_aplikacji for ruch in zapisane) == sorted(
        [f"nexus-mail:przebieg:{run}:0", f"nexus:przebieg:{run}:0", "nexus:przebieg:2"]
    )
    pierwszy = next(ruch for ruch in zapisane if ruch.klucz_aplikacji == f"nexus:przebieg:{run}:0")
    assert pierwszy.run_id == uuid.UUID(run) and pierwszy.szczegoly == {
        "a": 1,
        "aplikacja": "nexus",
        "konto": str(konto),
    }


def test_obciazenie_konta_zablokowanego_i_nieznanego(klient: TestClient, ustawienia: Settings) -> None:
    zablokowane = _id(ustawienia, _konto(ustawienia, active=False))
    _w_bazie(ustawienia, lambda baza: kredyty.przydziel(baza, zablokowane, 10, "plan", "Plan"))
    tresc = {"klucz": "k1", "kredyty": 4, "opis": "Praca agenta"}
    odpowiedz = klient.post(
        f"/api/access/accounts/{zablokowane}/credits/charges", json=tresc, headers=_klucz()
    )
    assert odpowiedz.status_code == 200 and odpowiedz.json()["kredyty"]["saldo"] == 6
    nieznane = klient.post(
        f"/api/access/accounts/{uuid.uuid4()}/credits/charges", json=tresc, headers=_klucz()
    )
    assert nieznane.status_code == 404


@pytest.mark.parametrize(
    "tresc",
    [
        {"klucz": "", "kredyty": 1, "opis": "x"},
        {"klucz": "zly klucz", "kredyty": 1, "opis": "x"},
        {"klucz": "k", "kredyty": 0, "opis": "x"},
        {"klucz": "k", "kredyty": 1, "opis": ""},
    ],
)
def test_obciazenie_walidacja(klient: TestClient, ustawienia: Settings, tresc: dict) -> None:
    konto = _id(ustawienia, _konto(ustawienia))
    adres = f"/api/access/accounts/{konto}/credits/charges"
    assert klient.post(adres, json=tresc, headers=_klucz()).status_code == 422
    assert klient.post(adres, json={"klucz": "k", "kredyty": 1, "opis": "x"}).status_code == 401


def test_punktow_kont_probnych_nie_ma(klient: TestClient, ustawienia: Settings) -> None:
    """Wejście do aplikacji wyłącznie z kontem Nexus Home (umowa planów z 07.10.2026)."""
    assert klient.post("/api/access/accounts-trial", headers=_klucz()).status_code in (404, 405)
    konto = _id(ustawienia, _konto(ustawienia))
    assert klient.delete(f"/api/access/accounts-trial/{konto}", headers=_klucz()).status_code in (404, 405)


async def test_kolumna_klucza_dopisana_do_istniejacej_tabeli(tmp_path: Path) -> None:
    baza = Database(f"sqlite+aiosqlite:///{(tmp_path / 'stara.db').as_posix()}")
    async with baza.engine.begin() as polaczenie:
        await polaczenie.execute(
            text(
                "CREATE TABLE platnosci_kredyty_ruchy (id CHAR(32) PRIMARY KEY, owner_id CHAR(32),"
                " zmiana INTEGER, saldo_po BIGINT, powod VARCHAR(40), opis VARCHAR(200), run_id CHAR(32),"
                " szczegoly JSON,"
                " created_at DATETIME, klucz_stripe VARCHAR(80))"
            )
        )
    await baza.create_schema()
    konto = uuid.uuid4()
    await kredyty.przydziel(baza, konto, 5, "plan", "Plan")
    wynik = await aplikacje.kredyty.obciaz_raz(baza, konto, 2, "Praca", "nexus:k")
    assert (wynik.saldo, wynik.zaksiegowane, wynik.powtorzone) == (3, 2, False)
    assert (await kredyty.obciaz_raz(baza, konto, 2, "Praca", "nexus:k")).powtorzone is True
    await baza.close()


def test_klient_aplikacji_bez_adresu_nie_ma_adresow() -> None:
    from nexus_accounts.oidc.clients import KLIENCI, AdresyKlienta, adresy_klienta

    witryna = KLIENCI[WITRYNA]
    assert adresy_klienta(witryna, WYSTAWCA, {}, {}) == AdresyKlienta((), ())
    assert adresy_klienta(witryna, WYSTAWCA, {}, {"nexus": ADRES_NEXUSA}) == AdresyKlienta(
        (POWROT_NEXUSA,), (POWROT_NEXUSA, f"{ADRES_NEXUSA}/")
    )
    desktop = KLIENCI["nexus-one-desktop"]
    powrot = f"{WYSTAWCA}/oauth/nexus-one/callback"
    assert adresy_klienta(desktop, WYSTAWCA, {}, {}) == AdresyKlienta((powrot,), (powrot,))


async def test_obciazenie_bez_salda_i_klucz_uzyty_przy_innym_koncie(tmp_path: Path) -> None:
    baza = Database(f"sqlite+aiosqlite:///{(tmp_path / 'k.db').as_posix()}")
    await baza.create_schema()
    pierwsze, drugie = uuid.uuid4(), uuid.uuid4()
    bez_salda = await kredyty.obciaz_raz(baza, pierwsze, 5, "x" * 300, "nexus:a")
    assert (bez_salda.saldo, bez_salda.zaksiegowane, bez_salda.powtorzone) == (0, 0, False)
    async with baza.session() as session:
        ruch = await session.scalar(select(RuchKredytow).where(RuchKredytow.klucz_aplikacji == "nexus:a"))
    assert ruch is not None and len(ruch.opis) == 200 and ruch.owner_id == pierwsze
    async with baza.session() as session:
        saldo = await session.get(SaldoKredytow, pierwsze)
    assert saldo is not None and (saldo.saldo, saldo.przydzielone, saldo.zuzyte) == (0, 0, 0)
    await kredyty.przydziel(baza, drugie, 9, "plan", "Plan")
    cudzy = await kredyty.obciaz_raz(baza, drugie, 5, "Praca", "nexus:a")
    assert (cudzy.saldo, cudzy.powtorzone) == (9, True)
    obcy_bez_salda = await kredyty.obciaz_raz(baza, uuid.uuid4(), 5, "Praca", "nexus:a")
    assert (obcy_bez_salda.saldo, obcy_bez_salda.powtorzone) == (0, True)
    await baza.close()


async def test_klucz_aplikacji_unikalny_w_nowej_bazie(tmp_path: Path) -> None:
    from sqlalchemy.exc import IntegrityError

    assert RuchKredytow.__table__.c.klucz_aplikacji.type.length == 160
    baza = Database(f"sqlite+aiosqlite:///{(tmp_path / 'u.db').as_posix()}")
    await baza.create_schema()
    wpis = {"zmiana": -1, "saldo_po": 0, "powod": "przebieg", "klucz_aplikacji": "nexus:x"}
    with pytest.raises(IntegrityError):
        async with baza.session() as session:
            session.add_all(
                [RuchKredytow(owner_id=uuid.uuid4(), **wpis), RuchKredytow(owner_id=uuid.uuid4(), **wpis)]
            )
    await baza.close()


async def test_ostrzezenie_liczone_w_biezacym_okresie_a_nie_od_zalozenia_konta(tmp_path: Path) -> None:
    """Zużycie z poprzednich okresów nie wlicza się w próg: liczy się od ostatniego przydziału planu."""
    baza = Database(f"sqlite+aiosqlite:///{(tmp_path / 'okresy.db').as_posix()}")
    await baza.create_schema()
    konto = uuid.uuid4()

    await kredyty.przydziel(baza, konto, 100, "odnowienie", "Plan")
    pierwszy = await kredyty.obciaz_raz(baza, konto, 99, "Praca", "nexus:okres1")
    assert aplikacje._przekroczyl_ostrzezenie(pierwszy.przed, pierwszy.po) is True
    assert (pierwszy.po.przydzielone, pierwszy.po.zuzyte, pierwszy.po.saldo) == (100, 99, 1)

    # Drugi okres: saldo po przydziale to 101 (z resztą), a zużycie liczy się od zera.
    await kredyty.przydziel(baza, konto, 100, "odnowienie", "Plan")
    okres = await kredyty.stan_okresu(baza, konto)
    assert (okres.saldo, okres.przydzielone, okres.zuzyte) == (101, 101, 0)

    # Od założenia konta zużyto 179 z 200 (0,895), ale w tym okresie 80 ze 101 (0,79): bez ostrzeżenia.
    drugi = await kredyty.obciaz_raz(baza, konto, 80, "Praca", "nexus:okres2a")
    assert (drugi.przed.zuzyte, drugi.po.zuzyte, drugi.po.przydzielone) == (0, 80, 101)
    assert aplikacje._przekroczyl_ostrzezenie(drugi.przed, drugi.po) is False

    # 86 ze 101 (0,851) przekracza próg dopiero teraz.
    trzeci = await kredyty.obciaz_raz(baza, konto, 6, "Praca", "nexus:okres2b")
    assert aplikacje._przekroczyl_ostrzezenie(trzeci.przed, trzeci.po) is True

    # Trzeci okres zaczyna się od nowa, a doładowanie w jego trakcie powiększa podstawę.
    await kredyty.przydziel(baza, konto, 100, "plan", "Plan")
    await kredyty.przydziel(baza, konto, 50, "zakup", "Przedłużenie dostępu", "cs_okres3")
    okres = await kredyty.stan_okresu(baza, konto)
    assert (okres.przydzielone, okres.zuzyte, okres.saldo) == (165, 0, 165)
    czwarty = await kredyty.obciaz_raz(baza, konto, 10, "Praca", "nexus:okres3")
    assert aplikacje._przekroczyl_ostrzezenie(czwarty.przed, czwarty.po) is False
    assert czwarty.po.zuzyte == 10 and czwarty.przed.zuzyte == 0
    await baza.close()


async def test_okres_rozliczeniowy_z_daty_subskrypcji_tylko_dla_planu_z_uprawnieniami(tmp_path: Path) -> None:
    """Anulowana subskrypcja albo data z przeszłości nie wyznacza okresu — wtedy miesiąc kalendarzowy."""
    from datetime import UTC, datetime, timedelta

    from nexus_home.payments import notifications as powiadomienia
    from nexus_home.payments.model import Subskrypcja

    baza = Database(f"sqlite+aiosqlite:///{(tmp_path / 'okres.db').as_posix()}")
    await baza.create_schema()
    jutro = datetime.now(UTC) + timedelta(days=20)
    wczoraj = datetime.now(UTC) - timedelta(days=1)
    przypadki = [("aktywna", jutro, True), ("zalegla", jutro, True), ("anulowana", jutro, False)]
    przypadki += [("aktywna", wczoraj, False), ("brak", jutro, False)]
    for status, okres_do, z_daty in przypadki:
        konto = uuid.uuid4()
        async with baza.session() as session:
            session.add(
                Subskrypcja(uzytkownik=str(konto), plan_kod="osobisty", status=status, okres_do=okres_do)
            )
        klucz, koniec = await powiadomienia.okres_rozliczeniowy(baza, konto)
        if z_daty:
            assert koniec is not None and klucz == okres_do.date().isoformat()
        else:
            assert koniec is None and klucz == datetime.now(UTC).strftime("%Y-%m")
    await baza.close()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
