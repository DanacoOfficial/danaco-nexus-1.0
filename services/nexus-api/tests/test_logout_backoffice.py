# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_logout_backoffice.py
# Responsibility:   Implements test_logout_backoffice.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Odbiorca wylogowania jednokrotnego z Nexus Home (back-channel logout): podpis, jednorazowość, skutek dla
sesji."""

from __future__ import annotations

import asyncio
import secrets
import time
import uuid
from typing import Any

import jwt
from fastapi.testclient import TestClient
from home_mock import ADRES, KLIENT
from session_help import zaloguj_przez_home
from sqlalchemy import select
from test_api import client, settings  # noqa: F401

from nexus.db import Database, UserSession
from nexus.home.tokens import EVENT_WYLOGOWANIA

ADRES_WYLOGOWANIA = "/api/auth/home/wylogowanie-zaplecza"


def _token(home: Any, *, typ: str = "logout+jwt", aud: str = KLIENT, **pola: Any) -> str:
    dane = {
        "iss": ADRES,
        "aud": aud,
        "iat": int(time.time()),
        "exp": int(time.time()) + 300,
        "jti": secrets.token_urlsafe(8),
        "events": {EVENT_WYLOGOWANIA: {}},
        **pola,
    }
    return home.podpisz(dane, typ)


def _wyslij(klient: TestClient, token: str) -> int:
    return klient.post(ADRES_WYLOGOWANIA, data={"logout_token": token}).status_code


def _sid_sesji(ustawienia: Any) -> str:
    async def czytaj() -> str:
        baza = Database(ustawienia.database_url)
        async with baza.session() as sesja:
            id_token = (await sesja.scalars(select(UserSession.home_id_token))).first() or ""
        await baza.close()
        return str(jwt.decode(id_token, options={"verify_signature": False})["sid"])

    return asyncio.run(czytaj())


def _liczba_sesji(ustawienia: Any) -> int:
    async def czytaj() -> int:
        baza = Database(ustawienia.database_url)
        async with baza.session() as sesja:
            wynik = len((await sesja.scalars(select(UserSession.token_hash))).all())
        await baza.close()
        return wynik

    return asyncio.run(czytaj())


def test_wylogowanie_po_sid_konczy_sesje_a_powtorzenie_tokenu_jest_odrzucone(
    client: TestClient, home: Any, settings: Any  # noqa: F811
) -> None:
    konto = home.konto()
    zaloguj_przez_home(client, home, konto.sub)
    assert client.get("/api/auth/me").status_code == 200
    token = _token(home, sub=str(konto.sub), sid=_sid_sesji(settings))

    assert _wyslij(client, token) == 200
    assert _liczba_sesji(settings) == 0
    assert _wyslij(client, token) == 400, "to samo jti przyjmujemy tylko raz"


def test_wylogowanie_po_samym_sub_konczy_wszystkie_sesje_konta(
    client: TestClient, home: Any, settings: Any  # noqa: F811
) -> None:
    konto = home.konto()
    zaloguj_przez_home(client, home, konto.sub)
    assert _liczba_sesji(settings) == 1
    assert _wyslij(client, _token(home, sub=str(konto.sub))) == 200
    assert _liczba_sesji(settings) == 0


def test_wylogowanie_innego_sid_nie_rusza_sesji(client: TestClient, home: Any, settings: Any) -> None:  # noqa: F811
    konto = home.konto()
    zaloguj_przez_home(client, home, konto.sub)
    assert _wyslij(client, _token(home, sub=str(konto.sub), sid=str(uuid.uuid4()))) == 200
    assert _liczba_sesji(settings) == 1


def test_odrzucone_tokeny_wylogowania(client: TestClient, home: Any, settings: Any) -> None:  # noqa: F811
    konto = home.konto()
    zaloguj_przez_home(client, home, konto.sub)
    sub = str(konto.sub)
    assert client.post(ADRES_WYLOGOWANIA, data={}).status_code == 400
    assert _wyslij(client, "nie-jwt") == 400
    assert _wyslij(client, _token(home, typ="JWT", sub=sub)) == 400, "zły typ nagłówka"
    assert _wyslij(client, _token(home, aud="inny-klient", sub=sub)) == 400, "zły odbiorca"
    assert _wyslij(client, _token(home, sub=sub, nonce="x")) == 400, "nonce jest zabronione"
    assert _wyslij(client, _token(home, sub=sub, events={})) == 400, "brak zdarzenia wylogowania"
    assert _wyslij(client, _token(home)) == 400, "brak sub i sid"
    teraz = int(time.time())
    stary = _token(home, sub=sub, iat=teraz - 3 * 3600, exp=teraz + 300)
    assert _wyslij(client, stary) == 400, "iat starszy niż 2 h"
    z_przyszlosci = _token(home, sub=sub, iat=teraz + 3600, exp=teraz + 7200)
    assert _wyslij(client, z_przyszlosci) == 400, "iat z przyszłości"
    assert _wyslij(client, _token(home, sub=sub, exp=teraz - 10)) == 400, "token wygasły"
    assert _liczba_sesji(settings) == 1

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
