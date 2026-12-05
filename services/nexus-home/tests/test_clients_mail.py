# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_clients_mail.py
# Responsibility:   Implements test_clients_mail.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klienci Nexus Mail: adresy powrotu i wylogowania z konfiguracji etapu, zakres i odbiorca ``nexus-mail``."""

from __future__ import annotations

from collections.abc import Iterator
from urllib.parse import parse_qs, urlsplit

import jwt
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_oidc import (  # type: ignore[import-not-found]
    HASLO_KLIENTA,
    KLIENT,
    WYSTAWCA,
    _odczytaj,
    _pkce,
    _zaloguj,
    _zapisz,
    settings,  # noqa: F401  (fixture)
)

from nexus_accounts.api.auth import hasher
from nexus_accounts.oidc.clients import AUD_POCZTA, KLIENCI, AdresyKlienta, adresy_klienta
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.models.accounts import PortalUser

POCZTA = "https://poczta.test.danaco-nexus.pl"
WEB = "nexus-mail-web"
MOBILE = "nexus-mail-mobile"
POWROT_WEB = f"{POCZTA}/auth/callback"
WYLOGOWANIE_WEB = f"{POCZTA}/"
POWROT_MOBILE = "pl.danaco.nexusmail:/auth"
ZAKRES_POCZTY = "openid email profile offline_access nexus.mail"


@pytest.fixture
def klient_poczty(settings: Settings) -> Iterator[TestClient]:  # noqa: F811
    ustawienia = settings.model_copy(
        update={
            "oidc_adresy_klientow": {
                WEB: AdresyKlienta((POWROT_WEB,), (WYLOGOWANIE_WEB,)),
                MOBILE: AdresyKlienta((POWROT_MOBILE,)),
            }
        }
    )
    _zapisz(ustawienia, PortalUser(email=KLIENT, password_hash=hasher.hash(HASLO_KLIENTA), name="Klient"))
    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as klient:
        _zaloguj(klient, KLIENT)
        yield klient


def _authorize(klient: TestClient, client_id: str, redirect_uri: str) -> tuple[int, str, str]:
    weryfikator, wyzwanie = _pkce()
    odpowiedz = klient.get(
        "/oauth/authorize",
        params={
            "response_type": "code",
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "scope": ZAKRES_POCZTY,
            "state": "stan-poczty",
            "nonce": "jednorazowe-poczty",
            "code_challenge": wyzwanie,
            "code_challenge_method": "S256",
        },
        follow_redirects=False,
    )
    return odpowiedz.status_code, odpowiedz.headers.get("location", ""), weryfikator


def _tokeny(klient: TestClient, client_id: str = WEB, redirect_uri: str = POWROT_WEB) -> dict:
    kod_http, adres, weryfikator = _authorize(klient, client_id, redirect_uri)
    assert kod_http == 302 and adres.startswith(f"{redirect_uri}?"), adres
    zapytanie = parse_qs(urlsplit(adres).query)
    assert zapytanie["state"] == ["stan-poczty"] and zapytanie["iss"] == [WYSTAWCA]
    odpowiedz = klient.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "code": zapytanie["code"][0],
            "redirect_uri": redirect_uri,
            "client_id": client_id,
            "code_verifier": weryfikator,
        },
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    return odpowiedz.json()


def test_webmail_dostaje_token_dla_poczty(klient_poczty: TestClient) -> None:
    wydane = _tokeny(klient_poczty)
    dostep = _odczytaj(klient_poczty, wydane["access_token"], AUD_POCZTA)
    assert dostep["aud"] == AUD_POCZTA and dostep["client_id"] == WEB
    assert dostep["scope"].split() == ZAKRES_POCZTY.split()
    tozsamosc = _odczytaj(klient_poczty, wydane["id_token"], WEB)
    assert tozsamosc["sub"] == dostep["sub"] and tozsamosc["nonce"] == "jednorazowe-poczty"
    odpowiedz = klient_poczty.get(
        "/api/access/me",
        params={"aplikacja": "nexus-mail"},
        headers={"Authorization": f"Bearer {wydane['access_token']}"},
    )
    assert odpowiedz.status_code == 200 and odpowiedz.json()["dostep"] is True
    assert odpowiedz.json()["sub"] == dostep["sub"]


def test_odswiezenie_klienta_poczty_zachowuje_odbiorce(klient_poczty: TestClient) -> None:
    wydane = _tokeny(klient_poczty)
    odswiezone = klient_poczty.post(
        "/oauth/token",
        data={"grant_type": "refresh_token", "refresh_token": wydane["refresh_token"], "client_id": WEB},
    )
    assert odswiezone.status_code == 200, odswiezone.text
    assert _odczytaj(klient_poczty, odswiezone.json()["access_token"], AUD_POCZTA)["aud"] == AUD_POCZTA
    obcy_klient = klient_poczty.post(
        "/oauth/token",
        data={
            "grant_type": "refresh_token",
            "refresh_token": odswiezone.json()["refresh_token"],
            "client_id": MOBILE,
        },
    )
    assert obcy_klient.status_code == 400 and obcy_klient.json()["error"] == "invalid_grant"


def test_telefon_wraca_na_schemat_aplikacji(klient_poczty: TestClient) -> None:
    wydane = _tokeny(klient_poczty, MOBILE, POWROT_MOBILE)
    assert _odczytaj(klient_poczty, wydane["access_token"], AUD_POCZTA)["client_id"] == MOBILE


@pytest.mark.parametrize(
    ("client_id", "redirect_uri"),
    [
        (WEB, f"{POCZTA}/auth/callback/"),
        (WEB, POWROT_MOBILE),
        (WEB, WYLOGOWANIE_WEB),
        (MOBILE, POWROT_WEB),
        # Klient poczty bez wpisu w konfiguracji etapu nie ma żadnego adresu powrotu.
        ("nexus-mail-admin", f"{POCZTA}/auth/callback"),
        ("nexus-mail-web", f"{WYSTAWCA}/oauth/nexus-one/callback"),
    ],
)
def test_adres_spoza_konfiguracji_bez_przekierowania(
    klient_poczty: TestClient, client_id: str, redirect_uri: str
) -> None:
    kod_http, adres, _ = _authorize(klient_poczty, client_id, redirect_uri)
    assert kod_http == 400 and adres == ""


def test_wylogowanie_wraca_tylko_na_adres_wylogowania(klient_poczty: TestClient) -> None:
    wydane = _tokeny(klient_poczty)
    odpowiedz = klient_poczty.get(
        "/oauth/end-session",
        params={"id_token_hint": wydane["id_token"], "post_logout_redirect_uri": WYLOGOWANIE_WEB},
        follow_redirects=False,
    )
    assert odpowiedz.status_code == 302 and odpowiedz.headers["location"] == WYLOGOWANIE_WEB
    assert klient_poczty.get("/api/account/me").status_code == 401

    _zaloguj(klient_poczty, KLIENT)
    z_powrotem = _tokeny(klient_poczty)
    odpowiedz = klient_poczty.get(
        "/oauth/end-session",
        params={
            "id_token_hint": z_powrotem["id_token"],
            "post_logout_redirect_uri": POWROT_WEB,
            "state": "s",
        },
        follow_redirects=False,
    )
    assert odpowiedz.status_code == 200 and "Nexus Mail: wylogowano." in odpowiedz.text

    _zaloguj(klient_poczty, KLIENT)
    ze_stanem = _tokeny(klient_poczty)
    odpowiedz = klient_poczty.get(
        "/oauth/end-session",
        params={
            "id_token_hint": ze_stanem["id_token"],
            "post_logout_redirect_uri": WYLOGOWANIE_WEB,
            "state": "s3",
        },
        follow_redirects=False,
    )
    assert odpowiedz.headers["location"] == f"{WYLOGOWANIE_WEB}?state=s3"


def test_wylogowanie_bez_tokenu_to_strona_bez_nazwy_aplikacji(klient_poczty: TestClient) -> None:
    odpowiedz = klient_poczty.get("/oauth/end-session")
    assert odpowiedz.status_code == 200 and "Aplikacja: wylogowano." in odpowiedz.text


def test_klienci_poczty_w_wykazie() -> None:
    oczekiwani = {WEB, "nexus-mail-account-center", "nexus-mail-admin", "nexus-mail-desktop", MOBILE}
    assert oczekiwani <= set(KLIENCI)
    assert all(KLIENCI[nazwa].sciezka_powrotu is None for nazwa in KLIENCI if nazwa.startswith("nexus-mail"))
    powrot = f"{WYSTAWCA}/oauth/nexus-one/callback"
    assert adresy_klienta(KLIENCI["nexus-one-desktop"], WYSTAWCA, {}) == AdresyKlienta((powrot,), (powrot,))
    assert adresy_klienta(KLIENCI[WEB], WYSTAWCA, {}) == AdresyKlienta((), ())


@pytest.mark.parametrize(
    "adres",
    [
        "https://poczta.danaco-nexus.pl/auth/callback",
        "http://127.0.0.1:13100/auth/callback",
        "http://localhost:13100/auth/callback",
        "pl.danaco.nexusmail:/auth",
        "pl.danaco-core.nexus-mail://callback",
        "http://poczta.localhost:13100/auth/callback",
    ],
)
def test_konfiguracja_przyjmuje_adres(tmp_path, adres: str) -> None:
    ustawienia = Settings(data_dir=tmp_path, oidc_adresy_klientow={WEB: {"powrot": [adres]}})
    assert ustawienia.oidc_adresy_klientow[WEB] == AdresyKlienta((adres,), ())


@pytest.mark.parametrize(
    "wpis",
    [
        {"obcy-klient": {"powrot": ["https://poczta.danaco-nexus.pl/auth/callback"]}},
        {"nexus-one-desktop": {"powrot": ["https://poczta.danaco-nexus.pl/auth/callback"]}},
        {WEB: {"powrot": []}},
        {WEB: {"powrot": ["http://poczta.danaco-nexus.pl/auth/callback"]}},
        {WEB: {"powrot": ["https://poczta.danaco-nexus.pl/auth/callback#x"]}},
        {WEB: {"powrot": ["https:///auth/callback"]}},
        {WEB: {"powrot": [" https://poczta.danaco-nexus.pl/"]}},
        {WEB: {"powrot": ["nexusmail:/auth"]}},
        {WEB: {"powrot": ["pl.danaco.nexusmail:"]}},
        {WEB: {"powrot": ["http://localhost.example.com/auth/callback"]}},
        {WEB: {"powrot": ["https://[zly/"]}},
        {WEB: {"powrot": ["https://poczta.danaco-nexus.pl/"], "wylogowanie": ["javascript:alert(1)"]}},
    ],
)
def test_konfiguracja_odrzuca_wpis(tmp_path, wpis: dict) -> None:
    with pytest.raises(ValidationError, match="DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS"):
        Settings(data_dir=tmp_path, oidc_adresy_klientow=wpis)


def test_konfiguracja_ze_zmiennej_srodowiskowej(tmp_path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS",
        '{"nexus-mail-web": {"powrot": ["https://poczta.danaco-nexus.pl/auth/callback"],'
        ' "wylogowanie": ["https://poczta.danaco-nexus.pl/"]}}',
    )
    adresy = Settings(data_dir=tmp_path).oidc_adresy_klientow[WEB]
    assert adresy.powrot == ("https://poczta.danaco-nexus.pl/auth/callback",)
    assert adresy.wylogowanie == ("https://poczta.danaco-nexus.pl/",)


def test_metadane_oglaszaja_zakres_i_odbiorce_poczty(klient_poczty: TestClient) -> None:
    metadane = klient_poczty.get("/.well-known/openid-configuration").json()
    assert "nexus.mail" in metadane["scopes_supported"]
    assert AUD_POCZTA in metadane["resource_indicators_supported"]
    wydane = _tokeny(klient_poczty)
    assert jwt.get_unverified_header(wydane["access_token"])["typ"] == "at+jwt"


def test_klient_poczty_dostaje_token_asystenta_i_uslugi_planu(klient_poczty: TestClient) -> None:
    """Asystent w Nexus Mail działa wyłącznie przez asystenta Nexusa.

    Token ``nexus-api`` ma zakres ``nexus.assistant``.
    """
    weryfikator, wyzwanie = _pkce()
    odpowiedz = klient_poczty.get(
        "/oauth/authorize",
        params={
            "response_type": "code",
            "client_id": WEB,
            "redirect_uri": POWROT_WEB,
            "scope": "openid email nexus.assistant nexus.mail",
            "state": "stan-asystenta",
            "nonce": "jednorazowe-asystenta",
            "code_challenge": wyzwanie,
            "code_challenge_method": "S256",
        },
        follow_redirects=False,
    )
    assert odpowiedz.status_code == 302, odpowiedz.text
    kod = parse_qs(urlsplit(odpowiedz.headers["location"]).query)["code"][0]
    wymiana = klient_poczty.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "code": kod,
            "redirect_uri": POWROT_WEB,
            "client_id": WEB,
            "code_verifier": weryfikator,
            "resource": "nexus-api",
        },
    )
    assert wymiana.status_code == 200, wymiana.text
    wydane = wymiana.json()
    dostep = _odczytaj(klient_poczty, wydane["access_token"], "nexus-api")
    assert dostep["aud"] == "nexus-api" and dostep["client_id"] == WEB
    zakresy = dostep["scope"].split()
    assert "nexus.assistant" in zakresy and "nexus.mail" not in zakresy
    tozsamosc = _odczytaj(klient_poczty, wydane["id_token"], WEB)
    assert tozsamosc["sub"] == dostep["sub"]
    assert not [nazwa for nazwa in tozsamosc if nazwa.startswith("nexus_")]


def test_wykaz_klientow_ma_telefon_nexus_one_i_piec_klientow_poczty() -> None:
    oczekiwani = {
        "nexus-one-android",
        "nexus-mail-web",
        "nexus-mail-account-center",
        "nexus-mail-admin",
        "nexus-mail-desktop",
        "nexus-mail-mobile",
    }
    assert oczekiwani <= set(KLIENCI)
    assert KLIENCI["nexus-one-android"].sciezka_powrotu == "/oauth/nexus-one/android"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
