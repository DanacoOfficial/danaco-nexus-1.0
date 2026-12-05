# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_sso.py
# Responsibility:   Implements test_sso.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Logowanie zewnętrzne (Google, Microsoft): przebieg OIDC z atrapą dostawcy, powiązania i odmowy."""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlsplit

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy import select

from nexus_accounts import admin as administracja_kont
from nexus_accounts import sso
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser
from nexus_home.models.sso import PowiazanieSso, PrzebiegSso

HASLO = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
ADRES = "osoba@example.com"
GOOGLE_ID = "google-aplikacja"
MICROSOFT_ID = "microsoft-aplikacja"
DZIERZAWA = "9188040d-6c67-4c5b-b112-36a304b66dad"
KLUCZ = rsa.generate_private_key(public_exponent=65537, key_size=2048)
KID = "klucz-testowy"


def jwks() -> dict[str, Any]:
    jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(KLUCZ.public_key()))
    return {"keys": [{**jwk, "kid": KID, "use": "sig", "alg": "RS256"}]}


class AtrapaDostawcy:
    """Odpowiada na wymianę kodu (zwraca podpisany ``id_token``) i na pobranie kluczy."""

    def __init__(self) -> None:
        self.claims: Callable[[str], dict[str, Any]] = lambda nonce: {}
        self.nonce = ""
        self.kod_odpowiedzi = 200
        self.zadania: list[httpx.Request] = []

    def __call__(self, zadanie: httpx.Request) -> httpx.Response:
        self.zadania.append(zadanie)
        if zadanie.url.path.endswith(("/certs", "/keys")):
            return httpx.Response(200, json=jwks())
        if self.kod_odpowiedzi != 200:
            return httpx.Response(self.kod_odpowiedzi, json={"error": "invalid_grant"})
        teraz = int(time.time())
        dane = {"iat": teraz, "exp": teraz + 300, "nonce": self.nonce, **self.claims(self.nonce)}
        token = jwt.encode(dane, KLUCZ, algorithm="RS256", headers={"kid": KID})
        return httpx.Response(200, json={"id_token": token, "access_token": "x"})


@pytest.fixture
def atrapa() -> AtrapaDostawcy:
    return AtrapaDostawcy()


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    sekrety = tmp_path / "sekrety"
    sekrety.mkdir()
    (sekrety / "google").write_text("sekret-google\n", encoding="utf-8")
    (sekrety / "microsoft").write_text("sekret-microsoft\n", encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="https://test.danaco-nexus.pl",
        sso_google_client_id=GOOGLE_ID,
        sso_google_sekret_plik=sekrety / "google",
        sso_microsoft_client_id=MICROSOFT_ID,
        sso_microsoft_sekret_plik=sekrety / "microsoft",
    )


@pytest.fixture
def client(settings: Settings, atrapa: AtrapaDostawcy) -> Iterator[TestClient]:
    with TestClient(
        create_app(settings, dzienniki=False), base_url="https://test.danaco-nexus.pl"
    ) as test_client:
        test_client.app.state.sso_transport = httpx.MockTransport(atrapa)
        yield test_client


def uruchom(settings: Settings, praca: Any) -> Any:
    async def run() -> Any:
        database = Database(settings.database_url)
        try:
            return await praca(database)
        finally:
            await database.close()

    return asyncio.run(run())


def wszystkie(settings: Settings, model: Any) -> list[Any]:
    async def praca(database: Database) -> list[Any]:
        async with database.session() as session:
            return list((await session.scalars(select(model))).all())

    return uruchom(settings, praca)


def zacznij(client: TestClient, dostawca: str = "google", **parametry: str) -> tuple[dict[str, str], str]:
    odpowiedz = client.get(f"/api/account/sso/{dostawca}/start", params=parametry, follow_redirects=False)
    assert odpowiedz.status_code == 302, odpowiedz.text
    adres = urlsplit(odpowiedz.headers["location"])
    return {
        nazwa: wartosci[0] for nazwa, wartosci in parse_qs(adres.query).items()
    }, adres.netloc + adres.path


def wroc(
    client: TestClient, atrapa: AtrapaDostawcy, zapytanie: dict[str, str], **claims: Any
) -> httpx.Response:
    dostawca = claims.pop("_dostawca", "google")
    atrapa.nonce = zapytanie["nonce"]
    atrapa.claims = lambda nonce: claims
    return client.get(
        f"/api/account/sso/{dostawca}/return",
        params={"code": "kod-dostawcy", "state": zapytanie["state"]},
        follow_redirects=False,
    )


def claims_google(**zmiany: Any) -> dict[str, Any]:
    return {
        "iss": "https://accounts.google.com",
        "aud": GOOGLE_ID,
        "sub": "google-sub-1",
        "email": ADRES,
        "email_verified": True,
        "name": "Osoba Testowa",
        **zmiany,
    }


def claims_microsoft(**zmiany: Any) -> dict[str, Any]:
    return {
        "iss": f"https://login.microsoftonline.com/{DZIERZAWA}/v2.0",
        "tid": DZIERZAWA,
        "aud": MICROSOFT_ID,
        "sub": "ms-sub-1",
        "email": ADRES,
        "_dostawca": "microsoft",
        **zmiany,
    }


def blad(odpowiedz: httpx.Response) -> str:
    assert odpowiedz.status_code == 302
    return parse_qs(urlsplit(odpowiedz.headers["location"]).query).get("sso_blad", [""])[0]


# --- konfiguracja -------------------------------------------------------------------------------------------


def test_bez_konfiguracji_nie_ma_dostawcow(tmp_path: Path) -> None:
    ustawienia = Settings(
        data_dir=tmp_path / "d",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'k.db').as_posix()}",
        public_url="https://test.danaco-nexus.pl",
    )
    with TestClient(create_app(ustawienia, dzienniki=False)) as bez_sso:
        assert bez_sso.get("/api/account/sso").json() == {"dostawcy": []}
        assert bez_sso.get("/api/account/sso/google/start", follow_redirects=False).status_code == 404


def test_dostawca_bez_pliku_sekretu_jest_wylaczony(settings: Settings, tmp_path: Path) -> None:
    bez_sekretu = settings.model_copy(update={"sso_google_sekret_plik": tmp_path / "nie-ma"})
    assert [dostawca.kod for dostawca in sso.dostawcy(bez_sekretu)] == ["microsoft"]


def test_wykaz_podaje_wlaczonych_dostawcow(client: TestClient) -> None:
    kody = [dostawca["kod"] for dostawca in client.get("/api/account/sso").json()["dostawcy"]]
    assert kody == ["google", "microsoft"]


def test_dzierzawa_microsoft_jest_walidowana() -> None:
    with pytest.raises(ValueError, match="LEASE"):
        Settings(sso_microsoft_dzierzawa="../zla")


# --- przebieg ----------------------------------------------------------------------------------------------


def test_start_wysyla_do_dostawcy_z_pkce_stanem_i_nonce(client: TestClient) -> None:
    zapytanie, adres = zacznij(client, cel="rejestracja", zgoda="true")
    assert adres == "accounts.google.com/o/oauth2/v2/auth"
    assert zapytanie["client_id"] == GOOGLE_ID and zapytanie["code_challenge_method"] == "S256"
    assert zapytanie["redirect_uri"] == "https://test.danaco-nexus.pl/api/account/sso/google/return"
    assert zapytanie["nonce"] and zapytanie["state"] and zapytanie["response_type"] == "code"
    assert "client_secret" not in zapytanie
    assert sso.CIASTECZKO_PRZEGLADARKI in client.cookies


def test_rejestracja_przez_google_zaklada_potwierdzone_konto_z_zgoda_i_loguje(
    client: TestClient, atrapa: AtrapaDostawcy, settings: Settings
) -> None:
    zapytanie, _ = zacznij(client, cel="rejestracja", zgoda="true", next="/account")
    odpowiedz = wroc(client, atrapa, zapytanie, **claims_google())
    assert odpowiedz.status_code == 302 and odpowiedz.headers["location"] == "/account"
    assert client.get("/api/account/me").json()["email"] == ADRES
    [konto] = wszystkie(settings, PortalUser)
    assert konto.email_confirmed_at is not None and konto.name == "Osoba Testowa"
    [polaczenie] = wszystkie(settings, PowiazanieSso)
    assert (polaczenie.dostawca, polaczenie.podmiot, polaczenie.user_id) == (
        "google",
        "google-sub-1",
        konto.id,
    )
    assert wszystkie(settings, PrzebiegSso) == []
    zadanie_tokenu = next(zadanie for zadanie in atrapa.zadania if zadanie.url.path.endswith("/token"))
    dane = parse_qs(zadanie_tokenu.content.decode())
    assert dane["code_verifier"][0] and dane["client_secret"] == ["sekret-google"]
    dziennik = client.get("/api/account/log").json()
    assert {"sso_logowanie", "konto_zalozone"} <= {wpis["zdarzenie"] for wpis in dziennik}
    zgody_konta = client.get("/api/account/export").json()["zgody"]
    assert sorted(zgoda["rodzaj"] for zgoda in zgody_konta) == ["powierzenie", "rejestracja"]


def test_kolejne_logowanie_przez_powiazanie_nie_wymaga_zgody(
    client: TestClient, atrapa: AtrapaDostawcy
) -> None:
    zapytanie, _ = zacznij(client, cel="rejestracja", zgoda="true")
    wroc(client, atrapa, zapytanie, **claims_google())
    client.post("/api/account/logout", headers=HEADERS)
    assert client.get("/api/account/me").status_code == 401

    zapytanie, _ = zacznij(client)
    odpowiedz = wroc(client, atrapa, zapytanie, **claims_google(email="zmieniony@example.com"))
    assert odpowiedz.headers["location"] == "/account"
    assert client.get("/api/account/me").json()["email"] == ADRES


def test_logowanie_bez_konta_i_bez_zgody_nie_zaklada_konta(
    client: TestClient, atrapa: AtrapaDostawcy, settings: Settings
) -> None:
    zapytanie, _ = zacznij(client)
    odpowiedz = wroc(client, atrapa, zapytanie, **claims_google())
    assert blad(odpowiedz) == "brak_konta"
    assert wszystkie(settings, PortalUser) == [] and client.get("/api/account/me").status_code == 401


def test_istniejace_konto_o_tym_adresie_nie_laczy_sie_z_tozsamoscia_automatycznie(
    client: TestClient, atrapa: AtrapaDostawcy, settings: Settings
) -> None:
    client.post(
        "/api/account/registration", json={"email": ADRES, "password": HASLO, "zgoda": True}, headers=HEADERS
    )
    client.post("/api/account/logout", headers=HEADERS)
    zapytanie, _ = zacznij(client, cel="rejestracja", zgoda="true")
    odpowiedz = wroc(client, atrapa, zapytanie, **claims_google())
    assert blad(odpowiedz) == "konto_istnieje"
    assert wszystkie(settings, PowiazanieSso) == [] and client.get("/api/account/me").status_code == 401


def test_microsoft_z_niepotwierdzonym_adresem_nie_zaklada_konta(
    client: TestClient, atrapa: AtrapaDostawcy, settings: Settings
) -> None:
    zapytanie, adres = zacznij(client, "microsoft", cel="rejestracja", zgoda="true")
    assert adres == "login.microsoftonline.com/common/oauth2/v2.0/authorize"
    odpowiedz = wroc(client, atrapa, zapytanie, **claims_microsoft())
    assert blad(odpowiedz) == "adres" and wszystkie(settings, PortalUser) == []


def test_polaczenie_z_panelu_odlaczenie_i_logowanie_po_polaczeniu(
    client: TestClient, atrapa: AtrapaDostawcy, settings: Settings
) -> None:
    client.post(
        "/api/account/registration", json={"email": ADRES, "password": HASLO, "zgoda": True}, headers=HEADERS
    )
    zapytanie, _ = zacznij(client, "microsoft", cel="polaczenie")
    odpowiedz = wroc(client, atrapa, zapytanie, **claims_microsoft())
    assert odpowiedz.headers["location"] == "/account#bezpieczenstwo"
    [polaczenie] = client.get("/api/account/sso/connections").json()
    assert polaczenie["dostawca"] == "microsoft" and polaczenie["nazwa"] == "Microsoft"

    client.post("/api/account/logout", headers=HEADERS)
    zapytanie, _ = zacznij(client, "microsoft")
    wroc(client, atrapa, zapytanie, **claims_microsoft())
    assert client.get("/api/account/me").json()["email"] == ADRES

    assert (
        client.delete(f"/api/account/sso/connections/{polaczenie['id']}", headers=HEADERS).status_code == 200
    )
    assert client.get("/api/account/sso/connections").json() == []
    assert client.delete(f"/api/account/sso/connections/{uuid.uuid4()}", headers=HEADERS).status_code == 404


def test_polaczenie_wymaga_zalogowanego_konta(client: TestClient) -> None:
    odpowiedz = client.get(
        "/api/account/sso/google/start", params={"cel": "polaczenie"}, follow_redirects=False
    )
    assert blad(odpowiedz) == "sesja"


def test_tozsamosc_polaczona_z_innym_kontem_nie_przechodzi_na_drugie(
    client: TestClient, atrapa: AtrapaDostawcy
) -> None:
    zapytanie, _ = zacznij(client, cel="rejestracja", zgoda="true")
    wroc(client, atrapa, zapytanie, **claims_google())
    inna = TestClient(client.app, base_url="https://test.danaco-nexus.pl")
    inna.post(
        "/api/account/registration",
        json={"email": "druga@example.com", "password": HASLO, "zgoda": True},
        headers=HEADERS,
    )
    zapytanie, _ = zacznij(inna, cel="polaczenie")
    odpowiedz = wroc(inna, atrapa, zapytanie, **claims_google())
    assert blad(odpowiedz) == "zajete"


# --- odmowy -------------------------------------------------------------------------------------------------


def test_powrot_z_innej_przegladarki_jest_odrzucany(client: TestClient, atrapa: AtrapaDostawcy) -> None:
    zapytanie, _ = zacznij(client, cel="rejestracja", zgoda="true")
    obca = TestClient(client.app, base_url="https://test.danaco-nexus.pl")
    assert blad(wroc(obca, atrapa, zapytanie, **claims_google())) == "wygasle"


def test_stan_jest_jednorazowy(client: TestClient, atrapa: AtrapaDostawcy) -> None:
    zapytanie, _ = zacznij(client, cel="rejestracja", zgoda="true")
    assert wroc(client, atrapa, zapytanie, **claims_google()).status_code == 302
    client.post("/api/account/logout", headers=HEADERS)
    assert blad(wroc(client, atrapa, zapytanie, **claims_google())) == "wygasle"


def test_nieznany_stan_i_odmowa_dostawcy(client: TestClient) -> None:
    zacznij(client)
    nieznany = client.get(
        "/api/account/sso/google/return", params={"code": "x", "state": "obcy"}, follow_redirects=False
    )
    assert blad(nieznany) == "wygasle"
    zapytanie, _ = zacznij(client)
    odmowa = client.get(
        "/api/account/sso/google/return",
        params={"error": "access_denied", "state": zapytanie["state"]},
        follow_redirects=False,
    )
    assert blad(odmowa) == "odmowa"


@pytest.mark.parametrize(
    "zmiana",
    [
        {"iss": "https://zly.example.test"},
        {"aud": "cudza-aplikacja"},
        {"nonce": "inny-nonce"},
        {"exp": 1},
    ],
)
def test_nieprawidlowy_id_token_jest_odrzucany(
    zmiana: dict[str, Any], client: TestClient, atrapa: AtrapaDostawcy, settings: Settings
) -> None:
    zapytanie, _ = zacznij(client, cel="rejestracja", zgoda="true")
    odpowiedz = wroc(client, atrapa, zapytanie, **claims_google(**zmiana))
    assert blad(odpowiedz) == "dostawca" and wszystkie(settings, PortalUser) == []


def test_microsoft_z_wystawca_innej_dzierzawy_niz_tid_jest_odrzucany(
    client: TestClient, atrapa: AtrapaDostawcy
) -> None:
    zapytanie, _ = zacznij(client, "microsoft")
    odpowiedz = wroc(
        client,
        atrapa,
        zapytanie,
        **claims_microsoft(iss="https://login.microsoftonline.com/00000000-0000-0000-0000-000000000000/v2.0"),
    )
    assert blad(odpowiedz) == "dostawca"


def test_odrzucenie_wymiany_kodu_przez_dostawce(client: TestClient, atrapa: AtrapaDostawcy) -> None:
    zapytanie, _ = zacznij(client, cel="rejestracja", zgoda="true")
    atrapa.kod_odpowiedzi = 400
    assert blad(wroc(client, atrapa, zapytanie, **claims_google())) == "dostawca"


def test_zablokowane_konto_nie_loguje_sie_przez_dostawce(
    client: TestClient, atrapa: AtrapaDostawcy, settings: Settings
) -> None:
    zapytanie, _ = zacznij(client, cel="rejestracja", zgoda="true")
    wroc(client, atrapa, zapytanie, **claims_google())
    uruchom(settings, lambda db: administracja_kont.blokuj(db, ADRES, ""))
    zapytanie, _ = zacznij(client)
    assert blad(wroc(client, atrapa, zapytanie, **claims_google())) == "zablokowane"
    assert client.get("/api/account/me").status_code in (401, 403)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
