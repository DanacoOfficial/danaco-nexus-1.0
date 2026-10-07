"""Dostawca OIDC Nexus Home: authorize z PKCE, token z rotacją, userinfo, revoke, end-session.

Testy przeniesione z Nexusa razem z dostawcą; logowanie to sesja konta Nexus Home.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import secrets
import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

import jwt
import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy import select

from nexus_home.api.app import create_app
from nexus_home.api.auth import hasher
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.grupy import CzlonekGrupy, Grupa
from nexus_home.models.konta import PortalUser
from nexus_home.oidc import klucze as klucze_oidc
from nexus_home.oidc import serwis, tokeny
from nexus_home.oidc.klienci import AUD_API, AUD_SYNC
from nexus_home.oidc.tokeny import TokenDostepu, wymagaj_tokenu
from nexus_home.platnosci.model import Subskrypcja

WYSTAWCA = "https://test.danaco-nexus.pl"
DESKTOP = "nexus-one-desktop"
POWROT = f"{WYSTAWCA}/oauth/nexus-one/callback"
KLIENT = "klient@example.com"
HASLO_KLIENTA = "Haslo-klienta-2026!"
HEADERS = {"X-Nexus-Request": "1"}
ZAKRES = "openid email profile offline_access nexus.sync nexus.assistant nexus.cloud nexus.browser_policy"


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus-home.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=WYSTAWCA,
    )


def _zapisz(settings: Settings, *wiersze: object) -> None:
    async def zapisz() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        async with database.session() as session:
            session.add_all(list(wiersze))
        await database.close()

    asyncio.run(zapisz())


def _konto(settings: Settings, plan: str | None = None, status: str = "aktywna", **pola: object) -> str:
    """Konto portalu (i subskrypcja, gdy podano plan); zwraca adres e-mail."""
    email = f"klient-{secrets.token_hex(4)}@example.com"
    uzytkownik = PortalUser(email=email, password_hash=hasher.hash(HASLO_KLIENTA), name="Klient", **pola)
    _zapisz(settings, uzytkownik)
    if plan is not None:
        _zapisz(settings, Subskrypcja(uzytkownik=str(uzytkownik.id), plan_kod=plan, status=status))
    return email


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    _zapisz(settings, PortalUser(email=KLIENT, password_hash=hasher.hash(HASLO_KLIENTA), name="Klient"))
    app = create_app(settings, dzienniki=False)

    async def zasob_api(token: TokenDostepu = Depends(wymagaj_tokenu("nexus.assistant"))) -> dict[str, str]:
        return {"konto": str(token.owner_id)}

    async def zasob_sync(token: TokenDostepu = Depends(wymagaj_tokenu("nexus.sync", AUD_SYNC))) -> dict:
        return {"konto": str(token.owner_id)}

    app.add_api_route("/api/test-zasob", zasob_api)
    app.add_api_route("/api/test-sync", zasob_sync)
    with TestClient(app, base_url=WYSTAWCA) as test_client:
        yield test_client


def _zaloguj(client: TestClient, login: str, haslo: str = HASLO_KLIENTA) -> None:
    odpowiedz = client.post("/api/konto/logowanie", json={"email": login, "password": haslo}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text


def _pkce() -> tuple[str, str]:
    weryfikator = secrets.token_urlsafe(48)
    wyzwanie = base64.urlsafe_b64encode(hashlib.sha256(weryfikator.encode()).digest()).rstrip(b"=").decode()
    return weryfikator, wyzwanie


def _authorize(client: TestClient, **zmiany: str) -> tuple[int, str, dict[str, str]]:
    weryfikator, wyzwanie = _pkce()
    parametry = {
        "response_type": "code",
        "client_id": DESKTOP,
        "redirect_uri": POWROT,
        "scope": ZAKRES,
        "state": "stan-1",
        "nonce": "jednorazowe-1",
        "code_challenge": wyzwanie,
        "code_challenge_method": "S256",
        "device_name": "Laptop Ani",
        **zmiany,
    }
    parametry = {nazwa: wartosc for nazwa, wartosc in parametry.items() if wartosc != ""}
    odpowiedz = client.get("/oauth/authorize", params=parametry, follow_redirects=False)
    adres = odpowiedz.headers.get("location", "")
    zapytanie = {nazwa: wartosci[0] for nazwa, wartosci in parse_qs(urlsplit(adres).query).items()}
    zapytanie["_weryfikator"] = weryfikator
    return odpowiedz.status_code, adres, zapytanie


def _wymien(client: TestClient, kod: str, weryfikator: str, **zmiany: str):
    dane = {
        "grant_type": "authorization_code",
        "code": kod,
        "redirect_uri": POWROT,
        "client_id": DESKTOP,
        "code_verifier": weryfikator,
        **zmiany,
    }
    return client.post("/oauth/token", data=dane)


def _odswiez(client: TestClient, refresh: str, **zmiany: str):
    dane = {"grant_type": "refresh_token", "refresh_token": refresh, "client_id": DESKTOP, **zmiany}
    return client.post("/oauth/token", data=dane)


def _tokeny(client: TestClient, **zmiany: str) -> dict:
    kod_http, _, zapytanie = _authorize(client, **zmiany)
    assert kod_http == 302 and "code" in zapytanie, zapytanie
    odpowiedz = _wymien(client, zapytanie["code"], zapytanie["_weryfikator"])
    assert odpowiedz.status_code == 200, odpowiedz.text
    return odpowiedz.json()


def _odczytaj(client: TestClient, token: str, odbiorca: str) -> dict:
    """Weryfikacja jak w serwerze Sync: tylko JWKS z ``/.well-known/jwks.json``."""
    kid = jwt.get_unverified_header(token)["kid"]
    jwk = next(k for k in client.get("/.well-known/jwks.json").json()["keys"] if k["kid"] == kid)
    return jwt.decode(token, jwt.PyJWK(jwk).key, algorithms=["ES256"], audience=odbiorca, issuer=WYSTAWCA)


def test_odkrywanie_i_jwks(client: TestClient) -> None:
    konfiguracja = client.get("/.well-known/openid-configuration").json()
    assert konfiguracja["issuer"] == WYSTAWCA
    assert konfiguracja["authorization_endpoint"] == f"{WYSTAWCA}/oauth/authorize"
    assert konfiguracja["revocation_endpoint"] == f"{WYSTAWCA}/oauth/revoke"
    assert konfiguracja["end_session_endpoint"] == f"{WYSTAWCA}/oauth/end-session"
    assert konfiguracja["code_challenge_methods_supported"] == ["S256"]
    assert konfiguracja["grant_types_supported"] == ["authorization_code", "refresh_token"]
    klucze = client.get("/.well-known/jwks.json").json()["keys"]
    assert len(klucze) == 1
    assert klucze[0] | {"x": "", "y": "", "kid": ""} == {
        "kty": "EC",
        "crv": "P-256",
        "x": "",
        "y": "",
        "kid": "",
        "alg": "ES256",
        "use": "sig",
    }
    assert "d" not in klucze[0]


def test_bez_sesji_przekierowuje_na_logowanie_i_wraca(client: TestClient) -> None:
    kod_http, adres, _ = _authorize(client)
    assert kod_http == 302 and adres.startswith("/zaloguj?next=")
    powrot = unquote(adres.removeprefix("/zaloguj?next="))
    assert powrot.startswith("/oauth/authorize?") and "code_challenge=" in powrot
    kod_http, adres, zapytanie = _authorize(client, prompt="none")
    assert adres.startswith(POWROT) and zapytanie["error"] == "login_required"
    assert zapytanie["state"] == "stan-1" and zapytanie["iss"] == WYSTAWCA

    _zaloguj(client, KLIENT)
    odpowiedz = client.get(powrot, follow_redirects=False)
    assert odpowiedz.status_code == 302
    zapytanie = parse_qs(urlsplit(odpowiedz.headers["location"]).query)
    assert zapytanie["state"] == ["stan-1"] and zapytanie["code"]


def test_zly_adres_powrotu_i_nieznany_klient_bez_przekierowania(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    for zmiany in (
        {"redirect_uri": f"{WYSTAWCA}/oauth/nexus-one/callback/"},
        {"redirect_uri": "https://zly.example/oauth/nexus-one/callback"},
        {"redirect_uri": f"{WYSTAWCA}/oauth/nexus-one/android"},
        {"client_id": "obcy-klient"},
    ):
        kod_http, adres, _ = _authorize(client, **zmiany)
        assert kod_http == 400 and adres == "", zmiany


@pytest.mark.parametrize(
    ("zmiany", "blad"),
    [
        ({"code_challenge": ""}, "invalid_request"),
        ({"code_challenge_method": "plain"}, "invalid_request"),
        ({"code_challenge_method": ""}, "invalid_request"),
        ({"state": ""}, "invalid_request"),
        ({"nonce": ""}, "invalid_request"),
        ({"response_type": "token"}, "unsupported_response_type"),
        ({"scope": "email nexus.sync"}, "invalid_scope"),
        ({"scope": "openid nexus.wszystko"}, "invalid_scope"),
    ],
)
def test_authorize_odrzuca_bledy_na_adres_powrotu(client: TestClient, zmiany: dict, blad: str) -> None:
    _zaloguj(client, KLIENT)
    kod_http, adres, zapytanie = _authorize(client, **zmiany)
    assert kod_http == 302 and adres.startswith(POWROT)
    assert zapytanie["error"] == blad and "code" not in zapytanie


def test_pkce_zly_i_brakujacy_weryfikator_spalaja_kod(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    _, _, zapytanie = _authorize(client)
    brak = client.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "code": zapytanie["code"],
            "redirect_uri": POWROT,
            "client_id": DESKTOP,
        },
    )
    assert brak.status_code == 400 and brak.json()["error"] == "invalid_request"
    zly = _wymien(client, zapytanie["code"], _pkce()[0])
    assert zly.status_code == 400 and zly.json()["error"] == "invalid_grant"
    # Po złym weryfikatorze kod jest zużyty — prawidłowy już go nie wymieni.
    assert _wymien(client, zapytanie["code"], zapytanie["_weryfikator"]).json()["error"] == "invalid_grant"


def test_wymiana_wymaga_tego_samego_adresu_i_klienta(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    _, _, zapytanie = _authorize(client)
    inny_adres = _wymien(client, zapytanie["code"], zapytanie["_weryfikator"], redirect_uri=f"{POWROT}?x=1")
    assert inny_adres.json()["error"] == "invalid_grant"
    inny_klient = _wymien(client, zapytanie["code"], zapytanie["_weryfikator"], client_id="nexus-one-android")
    assert inny_klient.json()["error"] == "invalid_grant"
    nieznany = _wymien(client, zapytanie["code"], zapytanie["_weryfikator"], client_id="obcy")
    assert nieznany.status_code == 401 and nieznany.json()["error"] == "invalid_client"
    assert _wymien(client, zapytanie["code"], zapytanie["_weryfikator"]).status_code == 200


def test_tokeny_i_oswiadczenia_id_tokenu(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    odpowiedz = _authorize(client)
    wynik = _wymien(client, odpowiedz[2]["code"], odpowiedz[2]["_weryfikator"])
    assert wynik.headers["cache-control"] == "no-store"
    tokeny_wydane = wynik.json()
    assert tokeny_wydane["token_type"] == "Bearer" and tokeny_wydane["expires_in"] == 900
    assert set(tokeny_wydane["scope"].split()) == set(ZAKRES.split())
    naglowek = jwt.get_unverified_header(tokeny_wydane["access_token"])
    assert naglowek["alg"] == "ES256" and naglowek["typ"] == "at+jwt" and naglowek["kid"]
    dostep = _odczytaj(client, tokeny_wydane["access_token"], AUD_SYNC)
    assert sorted(dostep["aud"]) == sorted([AUD_API, AUD_SYNC])
    identyfikator = client.get("/api/konto/ja").json()["id"]
    assert dostep["sub"] == identyfikator and dostep["client_id"] == DESKTOP
    assert dostep["exp"] - dostep["iat"] == 900
    tozsamosc = _odczytaj(client, tokeny_wydane["id_token"], DESKTOP)
    assert tozsamosc["nonce"] == "jednorazowe-1" and tozsamosc["sub"] == identyfikator
    assert tozsamosc["name"] == "Klient" and tozsamosc["locale"] == "pl"
    assert "nexus_plan" in tozsamosc and "nexus_active" in tozsamosc


def test_zasob_zaweza_odbiorce_i_zakres(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    pierwsze = _tokeny(client)
    sync = _odswiez(client, pierwsze["refresh_token"], resource=AUD_SYNC).json()
    dostep = _odczytaj(client, sync["access_token"], AUD_SYNC)
    assert dostep["aud"] == AUD_SYNC
    assert "nexus.assistant" not in dostep["scope"].split() and "nexus.sync" in dostep["scope"].split()
    naglowek = {"Authorization": f"Bearer {sync['access_token']}"}
    assert client.get("/api/test-sync", headers=naglowek).status_code == 200
    # Token dla serwera Sync nie otwiera API Nexusa.
    assert client.get("/api/test-zasob", headers=naglowek).status_code == 401
    zly = _odswiez(client, sync["refresh_token"], resource="https://obcy.example")
    assert zly.json()["error"] == "invalid_target"
    # Odrzucony zasób nie zużywa refresh tokenu: ten sam token działa dalej.
    assert _odswiez(client, sync["refresh_token"]).status_code == 200


def test_zly_zakres_i_zasob_nie_zuzywaja_refresh_tokenu(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    refresh = _tokeny(client)["refresh_token"]
    for zmiany, blad in (
        ({"scope": "openid nexus.wszystko"}, "invalid_scope"),
        ({"scope": "openid nexus.sync", "resource": AUD_API}, "invalid_target"),
        ({"scope": "nexus.assistant", "resource": AUD_SYNC}, "invalid_target"),
        ({"resource": "https://obcy.example"}, "invalid_target"),
    ):
        odpowiedz = _odswiez(client, refresh, **zmiany)
        assert odpowiedz.status_code == 400 and odpowiedz.json()["error"] == blad, (zmiany, odpowiedz.text)
    nowy = _odswiez(client, refresh, scope="openid nexus.sync", resource=AUD_SYNC)
    assert nowy.status_code == 200, nowy.text
    assert _odczytaj(client, nowy.json()["access_token"], AUD_SYNC)["scope"] == "openid nexus.sync"
    # Zużyty dopiero udaną rotacją; ponowne użycie wylogowuje urządzenie jak dotąd.
    assert _odswiez(client, refresh).json()["error"] == "invalid_grant"
    assert _odswiez(client, nowy.json()["refresh_token"]).json()["error"] == "invalid_grant"


def test_zly_zasob_nie_zuzywa_kodu_autoryzacji(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    _, _, zapytanie = _authorize(client, scope="openid offline_access nexus.assistant")
    zly = _wymien(client, zapytanie["code"], zapytanie["_weryfikator"], resource=AUD_SYNC)
    assert zly.status_code == 400 and zly.json()["error"] == "invalid_target"
    dobry = _wymien(client, zapytanie["code"], zapytanie["_weryfikator"], resource=AUD_API)
    assert dobry.status_code == 200, dobry.text


def test_klient_publiczny_z_sekretem_odrzucony(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    _, _, zapytanie = _authorize(client)
    # Pusty client_secret (niektóre biblioteki OAuth wysyłają go zawsze) jest tolerowany.
    wydane = _wymien(client, zapytanie["code"], zapytanie["_weryfikator"], client_secret="")
    assert wydane.status_code == 200, wydane.text
    refresh = wydane.json()["refresh_token"]
    for zmiany, naglowki in (
        ({"client_secret": "sekret"}, {}),
        ({}, {"Authorization": "Basic " + base64.b64encode(f"{DESKTOP}:sekret".encode()).decode()}),
        ({}, {"Authorization": "Basic !!!"}),
    ):
        dane = {"grant_type": "refresh_token", "refresh_token": refresh, "client_id": DESKTOP, **zmiany}
        odpowiedz = client.post("/oauth/token", data=dane, headers=naglowki)
        assert odpowiedz.status_code == 401 and odpowiedz.json()["error"] == "invalid_client", naglowki
    # Odrzucony klient nie zużył tokenu; Basic z pustym sekretem też przechodzi.
    pusty = {"Authorization": "Basic " + base64.b64encode(f"{DESKTOP}:".encode()).decode()}
    dane = {"grant_type": "refresh_token", "refresh_token": refresh, "client_id": DESKTOP}
    assert client.post("/oauth/token", data=dane, headers=pusty).status_code == 200
    odwolanie = {"token": "x", "client_id": DESKTOP, "client_secret": "sekret"}
    assert client.post("/oauth/revoke", data=odwolanie).status_code == 401
    assert client.post("/oauth/revoke", data={**odwolanie, "client_secret": ""}).status_code == 200


def test_zakres_wymagany_przez_zaleznosc(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    pierwsze = _tokeny(client)
    waski = _odswiez(client, pierwsze["refresh_token"], scope="openid nexus.cloud").json()
    odpowiedz = client.get("/api/test-zasob", headers={"Authorization": f"Bearer {waski['access_token']}"})
    assert odpowiedz.status_code == 403
    assert 'error="insufficient_scope"' in odpowiedz.headers["www-authenticate"]
    szeroki = _odswiez(client, waski["refresh_token"], scope="openid nexus.assistant nexus.wszystko")
    assert szeroki.json()["error"] == "invalid_scope"
    assert client.get("/api/test-zasob").status_code == 401
    assert client.get("/api/test-zasob", headers={"Authorization": "Bearer eyJ.zly.token"}).status_code == 401


def test_ponowne_uzycie_kodu_uniewaznia_wydane_tokeny(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    _, _, zapytanie = _authorize(client)
    pierwsza = _wymien(client, zapytanie["code"], zapytanie["_weryfikator"]).json()
    druga = _wymien(client, zapytanie["code"], zapytanie["_weryfikator"])
    assert druga.status_code == 400 and druga.json()["error"] == "invalid_grant"
    assert _odswiez(client, pierwsza["refresh_token"]).json()["error"] == "invalid_grant"
    naglowek = {"Authorization": f"Bearer {pierwsza['access_token']}"}
    assert client.get("/oauth/userinfo", headers=naglowek).status_code == 401


def test_rotacja_refresh_i_ponowne_uzycie_uniewaznia_rodzine(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    pierwsze = _tokeny(client)
    drugie = _odswiez(client, pierwsze["refresh_token"])
    assert drugie.status_code == 200, drugie.text
    drugie_dane = drugie.json()
    assert drugie_dane["refresh_token"] != pierwsze["refresh_token"]
    assert "nonce" not in _odczytaj(client, drugie_dane["id_token"], DESKTOP)
    trzecie = _odswiez(client, drugie_dane["refresh_token"]).json()
    ponowne = _odswiez(client, pierwsze["refresh_token"])
    assert ponowne.status_code == 400 and ponowne.json()["error"] == "invalid_grant"
    # Cała rodzina jest unieważniona: także najnowszy token i access token w API Nexusa.
    assert _odswiez(client, trzecie["refresh_token"]).json()["error"] == "invalid_grant"
    naglowek = {"Authorization": f"Bearer {trzecie['access_token']}"}
    assert client.get("/api/test-zasob", headers=naglowek).status_code == 401
    # Inne logowanie tego konta działa dalej.
    assert _odswiez(client, _tokeny(client)["refresh_token"]).status_code == 200


def test_refresh_innego_klienta_odrzucony(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    pierwsze = _tokeny(client)
    obcy = _odswiez(client, pierwsze["refresh_token"], client_id="nexus-one-android")
    assert obcy.json()["error"] == "invalid_grant"
    assert _odswiez(client, pierwsze["refresh_token"]).status_code == 200


def test_bez_offline_access_nie_ma_refresh_tokenu(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    wynik = _tokeny(client, scope="openid email nexus.assistant")
    assert "refresh_token" not in wynik and wynik["access_token"]
    assert _odczytaj(client, wynik["access_token"], AUD_API)["aud"] == AUD_API


def test_wygasanie_kodu_refresh_i_access_tokenu(  # bramka: wydmuszka-ok — podmieniany jest zegar
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _zaloguj(client, KLIENT)
    _, _, zapytanie = _authorize(client)
    pierwsze = _tokeny(client)
    teraz = utcnow()
    monkeypatch.setattr(serwis, "utcnow", lambda: teraz + timedelta(seconds=61))
    assert _wymien(client, zapytanie["code"], zapytanie["_weryfikator"]).json()["error"] == "invalid_grant"
    monkeypatch.setattr(serwis, "utcnow", lambda: teraz + timedelta(days=30, seconds=1))
    assert _odswiez(client, pierwsze["refresh_token"]).json()["error"] == "invalid_grant"
    monkeypatch.undo()
    monkeypatch.setattr(tokeny, "utcnow", lambda: teraz - timedelta(minutes=16))
    stary = _odswiez(client, _tokeny(client)["refresh_token"]).json()["access_token"]
    monkeypatch.undo()
    assert client.get("/oauth/userinfo", headers={"Authorization": f"Bearer {stary}"}).status_code == 401


def test_refresh_przesuwa_waznosc(  # bramka: wydmuszka-ok — podmieniany jest zegar
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _zaloguj(client, KLIENT)
    token = _tokeny(client)["refresh_token"]
    teraz = utcnow()
    for dzien in (20, 40):
        monkeypatch.setattr(serwis, "utcnow", lambda dzien=dzien: teraz + timedelta(days=dzien))
        odpowiedz = _odswiez(client, token)
        assert odpowiedz.status_code == 200, dzien
        token = odpowiedz.json()["refresh_token"]


def test_urzadzenie_na_liscie_i_cofniecie(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    wydane = _tokeny(client, device_id="instalacja-1")
    [aplikacja] = client.get("/api/konto/urzadzenia").json()
    assert aplikacja["name"] == "Laptop Ani" and aplikacja["client_id"] == DESKTOP
    assert client.delete(f"/api/konto/urzadzenia/{aplikacja['id']}", headers=HEADERS).json() == {"ok": True}
    assert _odswiez(client, wydane["refresh_token"]).json()["error"] == "invalid_grant"
    naglowek = {"Authorization": f"Bearer {wydane['access_token']}"}
    assert client.get("/api/test-zasob", headers=naglowek).status_code == 401
    assert client.get("/api/konto/urzadzenia").json() == []
    # Ponowne logowanie tej samej instalacji to nowe urządzenie na liście.
    _tokeny(client, device_id="instalacja-1")
    assert len(client.get("/api/konto/urzadzenia").json()) == 1


def test_ponowne_logowanie_instalacji_zastepuje_poprzednie(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    pierwsze = _tokeny(client, device_id="instalacja-2")
    drugie = _tokeny(client, device_id="instalacja-2", device_name="Laptop Ani (nowy)")
    assert _odswiez(client, pierwsze["refresh_token"]).json()["error"] == "invalid_grant"
    assert _odswiez(client, drugie["refresh_token"]).status_code == 200
    aplikacje = client.get("/api/konto/urzadzenia").json()
    assert [wpis["name"] for wpis in aplikacje] == ["Laptop Ani (nowy)"]


def test_cudzego_urzadzenia_nie_da_sie_cofnac(client: TestClient, settings: Settings) -> None:
    _zaloguj(client, _konto(settings, "pro"))
    wydane = _tokeny(client)
    [urzadzenie] = client.get("/api/konto/urzadzenia").json()
    client.cookies.clear()
    _zaloguj(client, KLIENT)
    assert client.delete(f"/api/konto/urzadzenia/{urzadzenie['id']}", headers=HEADERS).status_code == 404
    assert _odswiez(client, wydane["refresh_token"]).status_code == 200


def test_revoke_rfc7009(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    wydane = _tokeny(client)
    for token in ("nieznany", wydane["refresh_token"]):
        odpowiedz = client.post("/oauth/revoke", data={"token": token, "client_id": DESKTOP})
        assert odpowiedz.status_code == 200
    assert _odswiez(client, wydane["refresh_token"]).json()["error"] == "invalid_grant"
    inne = _tokeny(client)
    client.post("/oauth/revoke", data={"token": inne["access_token"], "client_id": DESKTOP})
    assert _odswiez(client, inne["refresh_token"]).json()["error"] == "invalid_grant"
    assert client.post("/oauth/revoke", data={"token": "x", "client_id": "obcy"}).status_code == 401


def test_end_session_konczy_rodzine_i_sesje(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    wydane = _tokeny(client)
    odpowiedz = client.get(
        "/oauth/end-session",
        params={"id_token_hint": wydane["id_token"], "post_logout_redirect_uri": POWROT, "state": "s2"},
        follow_redirects=False,
    )
    assert odpowiedz.status_code == 302 and odpowiedz.headers["location"] == f"{POWROT}?state=s2"
    assert _odswiez(client, wydane["refresh_token"]).json()["error"] == "invalid_grant"
    assert client.get("/api/konto/ja").status_code == 401
    obcy_powrot = client.get(
        "/oauth/end-session",
        params={"post_logout_redirect_uri": "https://zly.example/"},
        follow_redirects=False,
    )
    assert obcy_powrot.status_code == 200 and "Wylogowano" in obcy_powrot.text
    zly = client.get("/oauth/end-session", params={"id_token_hint": "eyJ.zly.x"})
    assert zly.status_code == 400


def test_strony_powrotu_aplikacji(client: TestClient) -> None:
    for sciezka in ("/oauth/nexus-one/callback", "/oauth/nexus-one/android"):
        odpowiedz = client.get(sciezka, params={"code": "x", "state": "y"})
        assert odpowiedz.status_code == 200 and "Zalogowano" in odpowiedz.text
        assert "x" not in odpowiedz.text.split("<body>")[1].split("Zalogowano")[0]
    assert "nie powiodło" in client.get("/oauth/nexus-one/callback", params={"error": "access_denied"}).text


def _oswiadczenia(client: TestClient) -> dict:
    wydane = _tokeny(client)
    info = client.get("/oauth/userinfo", headers={"Authorization": f"Bearer {wydane['access_token']}"})
    assert info.status_code == 200, info.text
    tozsamosc = _odczytaj(client, wydane["id_token"], DESKTOP)
    for nazwa in (
        "sub",
        "email",
        "email_verified",
        "name",
        "locale",
        "nexus_plan",
        "nexus_active",
        "nexus_grupa",
    ):
        assert info.json().get(nazwa) == tozsamosc.get(nazwa), nazwa
    return info.json()


@pytest.mark.parametrize(
    ("plan", "status", "oczekiwany"),
    [
        ("osobisty", "aktywna", ("osobisty", True)),
        ("pro", "aktywna", ("pro", True)),
        ("zespol", "aktywna", ("zespol", True)),
        ("pro", "zalegla", ("pro", True)),
        ("osobisty", "probna", (None, False)),
        ("pro", "anulowana", (None, False)),
        (None, "brak", (None, False)),
    ],
)
def test_oswiadczenia_planu(client: TestClient, settings: Settings, plan, status, oczekiwany) -> None:
    email = _konto(settings, plan, status, email_confirmed_at=utcnow())
    _zaloguj(client, email)
    dane = _oswiadczenia(client)
    assert (dane["nexus_plan"], dane["nexus_active"]) == oczekiwany
    assert dane["email"] == email and dane["email_verified"] is True and dane["name"] == "Klient"
    assert dane["nexus_grupa"] is None
    uuid.UUID(dane["sub"])


def _grupa_z_czlonkiem(settings: Settings, status_zalozyciela: str) -> tuple[Grupa, str, str]:
    """Grupa „Biuro”: założyciel z subskrypcją planu Grupa w podanym stanie i członek bez planu."""
    zalozyciel_email, czlonek_email = _konto(settings), _konto(settings)

    async def identyfikatory() -> tuple[uuid.UUID, uuid.UUID]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                wiersze = (await session.execute(select(PortalUser.email, PortalUser.id))).all()
        finally:
            await database.close()
        adresy = dict(wiersze)
        return adresy[zalozyciel_email], adresy[czlonek_email]

    zalozyciel, czlonek = asyncio.run(identyfikatory())
    grupa = Grupa(nazwa="Biuro", zalozyciel_id=zalozyciel)
    _zapisz(
        settings,
        grupa,
        Subskrypcja(uzytkownik=str(zalozyciel), plan_kod="zespol", status=status_zalozyciela),
    )
    _zapisz(
        settings,
        CzlonekGrupy(grupa_id=grupa.id, uzytkownik_id=zalozyciel, rola="zalozyciel"),
        CzlonekGrupy(grupa_id=grupa.id, uzytkownik_id=czlonek, rola="czlonek"),
    )
    return grupa, zalozyciel_email, czlonek_email


def test_czlonek_oplaconej_grupy_ma_plan_zespol(client: TestClient, settings: Settings) -> None:
    """Plan wybiera się dla całego konta, a członek opłaconej grupy pracuje na planie Grupa założyciela."""
    grupa, zalozyciel_email, czlonek_email = _grupa_z_czlonkiem(settings, "aktywna")
    _zaloguj(client, czlonek_email)
    dane = _oswiadczenia(client)
    assert (dane["nexus_plan"], dane["nexus_active"]) == ("zespol", True)
    assert dane["nexus_grupa"] == {"id": str(grupa.id), "rola": "czlonek"}
    _zaloguj(client, zalozyciel_email)
    dane = _oswiadczenia(client)
    assert (dane["nexus_plan"], dane["nexus_active"]) == ("zespol", True)
    assert dane["nexus_grupa"] == {"id": str(grupa.id), "rola": "zalozyciel"}


def test_czlonek_nieoplaconej_grupy_bez_uslugi(client: TestClient, settings: Settings) -> None:
    """Grupa bez opłaconego planu nie daje członkowi usługi, ale przynależność zostaje w oświadczeniach."""
    grupa, _, czlonek_email = _grupa_z_czlonkiem(settings, "anulowana")
    _zaloguj(client, czlonek_email)
    dane = _oswiadczenia(client)
    assert (dane["nexus_plan"], dane["nexus_active"]) == (None, False)
    assert dane["nexus_grupa"] == {"id": str(grupa.id), "rola": "czlonek"}


def test_konto_probne_goscia_bez_uslugi(client: TestClient, settings: Settings) -> None:
    gosc = PortalUser(
        email="gosc@goscie.danaco-nexus.local", password_hash=hasher.hash(HASLO_KLIENTA), plan="probny"
    )
    _zapisz(settings, gosc, Subskrypcja(uzytkownik=str(gosc.id), plan_kod="pro", status="aktywna"))
    _zaloguj(client, "gosc@goscie.danaco-nexus.local")
    dane = _oswiadczenia(client)
    assert dane["nexus_plan"] is None and dane["nexus_active"] is False
    assert dane["email_verified"] is False


def test_zmiana_hasla_i_blokada_konta_wylogowuja_aplikacje(client: TestClient, settings: Settings) -> None:
    email = _konto(settings, "pro")
    _zaloguj(client, email)
    wydane = _tokeny(client)
    zmiana = client.post(
        "/api/konto/haslo",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "Nowe-haslo-klienta-2026!",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )
    assert zmiana.status_code == 200, zmiana.text
    assert _odswiez(client, wydane["refresh_token"]).json()["error"] == "invalid_grant"


def test_obroty_kluczy_stary_klucz_w_jwks_do_retencji(client: TestClient, settings: Settings) -> None:
    _zaloguj(client, KLIENT)
    stare = _tokeny(client)
    magazyn = klucze_oidc.magazyn(settings.oidc_klucze_dir)
    stary_kid = magazyn.aktywny().kid
    nowy_kid = magazyn.rotuj()
    assert nowy_kid > stary_kid
    assert {k["kid"] for k in client.get("/.well-known/jwks.json").json()["keys"]} == {stary_kid, nowy_kid}
    nowe = _odswiez(client, stare["refresh_token"]).json()
    assert jwt.get_unverified_header(nowe["access_token"])["kid"] == nowy_kid
    naglowek = {"Authorization": f"Bearer {stare['access_token']}"}
    assert client.get("/oauth/userinfo", headers=naglowek).status_code == 200
    po_retencji = utcnow() + klucze_oidc.RETENCJA + timedelta(minutes=1)
    assert [k.kid for k in magazyn.opublikowane(po_retencji)] == [nowy_kid]
    assert magazyn.sprzataj(po_retencji) == [stary_kid]
    assert client.get("/oauth/userinfo", headers=naglowek).status_code == 401
    assert (settings.oidc_klucze_dir / f"{nowy_kid}.pem").stat().st_mode & 0o777 == 0o600
    assert settings.oidc_klucze_dir.stat().st_mode & 0o777 == 0o700


def test_bez_wystawcy_dostawca_niedostepny(tmp_path: Path, settings: Settings) -> None:
    ustawienia = settings.model_copy(update={"public_url": "", "oidc_wystawca": ""})
    with TestClient(create_app(ustawienia, dzienniki=False)) as test_client:
        assert test_client.get("/.well-known/openid-configuration").status_code == 503
        assert test_client.get("/oauth/authorize").status_code == 503


def test_katalog_kluczy_tylko_do_odczytu_daje_503(tmp_path: Path, settings: Settings) -> None:
    katalog = tmp_path / "konfiguracja-ro"
    katalog.mkdir(mode=0o500)
    ustawienia = settings.model_copy(update={"oidc_klucze_dir": katalog / "oidc-klucze"})
    try:
        with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as test_client:
            assert test_client.get("/.well-known/jwks.json").status_code == 503
    finally:
        katalog.chmod(0o700)


def test_brak_klucza_przy_wymianie_kodu_daje_503(
    tmp_path: Path, settings: Settings, caplog: pytest.LogCaptureFixture
) -> None:
    katalog = tmp_path / "konfiguracja-ro"
    katalog.mkdir(mode=0o500)
    ustawienia = settings.model_copy(update={"oidc_klucze_dir": katalog / "oidc-klucze"})
    _zapisz(ustawienia, PortalUser(email=KLIENT, password_hash=hasher.hash(HASLO_KLIENTA)))
    try:
        with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as test_client:
            _zaloguj(test_client, KLIENT)
            _, _, zapytanie = _authorize(test_client)
            odpowiedz = _wymien(test_client, zapytanie["code"], zapytanie["_weryfikator"])
        assert odpowiedz.status_code == 503 and odpowiedz.json()["error"] == "temporarily_unavailable"
        assert "nexus-home-cli oidc-klucze pokaz" in caplog.text
    finally:
        katalog.chmod(0o700)


def test_oswiadczenia_konta_bez_potwierdzonego_adresu(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    dane = _oswiadczenia(client)
    assert dane["email"] == KLIENT and dane["email_verified"] is False
    assert (dane["nexus_plan"], dane["nexus_active"]) == (None, False)


async def test_plan_konta_nieistniejacego_i_nieaktywnego(settings: Settings) -> None:
    from nexus_home.oidc.roszczenia import BRAK_USLUGI, plan_i_aktywnosc

    database = Database(settings.database_url)
    await database.create_schema()
    async with database.session() as session:
        konto = PortalUser(email="zablokowany@example.com", password_hash="x", active=False)
        session.add(konto)
        await session.flush()
        session.add(Subskrypcja(uzytkownik=str(konto.id), plan_kod="pro", status="aktywna"))
    assert await plan_i_aktywnosc(database, konto.id) == BRAK_USLUGI
    assert await plan_i_aktywnosc(database, uuid.uuid4()) == BRAK_USLUGI
    async with database.session() as session:
        (await session.get(PortalUser, konto.id)).active = True
    assert (await plan_i_aktywnosc(database, konto.id)).plan == "pro"
    await database.close()


def test_wyzwanie_pkce_tylko_z_alfabetu_base64url(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    for wyzwanie in ("ą" * 43, "a" * 42 + "=", "a" * 43 + "\n"):
        kod_http, _, zapytanie = _authorize(client, code_challenge=wyzwanie)
        assert kod_http == 302 and zapytanie.get("error") == "invalid_request", wyzwanie


def _podpisz_prawdziwym(settings: Settings, **zmiany: object) -> str:
    """Token podpisany kluczem dostawcy, z dowolnie zmienionymi polami (atak podmianą treści)."""
    klucz = klucze_oidc.magazyn(settings.oidc_klucze_dir).aktywny()
    teraz = int(utcnow().timestamp())
    dane = {
        "iss": WYSTAWCA,
        "sub": str(uuid.uuid4()),
        "aud": AUD_API,
        "scope": "openid nexus.assistant",
        "sid": str(uuid.uuid4()),
        "iat": teraz,
        "exp": teraz + 600,
        **zmiany,
    }
    dane = {nazwa: wartosc for nazwa, wartosc in dane.items() if wartosc is not None}
    return jwt.encode(dane, klucz.prywatny, algorithm="ES256", headers={"kid": klucz.kid, "typ": "at+jwt"})


def test_sfalszowane_i_obce_tokeny_to_401(client: TestClient, settings: Settings) -> None:
    _zaloguj(client, KLIENT)
    wydane = _tokeny(client)
    naglowek, tresc, _ = wydane["access_token"].split(".")
    klucz = klucze_oidc.magazyn(settings.oidc_klucze_dir).aktywny()
    publiczny_pem = klucz.publiczny.public_bytes(
        klucze_oidc.serialization.Encoding.PEM, klucze_oidc.serialization.PublicFormat.SubjectPublicKeyInfo
    )
    tresc_json = jwt.decode(wydane["access_token"], options={"verify_signature": False})
    bez_podpisu = (
        base64.urlsafe_b64encode(b'{"alg":"none","typ":"at+jwt","kid":"' + klucz.kid.encode() + b'"}')
        .rstrip(b"=")
        .decode()
    )
    hmac_kluczem_publicznym = (
        jwt.api_jws.PyJWS(algorithms=["HS256"])
        ._algorithms["HS256"]
        .sign(f"{naglowek}.{tresc}".encode(), publiczny_pem)
    )
    rodzina = tresc_json["sid"]
    podrobione = {
        "podpis": f"{naglowek}.{tresc}.AAAA",
        "alg none": f"{bez_podpisu}.{tresc}.",
        "HS256 kluczem publicznym": f"{naglowek}.{tresc}."
        + base64.urlsafe_b64encode(hmac_kluczem_publicznym).rstrip(b"=").decode(),
        "id_token jako access": wydane["id_token"],
        "obcy wystawca": _podpisz_prawdziwym(settings, iss="https://obcy.example", sid=rodzina),
        "bez aud": _podpisz_prawdziwym(settings, aud=None, sid=rodzina),
        "bez sub": _podpisz_prawdziwym(settings, sub=None, sid=rodzina),
    }
    for opis, token in podrobione.items():
        for sciezka in ("/api/test-zasob", "/oauth/userinfo"):
            odpowiedz = client.get(sciezka, headers={"Authorization": f"Bearer {token}"})
            assert odpowiedz.status_code == 401, (opis, sciezka, odpowiedz.text)
            assert odpowiedz.headers["www-authenticate"].startswith('Bearer error="invalid_token"')
    assert client.get("/api/test-zasob", headers={"Authorization": "Basic abc"}).status_code == 401
    assert client.get("/api/test-zasob").status_code == 401


def test_po_revoke_access_token_traci_dostep(client: TestClient) -> None:
    _zaloguj(client, KLIENT)
    wydane = _tokeny(client)
    naglowek = {"Authorization": f"Bearer {wydane['access_token']}"}
    assert client.get("/api/test-zasob", headers=naglowek).status_code == 200
    assert (
        client.post(
            "/oauth/revoke", data={"token": wydane["refresh_token"], "client_id": DESKTOP}
        ).status_code
        == 200
    )
    assert client.get("/api/test-zasob", headers=naglowek).status_code == 401
    assert client.get("/oauth/userinfo", headers=naglowek).status_code == 401


def test_wymiana_bez_wymaganych_pol(client: TestClient) -> None:
    brak_refresh = client.post("/oauth/token", data={"grant_type": "refresh_token", "client_id": DESKTOP})
    assert brak_refresh.status_code == 400 and brak_refresh.json()["error"] == "invalid_request"
    nieznany = _odswiez(client, secrets.token_urlsafe(48))
    assert nieznany.status_code == 400 and nieznany.json()["error"] == "invalid_grant"
    assert (
        client.post("/oauth/token", data={"client_id": DESKTOP}).json()["error"] == "unsupported_grant_type"
    )
    brak_klienta = client.post("/oauth/token", data={"grant_type": "refresh_token", "refresh_token": "x"})
    assert brak_klienta.status_code == 401 and brak_klienta.json()["error"] == "invalid_client"


def test_zablokowane_konto_traci_dostep_od_razu(client: TestClient, settings: Settings) -> None:
    email = _konto(settings, "pro")
    _zaloguj(client, email)
    wydane = _tokeny(client)
    naglowek = {"Authorization": f"Bearer {wydane['access_token']}"}
    assert client.get("/api/test-zasob", headers=naglowek).status_code == 200

    async def zablokuj() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            konto = await session.scalar(select(PortalUser).where(PortalUser.email == email))
            assert konto is not None
            konto.active = False
        await database.close()

    asyncio.run(zablokuj())
    assert client.get("/api/test-zasob", headers=naglowek).status_code == 401
    assert client.get("/oauth/userinfo", headers=naglowek).status_code == 401
    assert _odswiez(client, wydane["refresh_token"]).json()["error"] == "invalid_grant"


def test_usuniete_dane_konta_to_401(client: TestClient, settings: Settings) -> None:
    email = _konto(settings, "pro")
    _zaloguj(client, email)
    wydane = _tokeny(client)
    owner = uuid.UUID(_odczytaj(client, wydane["access_token"], AUD_API)["sub"])

    async def usun() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            await serwis.usun_konto(session, owner)
        await database.close()

    asyncio.run(usun())
    naglowek = {"Authorization": f"Bearer {wydane['access_token']}"}
    assert client.get("/api/test-zasob", headers=naglowek).status_code == 401
    assert _odswiez(client, wydane["refresh_token"]).json()["error"] == "invalid_grant"


def test_limit_nieudanych_wymian_z_adresu(client: TestClient) -> None:
    from nexus_home.api.oidc import NIEUDANE_WYMIANY_NA_15_MIN

    for _ in range(NIEUDANE_WYMIANY_NA_15_MIN):
        assert _odswiez(client, secrets.token_urlsafe(48)).status_code == 400
    zablokowany = _odswiez(client, secrets.token_urlsafe(48))
    assert zablokowany.status_code == 429 and zablokowany.headers["retry-after"] == "900"
    assert zablokowany.json()["error"] == "temporarily_unavailable"


def test_dziennik_dostepu_nie_zawiera_kodu_ani_tokenow() -> None:
    import logging

    from nexus_home.logging_setup import FiltrTokenowWAdresach

    wpis = logging.LogRecord(
        "uvicorn.access",
        logging.INFO,
        __file__,
        1,
        '%s - "%s %s HTTP/%s" %d',
        (
            "127.0.0.1:1",
            "GET",
            "/oauth/nexus-one/callback?code=TAJNY-KOD&state=s1&iss=x",
            "1.1",
            200,
        ),
        None,
    )
    FiltrTokenowWAdresach().filter(wpis)
    tekst = wpis.getMessage()
    assert "TAJNY-KOD" not in tekst and "code=***&state=s1" in tekst
    koniec = logging.LogRecord(
        "uvicorn.access", logging.INFO, __file__, 1, "%s", ("/oauth/end-session?id_token_hint=eyJ.a.b",), None
    )
    FiltrTokenowWAdresach().filter(koniec)
    assert "eyJ" not in koniec.getMessage()
