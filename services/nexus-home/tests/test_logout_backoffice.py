# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_logout_backoffice.py
# Responsibility:   Implements test_logout_backoffice.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wylogowanie jednokrotne: sesje powiązane z logowaniami aplikacji i wywołania zwrotne klientów."""

from __future__ import annotations

import asyncio
import base64
import hashlib
import secrets
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlsplit

import httpx
import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, update

from nexus_accounts import backchannel_logout as wylogowanie_zaplecza
from nexus_accounts.oidc import keys as klucze_oidc
from nexus_accounts.oidc.tokens import TYP_WYLOGOWANIA, ZDARZENIE_WYLOGOWANIA
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.logout_backoffice import (
    STAN_BEZ_ODBIORCY,
    STAN_CZEKA,
    STAN_ODRZUCONE,
    STAN_PORZUCONE,
    STAN_WYSLANE,
    WylogowanieZaplecza,
)
from nexus_home.models.oidc import OidcRodzina

WYSTAWCA = "https://test.danaco-nexus.pl"
DESKTOP = "nexus-one-desktop"
POWROT = f"{WYSTAWCA}/oauth/nexus-one/callback"
ODBIORCA = "https://odbiorca.example.test/v1/auth/backchannel-logout"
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
        public_url=WYSTAWCA,
        oidc_wylogowanie_zaplecza={DESKTOP: ODBIORCA},
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False), base_url=WYSTAWCA) as test_client:
        yield test_client


def zaloguj_aplikacje(client: TestClient) -> str:
    """Rejestruje konto, loguje aplikację przez OIDC i zwraca identyfikator rodziny (``sid``)."""
    rejestracja = client.post(
        "/api/konto/rejestracja",
        json={"email": ADRES, "password": HASLO, "zgoda": True},
        headers=HEADERS,
    )
    assert rejestracja.status_code == 201, rejestracja.text
    weryfikator = secrets.token_urlsafe(48)
    wyzwanie = base64.urlsafe_b64encode(hashlib.sha256(weryfikator.encode()).digest()).rstrip(b"=").decode()
    odpowiedz = client.get(
        "/oauth/authorize",
        params={
            "response_type": "code",
            "client_id": DESKTOP,
            "redirect_uri": POWROT,
            "scope": "openid offline_access nexus.sync",
            "state": "stan-1",
            "nonce": "jednorazowe-1",
            "code_challenge": wyzwanie,
            "code_challenge_method": "S256",
        },
        follow_redirects=False,
    )
    kod = parse_qs(urlsplit(odpowiedz.headers["location"]).query)["code"][0]
    token = client.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "code": kod,
            "redirect_uri": POWROT,
            "client_id": DESKTOP,
            "code_verifier": weryfikator,
        },
    )
    assert token.status_code == 200, token.text
    return str(jwt.decode(token.json()["access_token"], options={"verify_signature": False})["sid"])


def uruchom(settings: Settings, praca: Any) -> Any:
    async def run() -> Any:
        database = Database(settings.database_url)
        try:
            return await praca(database)
        finally:
            await database.close()

    return asyncio.run(run())


def wpisy(settings: Settings) -> list[WylogowanieZaplecza]:
    async def praca(database: Database) -> list[WylogowanieZaplecza]:
        async with database.session() as session:
            return list(
                (
                    await session.scalars(
                        select(WylogowanieZaplecza).order_by(WylogowanieZaplecza.utworzona_at)
                    )
                ).all()
            )

    return uruchom(settings, praca)


def wyslij(
    settings: Settings, odpowiedz: httpx.Response | Exception, wszystkie: bool = True
) -> tuple[dict[str, int], list[httpx.Request]]:
    zadania: list[httpx.Request] = []

    def obsluz(zadanie: httpx.Request) -> httpx.Response:
        zadania.append(zadanie)
        if isinstance(odpowiedz, Exception):
            raise odpowiedz
        return odpowiedz

    wynik = uruchom(
        settings,
        lambda db: wylogowanie_zaplecza.wyslij_oczekujace(
            settings, db, httpx.MockTransport(obsluz), wszystkie=wszystkie
        ),
    )
    return wynik, zadania


def token_z_zadania(settings: Settings, zadanie: httpx.Request) -> dict[str, Any]:
    pole = parse_qs(zadanie.content.decode())["logout_token"][0]
    naglowek = jwt.get_unverified_header(pole)
    assert naglowek["typ"] == TYP_WYLOGOWANIA and naglowek["alg"] == "ES256"
    klucz = klucze_oidc.magazyn(settings.oidc_klucze_dir).publiczny(naglowek["kid"])
    return jwt.decode(pole, klucz, algorithms=["ES256"], audience=DESKTOP, issuer=WYSTAWCA)


def test_wylogowanie_z_panelu_konczy_rodzine_i_kolejkuje_wywolanie_z_sid(
    client: TestClient, settings: Settings
) -> None:
    sid = zaloguj_aplikacje(client)
    assert client.post("/api/konto/wylogowanie", headers=HEADERS).status_code == 200

    [wpis] = wpisy(settings)
    assert (wpis.klient, str(wpis.sesja_id), wpis.powod, wpis.stan) == (DESKTOP, sid, "sesja", STAN_CZEKA)

    wynik, [zadanie] = wyslij(settings, httpx.Response(200))
    assert wynik[STAN_WYSLANE] == 1 and zadanie.url == ODBIORCA
    assert zadanie.headers["content-type"].startswith("application/x-www-form-urlencoded")
    dane = token_z_zadania(settings, zadanie)
    assert dane["sid"] == sid and dane["jti"] == wpis.jti and "nonce" not in dane
    assert ZDARZENIE_WYLOGOWANIA in dane["events"] and dane["exp"] > dane["iat"]
    assert dane["iat"] == int(wpis.zdarzenie_at.timestamp())
    assert wpisy(settings)[0].stan == STAN_WYSLANE


def test_zmiana_hasla_z_wylogowaniem_wszedzie_daje_token_z_samym_sub(
    client: TestClient, settings: Settings
) -> None:
    zaloguj_aplikacje(client)
    odpowiedz = client.post(
        "/api/konto/haslo",
        json={"current_password": HASLO, "new_password": "nowe-haslo-portalu-2026", "wyloguj_wszedzie": True},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    [wpis] = wpisy(settings)
    assert wpis.sesja_id is None and wpis.powod == "haslo"

    _, [zadanie] = wyslij(settings, httpx.Response(204))
    dane = token_z_zadania(settings, zadanie)
    assert "sid" not in dane and dane["sub"] == str(wpis.konto_id)


def test_zakonczenie_innej_sesji_konczy_tylko_jej_logowania(client: TestClient, settings: Settings) -> None:
    zaloguj_aplikacje(client)
    inna = TestClient(client.app, base_url=WYSTAWCA)
    assert (
        inna.post(
            "/api/konto/logowanie", json={"email": ADRES, "password": HASLO}, headers=HEADERS
        ).status_code
        == 200
    )
    sesje = client.get("/api/konto/sesje").json()
    cudza = next(sesja for sesja in sesje if not sesja["biezaca"])

    assert client.delete(f"/api/konto/sesje/{cudza['id']}", headers=HEADERS).status_code == 200
    # Logowanie aplikacji pochodziło z sesji, która została, więc nic nie trafia do kolejki.
    assert wpisy(settings) == []

    assert client.delete("/api/konto/sesje/pozostale", headers=HEADERS).json()["zakonczone"] == 0


def test_zakonczenie_pozostalych_sesji_wylogowuje_aplikacje_z_nich(
    client: TestClient, settings: Settings
) -> None:
    inna = TestClient(client.app, base_url=WYSTAWCA)
    sid = zaloguj_aplikacje(inna)
    assert (
        client.post(
            "/api/konto/logowanie", json={"email": ADRES, "password": HASLO}, headers=HEADERS
        ).status_code
        == 200
    )

    odpowiedz = client.delete("/api/konto/sesje/pozostale", headers=HEADERS)
    assert odpowiedz.json()["zakonczone"] == 1
    [wpis] = wpisy(settings)
    assert str(wpis.sesja_id) == sid
    assert inna.get("/api/konto/ja").status_code == 401


def test_odrzucenie_400_konczy_wpis_bez_ponawiania(client: TestClient, settings: Settings) -> None:
    zaloguj_aplikacje(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    wynik, _ = wyslij(settings, httpx.Response(400))
    assert wynik[STAN_ODRZUCONE] == 1 and wpisy(settings)[0].stan == STAN_ODRZUCONE


def test_blad_odbiorcy_ponawia_po_przerwach_i_porzuca_po_czwartej_probie(
    client: TestClient, settings: Settings
) -> None:
    zaloguj_aplikacje(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    for numer in (1, 2, 3):
        wynik, _ = wyslij(settings, httpx.Response(503), wszystkie=True)
        assert wynik["ponowienie"] == 1
        wpis = wpisy(settings)[0]
        assert (wpis.stan, wpis.proby) == (STAN_CZEKA, numer)
        assert wpis.nastepna_at > utcnow()
    wynik, _ = wyslij(settings, httpx.ConnectError("brak połączenia"), wszystkie=True)
    assert wynik[STAN_PORZUCONE] == 1 and wpisy(settings)[0].stan == STAN_PORZUCONE


def test_ponowienie_podpisuje_ten_sam_jti_i_iat(client: TestClient, settings: Settings) -> None:
    zaloguj_aplikacje(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    _, [pierwsze] = wyslij(settings, httpx.Response(500))
    _, [drugie] = wyslij(settings, httpx.Response(200))
    a, b = token_z_zadania(settings, pierwsze), token_z_zadania(settings, drugie)
    assert (a["jti"], a["iat"]) == (b["jti"], b["iat"])


def test_wpis_przed_terminem_czeka_na_przerwe(client: TestClient, settings: Settings) -> None:
    zaloguj_aplikacje(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    wyslij(settings, httpx.Response(500))
    wynik, zadania = wyslij(settings, httpx.Response(200), wszystkie=False)
    assert zadania == [] and wynik[STAN_WYSLANE] == 0


def test_klient_bez_adresu_nie_dostaje_wywolania(client: TestClient, settings: Settings) -> None:
    zaloguj_aplikacje(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    bez_adresu = settings.model_copy(update={"oidc_wylogowanie_zaplecza": {}})
    wynik, zadania = wyslij(bez_adresu, httpx.Response(200))
    assert zadania == [] and wynik[STAN_BEZ_ODBIORCY] == 1


def test_token_starszy_niz_wazny_jest_porzucany(client: TestClient, settings: Settings) -> None:
    zaloguj_aplikacje(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)

    async def postarz(database: Database) -> None:
        async with database.session() as session:
            await session.execute(
                update(WylogowanieZaplecza).values(
                    zdarzenie_at=utcnow()
                    - wylogowanie_zaplecza.WAZNOSC_TOKENU
                    - wylogowanie_zaplecza.PRZERWY[0]
                )
            )

    uruchom(settings, postarz)
    wynik, zadania = wyslij(settings, httpx.Response(200))
    assert zadania == [] and wynik[STAN_PORZUCONE] == 1


def test_odkrywanie_ogłasza_wylogowanie_zaplecza_tylko_z_adresem(client: TestClient) -> None:
    dane = client.get("/.well-known/openid-configuration").json()
    assert dane["backchannel_logout_supported"] is True
    assert dane["backchannel_logout_session_supported"] is True


def test_ponowne_logowanie_tego_samego_urzadzenia_nie_wywoluje_wylogowania(
    client: TestClient, settings: Settings
) -> None:
    zaloguj_aplikacje(client)

    async def rodziny(database: Database) -> list[OidcRodzina]:
        async with database.session() as session:
            return list((await session.scalars(select(OidcRodzina))).all())

    assert len(uruchom(settings, rodziny)) == 1
    assert wpisy(settings) == []


def test_konfiguracja_odrzuca_adres_nieznanego_klienta_i_http() -> None:
    with pytest.raises(ValueError, match="nieznany klient"):
        Settings(oidc_wylogowanie_zaplecza={"obcy": ODBIORCA})
    with pytest.raises(ValueError, match="niedozwolony adres"):
        Settings(oidc_wylogowanie_zaplecza={DESKTOP: "http://odbiorca.example.test/wyloguj"})


def test_polecenie_kontroli_wylogowan_zglasza_brak_adresow_i_pusta_kolejke(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    from nexus_home import cli

    bez_adresow = settings.model_copy(update={"oidc_wylogowanie_zaplecza": {}})
    monkeypatch.setattr(cli, "get_settings", lambda: bez_adresow)
    opis, kod = asyncio.run(cli._wylogowania_zaplecza("kontrola"))
    assert kod == 0 and "oczekujące 0" in opis and "nie są ustawione" in opis
    opis, kod = asyncio.run(cli._wylogowania_zaplecza("ponow"))
    assert kod == 1 and "Wysyłka wyłączona" in opis

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
